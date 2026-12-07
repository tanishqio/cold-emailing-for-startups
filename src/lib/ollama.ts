// Small helpers for the local Ollama server, used by matching (embeddings, reason wording)
// and email drafts. The CV pipeline and the engine keep their own calls.

export const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || "http://localhost:11434";
export const CHAT_MODEL = process.env.OLLAMA_MODEL || "qwen2.5:3b";
export const EMBED_MODEL = process.env.OLLAMA_EMBED_MODEL || "nomic-embed-text";
const TIMEOUT_MS = Number(process.env.LLM_TIMEOUT_MS) || 90000;

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

type ChatOptions = { format?: object; temperature?: number; timeoutMs?: number };

function chatBody(messages: ChatMessage[], stream: boolean, options: ChatOptions) {
  return JSON.stringify({
    model: CHAT_MODEL,
    stream,
    format: options.format,
    options: { temperature: options.temperature ?? 0.4, num_ctx: 4096 },
    messages,
  });
}

// One chat call, returns the reply text. Throws if Ollama is down, slow or answers with an error.
export async function chat(messages: ChatMessage[], options: ChatOptions = {}): Promise<string> {
  const response = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(options.timeoutMs ?? TIMEOUT_MS),
    body: chatBody(messages, false, options),
  });
  if (!response.ok) throw new Error(`Ollama returned ${response.status}: ${await response.text()}`);
  const body = (await response.json()) as { message?: { content?: string } };
  return body.message?.content ?? "";
}

// The same call with stream: true. Yields each piece of text as Ollama writes it.
export async function* chatStream(messages: ChatMessage[], options: ChatOptions = {}): AsyncGenerator<string> {
  const response = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(options.timeoutMs ?? TIMEOUT_MS),
    body: chatBody(messages, true, options),
  });
  if (!response.ok || !response.body) throw new Error(`Ollama returned ${response.status}`);

  // Ollama streams one JSON object per line: {"message":{"content":"..."},"done":false}
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.trim()) continue;
      const chunk = JSON.parse(line) as { message?: { content?: string } };
      if (chunk.message?.content) yield chunk.message.content;
    }
  }
}

// Embeddings for several texts in one call (Ollama /api/embed). Throws if the model is missing.
export async function embed(texts: string[], timeoutMs = 60000): Promise<number[][]> {
  const response = await fetch(`${OLLAMA_BASE_URL}/api/embed`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify({ model: EMBED_MODEL, input: texts }),
  });
  if (!response.ok) throw new Error(`Ollama embed returned ${response.status}: ${await response.text()}`);
  const body = (await response.json()) as { embeddings?: number[][] };
  if (!body.embeddings || body.embeddings.length !== texts.length) throw new Error("Ollama embed gave no vectors");
  return body.embeddings;
}
