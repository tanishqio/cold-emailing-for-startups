import { appendFile, mkdir } from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import { OUTPUT_DIR, sleep } from "@/lib/engine/http";

// Asks a mail server whether a mailbox exists, WITHOUT sending any email:
// connect, EHLO, MAIL FROM, RCPT TO, read the reply code, QUIT. The DATA
// command (which would send a message) is never sent; send() refuses it.

export type Verdict = "exists" | "missing" | "unknown";
export type RcptResult = { address: string; code: number | null; reply: string; verdict: Verdict };
export type SmtpSession = { mxHost: string; port25Ok: boolean; blocked: string | null; results: RcptResult[]; error: string | null };

const TIMEOUT_MS = 10_000;
const GAP_MS = 3_000; // between RCPT checks on the same server
const MAX_RCPT_PER_CONNECTION = 8;
const ALLOWED = /^(EHLO|HELO|MAIL FROM:|RCPT TO:|RSET|QUIT)/;

// Checks addresses in batches of at most 8 per connection, one connection at a time.
// With stopIfFirstAccepted, a 250 on the first address (the random catch-all test)
// ends the session: on a catch-all server every other answer would be 250 too.
export async function smtpCheck(mxHost: string, addresses: string[], options: { stopIfFirstAccepted?: boolean } = {}): Promise<SmtpSession> {
  const session: SmtpSession = { mxHost, port25Ok: false, blocked: null, results: [], error: null };
  for (let i = 0; i < addresses.length; i += MAX_RCPT_PER_CONNECTION) {
    if (i > 0) await sleep(GAP_MS);
    const batch = addresses.slice(i, i + MAX_RCPT_PER_CONNECTION);
    const stop = options.stopIfFirstAccepted && i === 0;
    const part = await oneConnection(mxHost, batch, !!stop);
    session.port25Ok ||= part.port25Ok;
    session.error ??= part.error;
    session.blocked ??= part.blocked;
    session.results.push(...part.results);
    if (stop && part.results[0]?.verdict === "exists") break;
    if (!part.port25Ok || part.blocked) break;
  }
  // Addresses never asked about (the server blocked us or refused to connect) stay unknown.
  for (const address of addresses.filter((a) => !session.results.some((r) => r.address === a))) {
    session.results.push({ address, code: null, reply: session.blocked ?? session.error ?? "not checked", verdict: "unknown" });
  }
  return session;
}

async function oneConnection(mxHost: string, addresses: string[], stopIfFirstAccepted: boolean): Promise<SmtpSession> {
  const session: SmtpSession = { mxHost, port25Ok: false, blocked: null, results: [], error: null };
  let socket: net.Socket | null = null;
  try {
    socket = net.createConnection({ host: mxHost, port: 25 });
    socket.setEncoding("utf8");
    const reader = replyReader(socket);
    await waitConnect(socket);

    const banner = await reader.next();
    await log(mxHost, "<", banner.text);
    if (banner.code !== 220) throw new Error(`banner ${banner.code}`);
    session.port25Ok = true;

    const send = async (command: string) => {
      if (!ALLOWED.test(command)) throw new Error(`refusing to send "${command.split(" ")[0]}"`);
      await log(mxHost, ">", command);
      socket!.write(command + "\r\n");
      const reply = await reader.next();
      await log(mxHost, "<", reply.text);
      return reply;
    };

    const ehlo = await send(`EHLO ${os.hostname().toLowerCase()}`);
    if (ehlo.code !== 250) await send(`HELO ${os.hostname().toLowerCase()}`);
    const from = await send(`MAIL FROM:<${process.env.SMTP_PROBE_FROM ?? ""}>`);
    if (from.code !== 250) throw new Error(`MAIL FROM refused: ${from.text}`);

    for (const [i, address] of addresses.entries()) {
      if (i > 0) await sleep(GAP_MS);
      const reply = await send(`RCPT TO:<${address}>`);
      session.results.push({ address, code: reply.code, reply: reply.text, verdict: verdictOf(reply.code, reply.text) });
      // The server refuses us (IP block list, policy): every other answer would be the same.
      if (isPolicyBlock(reply.text)) {
        session.blocked = reply.text;
        break;
      }
      if (stopIfFirstAccepted && i === 0 && reply.code !== null && reply.code >= 250 && reply.code <= 251) break;
    }
    await send("QUIT").catch(() => undefined);
  } catch (error) {
    session.error = error instanceof Error ? error.message : String(error);
    await log(mxHost, "!", session.error);
    // Addresses never asked about stay unknown.
    for (const address of addresses.slice(session.results.length)) {
      session.results.push({ address, code: null, reply: session.error, verdict: "unknown" });
    }
  } finally {
    socket?.destroy();
  }
  return session;
}

// 250/251 = the mailbox exists; 550/551/553 that say the user is unknown = it does
// not. A 5xx that is about US (an IP block list such as Spamhaus, or a policy) says
// nothing about the mailbox, so it is "unknown", like 4xx and timeouts.
function verdictOf(code: number | null, text: string): Verdict {
  if (code === 250 || code === 251) return "exists";
  if (isPolicyBlock(text)) return "unknown";
  if (code === 550 || code === 551 || code === 553) return "missing";
  return "unknown";
}

const POLICY_RE = /\b5\.7\.\d+\b|spamhaus|block ?list|blacklist|blocked|policy|reputation|access denied|not authori[sz]ed|relay(ing)? (denied|not permitted)|\bspam\b/i;

export function isPolicyBlock(text: string): boolean {
  return POLICY_RE.test(text);
}

function waitConnect(socket: net.Socket): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("connect timeout")), TIMEOUT_MS);
    socket.once("connect", () => { clearTimeout(timer); resolve(); });
    socket.once("error", (e) => { clearTimeout(timer); reject(e); });
  });
}

// SMTP replies can span lines ("250-..." continues, "250 ..." ends).
function replyReader(socket: net.Socket) {
  let buffer = "";
  let waiting: ((line: string | null) => void) | null = null;
  const lines: string[] = [];
  socket.on("data", (chunk: string) => {
    buffer += chunk;
    let i: number;
    while ((i = buffer.indexOf("\n")) >= 0) {
      lines.push(buffer.slice(0, i).replace(/\r$/, ""));
      buffer = buffer.slice(i + 1);
    }
    if (waiting && lines.length) { const w = waiting; waiting = null; w(lines.shift()!); }
  });
  socket.on("close", () => { if (waiting) { const w = waiting; waiting = null; w(null); } });

  const nextLine = () =>
    new Promise<string | null>((resolve, reject) => {
      if (lines.length) return resolve(lines.shift()!);
      const timer = setTimeout(() => { waiting = null; reject(new Error("reply timeout")); }, TIMEOUT_MS);
      waiting = (line) => { clearTimeout(timer); resolve(line); };
    });

  return {
    async next(): Promise<{ code: number | null; text: string }> {
      const parts: string[] = [];
      for (;;) {
        const line = await nextLine();
        if (line === null) throw new Error("connection closed");
        parts.push(line);
        if (!/^\d{3}-/.test(line)) break;
      }
      const code = Number(parts[parts.length - 1].slice(0, 3));
      return { code: Number.isFinite(code) ? code : null, text: parts.join(" | ") };
    },
  };
}

// Every raw command and reply, for the report and the audit (no DATA ever appears).
async function log(mxHost: string, direction: string, text: string) {
  await mkdir(OUTPUT_DIR, { recursive: true });
  await appendFile(`${OUTPUT_DIR}/smtp-log.txt`, `${new Date().toISOString()} ${mxHost} ${direction} ${text}\n`);
}
