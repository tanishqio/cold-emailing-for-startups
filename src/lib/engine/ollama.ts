import type { z } from "zod";

export type OllamaResult<T> = { status: "ok"; data: T } | { status: "skipped" | "failed"; reason: string };

class InvalidOutputError extends Error {}

// One structured-output call to the local model, validated with zod and retried
// once if the reply is invalid. "skipped" means Ollama is not reachable.
export async function ollamaJson<T>(
  system: string,
  user: string,
  schema: z.ZodType<T>,
  jsonSchema: unknown,
): Promise<OllamaResult<T>> {
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      return { status: "ok", data: await callOnce(system, user, schema, jsonSchema) };
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      if (error instanceof InvalidOutputError && attempt === 1) continue;
      const unreachable = !(error instanceof InvalidOutputError) && /fetch failed|ECONNREFUSED/i.test(reason);
      return { status: unreachable ? "skipped" : "failed", reason };
    }
  }
  return { status: "failed", reason: "no valid reply" };
}

async function callOnce<T>(system: string, user: string, schema: z.ZodType<T>, jsonSchema: unknown): Promise<T> {
  const baseUrl = process.env.OLLAMA_BASE_URL || "http://localhost:11434";
  const response = await fetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(Number(process.env.LLM_TIMEOUT_MS) || 90_000),
    body: JSON.stringify({
      model: process.env.OLLAMA_MODEL || "qwen2.5:3b",
      stream: false,
      format: jsonSchema,
      // num_predict caps the reply length, so a model that starts repeating itself stops.
      options: { temperature: 0, num_ctx: 8192, num_predict: 1500 },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
  if (!response.ok) throw new Error(`Ollama returned ${response.status}`);

  const body = (await response.json()) as { message?: { content?: string } };
  let json: unknown;
  try {
    json = JSON.parse(body.message?.content ?? "");
  } catch {
    throw new InvalidOutputError("reply was not JSON");
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new InvalidOutputError(parsed.error.message);
  return parsed.data;
}
