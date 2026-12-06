import { llmFactsJsonSchema, llmFactsSchema, type LlmFacts } from "@/lib/cv/schema";

const SYSTEM_PROMPT = `You extract facts from a CV into JSON.
Rules:
- Extract only what is written in the CV. Never invent, guess or infer anything.
- If something is missing, use null for single values and an empty array for lists.
- Keep dates exactly as written in the CV (for example "Jun 2023" or "2021 - Present").
- Copy grades exactly as written (for example "CGPA: 8.9/10").
- startYear and endYear are 4-digit years as numbers, or null.
- headline is the person's own one-line title or summary if the CV has one, else null.
- location is the city or place where the person lives, only if the CV states it, else null.
- experience.summary is one short line describing that role.
- projects.oneLine says what the project does, not its tech stack. Put the tech stack in projects.tech.
- skills has one skill per item (for example "Python", "React"), without category labels like "Languages:".
- interests are hobbies or personal interests only. Coursework is not an interest. Use [] if the CV lists none.
- Do not put emails, phone numbers or URLs in any field.`;

export type LlmResult =
  | { status: "ok"; facts: LlmFacts; model: string }
  | { status: "failed"; facts: null; model: string; error: string };

// Raised when Ollama answered but the answer was not valid facts JSON (worth one retry).
class InvalidOutputError extends Error {}

export async function llmExtract(cvText: string, links: string[]): Promise<LlmResult> {
  const model = process.env.OLLAMA_MODEL || "qwen2.5:7b";
  const prompt = buildPrompt(cvText, links);

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const facts = await callOllama(model, prompt);
      return { status: "ok", facts, model };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      // Only bad output is retried; a down or slow server will not get better in a second.
      if (error instanceof InvalidOutputError && attempt === 1) {
        console.warn(`LLM output invalid, retrying: ${message}`);
        continue;
      }
      console.warn(`LLM extraction failed: ${message}`);
      return { status: "failed", facts: null, model, error: message };
    }
  }
  return { status: "failed", facts: null, model, error: "unreachable" };
}

function buildPrompt(cvText: string, links: string[]): string {
  const linkList = links.length ? links.map((link) => `- ${link}`).join("\n") : "(none)";
  return `CV text:\n"""\n${cvText}\n"""\n\nLinks found in the PDF:\n${linkList}`;
}

async function callOllama(model: string, prompt: string): Promise<LlmFacts> {
  const baseUrl = process.env.OLLAMA_BASE_URL || "http://localhost:11434";
  const timeoutMs = Number(process.env.LLM_TIMEOUT_MS) || 90000;

  const response = await fetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify({
      model,
      stream: false,
      format: llmFactsJsonSchema,
      // num_ctx: Ollama's default context window is too small for a full CV plus the reply.
      options: { temperature: 0, num_ctx: 8192 },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: prompt },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`Ollama returned ${response.status}: ${await response.text()}`);
  }

  const body = (await response.json()) as { message?: { content?: string } };
  let json: unknown;
  try {
    json = JSON.parse(body.message?.content ?? "");
  } catch {
    throw new InvalidOutputError("reply was not JSON");
  }

  const parsed = llmFactsSchema.safeParse(json);
  if (!parsed.success) {
    throw new InvalidOutputError(parsed.error.message);
  }
  return parsed.data;
}
