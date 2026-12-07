import type { z } from "zod";
import { toJSONSchema } from "zod";
import { chat } from "@/lib/llm";

// One small, focused model call that must answer with JSON matching `schema`.
// Returns null when the model (Ollama or Groq, see lib/llm.ts) is down, slow, or the answer is not valid; callers then use their code result.
export async function llmJson<T extends z.ZodType>(
  schema: T,
  system: string,
  user: string,
  timeoutMs = 45000,
): Promise<z.infer<T> | null> {
  try {
    const raw = await chat(
      [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      { format: toJSONSchema(schema), temperature: 0, timeoutMs },
    );
    const parsed = schema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch (error) {
    console.warn("[cv] model call failed:", (error as Error).message);
    return null;
  }
}
