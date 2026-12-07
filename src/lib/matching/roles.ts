import type { TargetRole } from "@/lib/matching/types";

// Reads the user's target role: a value from the background page ("sde") or older free text ("SDE intern").
export function roleFromText(text: string | null): TargetRole | null {
  if (!text) return null;
  const t = text.toLowerCase();
  if (["sde", "ai_ml", "product", "data", "other"].includes(t)) return t as TargetRole;
  if (/\b(ai|ml|machine learning|deep learning|llm)\b/.test(t)) return "ai_ml";
  if (/\b(product|pm|apm)\b/.test(t)) return "product";
  if (/\b(data|analyst|analytics)\b/.test(t)) return "data";
  if (/\b(sde|software|developer|engineer|engineering|backend|frontend|full.?stack|swe)\b/.test(t)) return "sde";
  return "other";
}

export type FounderRoleKind = "tech" | "ceo" | "founder";

export function founderRoleKind(role: string): FounderRoleKind {
  const r = role.toLowerCase();
  if (/\b(cto|chief technology|chief technical|tech|technology|engineering|vp engineering)\b/.test(r)) return "tech";
  if (/\b(ceo|chief executive|managing director|md)\b/.test(r)) return "ceo";
  return "founder";
}

// Role fit, 0-10. SDE, AI and data people want the technical founder; product people want the CEO.
// A plain "Founder" at a small startup usually runs everything, so it scores like a CEO.
export function rolePoints(target: TargetRole | null, founderRole: string): number {
  if (!target || target === "other") return 5;
  const kind = founderRoleKind(founderRole);
  if (target === "product") return kind === "tech" ? 6 : 10;
  return kind === "tech" ? 10 : 6;
}
