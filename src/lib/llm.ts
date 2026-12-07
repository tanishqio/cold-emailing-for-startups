// The chat model behind CV extraction, match reasons and email drafts, with two providers:
//   - Ollama on your own machine (the default locally): OLLAMA_BASE_URL, OLLAMA_MODEL.
//   - Groq's hosted API (used when GROQ_API_KEY is set, e.g. on Vercel): GROQ_MODEL.
// LLM_PROVIDER=ollama|groq picks one explicitly. Embeddings (matching) need Ollama; without it,
// matching uses keyword overlap. The engine scripts keep their own Ollama calls.

export type LlmProvider = "ollama" | "groq";

const GROQ_API_KEY = process.env.GROQ_API_KEY ?? "";
export const PROVIDER: LlmProvider =
  process.env.LLM_PROVIDER === "groq" || process.env.LLM_PROVIDER === "ollama"
    ? process.env.LLM_PROVIDER
    : GROQ_API_KEY
      ? "groq"
      : "ollama";

export const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || "http://localhost:11434";
const OLLAMA_CHAT_MODEL = process.env.OLLAMA_MODEL || "qwen2.5:3b";
// gpt-oss-120b: in tests its email drafts passed the grounding check far more often than 20b's.
const GROQ_CHAT_MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-120b";
// The model that answers chat calls (saved with each profile and draft).
export const CHAT_MODEL = PROVIDER === "groq" ? GROQ_CHAT_MODEL : OLLAMA_CHAT_MODEL;
export const EMBED_MODEL = process.env.OLLAMA_EMBED_MODEL || "nomic-embed-text";
const TIMEOUT_MS = Number(process.env.LLM_TIMEOUT_MS) || 90000;

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

// format: a JSON Schema the answer must follow.
type ChatOptions = { format?: object; temperature?: number; timeoutMs?: number };

// One chat call, returns the reply text. Throws if the model is down, slow or answers with an error.
export async function chat(messages: ChatMessage[], options: ChatOptions = {}): Promise<string> {
  return PROVIDER === "groq" ? groqChat(messages, options) : ollamaChat(messages, options);
}

// The same call, yielding the reply as it is written. Groq answers in one piece (its JSON modes
// do not stream), which is fast enough that the page shows the whole draft almost at once.
export async function* chatStream(messages: ChatMessage[], options: ChatOptions = {}): AsyncGenerator<string> {
  if (PROVIDER === "groq") {
    yield await groqChat(messages, options);
    return;
  }
  yield* ollamaChatStream(messages, options);
}

// Embeddings for several texts in one call (Ollama /api/embed). Throws if Ollama or the model is
// missing; the caller then falls back to keyword overlap.
export async function embed(texts: string[], timeoutMs = 60000): Promise<number[][]> {
  if (PROVIDER === "groq" && !process.env.OLLAMA_BASE_URL) throw new Error("embeddings need Ollama (not set up here)");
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

// ---- Ollama ----

function ollamaBody(messages: ChatMessage[], stream: boolean, options: ChatOptions) {
  return JSON.stringify({
    model: OLLAMA_CHAT_MODEL,
    stream,
    format: options.format,
    options: { temperature: options.temperature ?? 0.4, num_ctx: 4096 },
    messages,
  });
}

async function ollamaChat(messages: ChatMessage[], options: ChatOptions): Promise<string> {
  const response = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(options.timeoutMs ?? TIMEOUT_MS),
    body: ollamaBody(messages, false, options),
  });
  if (!response.ok) throw new Error(`Ollama returned ${response.status}: ${await response.text()}`);
  const body = (await response.json()) as { message?: { content?: string } };
  return body.message?.content ?? "";
}

async function* ollamaChatStream(messages: ChatMessage[], options: ChatOptions): AsyncGenerator<string> {
  const response = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(options.timeoutMs ?? TIMEOUT_MS),
    body: ollamaBody(messages, true, options),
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

// ---- Groq (OpenAI-compatible chat completions) ----

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
// The free tier allows a few thousand tokens a minute, so a CV (several calls) can hit the limit:
// wait as long as Groq asks (up to 20 s) and try again, twice at most.
const GROQ_RETRIES = 2;
const GROQ_MAX_WAIT_S = 20;

async function groqChat(messages: ChatMessage[], options: ChatOptions): Promise<string> {
  if (!GROQ_API_KEY) throw new Error("GROQ_API_KEY is not set");
  const schema = options.format ? withoutMetaKeys(options.format) : undefined;
  const body = JSON.stringify({
    model: GROQ_CHAT_MODEL,
    messages,
    temperature: options.temperature ?? 0.4,
    max_completion_tokens: 2048,
    // Best-effort JSON Schema: the answer is still validated by the caller.
    ...(schema ? { response_format: { type: "json_schema", json_schema: { name: "answer", schema, strict: false } } } : {}),
    // GPT-OSS models think before answering; keep that short and out of the reply.
    ...(GROQ_CHAT_MODEL.startsWith("openai/gpt-oss") ? { reasoning_effort: "low", include_reasoning: false } : {}),
  });

  for (let attempt = 0; ; attempt++) {
    const response = await fetch(GROQ_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${GROQ_API_KEY}` },
      signal: AbortSignal.timeout(options.timeoutMs ?? TIMEOUT_MS),
      body,
    });
    if (response.status === 429 && attempt < GROQ_RETRIES) {
      const waitS = Math.min(GROQ_MAX_WAIT_S, Number(response.headers.get("retry-after")) || 5);
      await new Promise((resolve) => setTimeout(resolve, waitS * 1000));
      continue;
    }
    if (!response.ok) throw new Error(`Groq returned ${response.status}: ${(await response.text()).slice(0, 300)}`);
    const json = (await response.json()) as { choices?: { message?: { content?: string | null } }[] };
    return json.choices?.[0]?.message?.content ?? "";
  }
}

// zod adds a top-level "$schema" key; the API only needs the schema itself.
function withoutMetaKeys(schema: object): object {
  const { $schema: _ignored, ...rest } = schema as Record<string, unknown>;
  void _ignored;
  return rest;
}
