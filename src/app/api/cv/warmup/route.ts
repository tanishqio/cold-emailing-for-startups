import { CHAT_MODEL, OLLAMA_BASE_URL, PROVIDER } from "@/lib/llm";
import { aiBlocked } from "@/lib/demoMode";

// POST /api/cv/warmup - called when the upload page opens. A request with no prompt makes Ollama
// load the model into memory, so the first extraction step does not wait 10-20 s for it.
// A hosted model (Groq) needs no warm-up.
export async function POST() {
  const blocked = aiBlocked();
  if (blocked) return blocked;
  if (PROVIDER !== "ollama") return Response.json({ ok: true });
  try {
    await fetch(`${OLLAMA_BASE_URL}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: CHAT_MODEL, keep_alive: "15m" }),
      signal: AbortSignal.timeout(60000),
    });
    return Response.json({ ok: true });
  } catch {
    // Ollama is not running: extraction still works with its code-only fallbacks.
    return Response.json({ ok: false });
  }
}
