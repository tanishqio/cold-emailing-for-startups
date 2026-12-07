import { EMAIL_BADGE_LABELS } from "@/lib/emailLabel";
import { factText } from "@/components/badges";
import type { MatchItem } from "@/lib/matching/getMatches";
import { cn } from "@/lib/utils";

// "Why this match": every signal with its points, adding up to the score.
export function BreakdownTable({ match }: { match: MatchItem }) {
  const { breakdown: b, sharedFacts } = match;
  const fact = (kind: string) => sharedFacts.find((f) => f.kind === kind);
  const college = fact("college");
  const company = fact("company");
  const sector = fact("sector");
  const location = fact("location");
  const skills = sharedFacts.filter((f) => f.kind === "skill").map(factText);

  const rows: { label: string; points: number; max: number; detail: string }[] = [
    {
      label: "Same college",
      points: b.college,
      max: 25,
      detail: college ? `${college.label}${college.detail === "same years" ? " (+5, same years)" : ""}` : "No shared college found",
    },
    { label: "Same past company", points: b.company, max: 20, detail: company ? company.label : "No shared company found" },
    {
      label: "Skills to startup fit",
      points: b.skills,
      max: 20,
      detail: `${match.fitMode === "embeddings" ? "Embedding similarity" : match.fitMode === "keywords" ? "Keyword overlap" : "No startup text yet"}${skills.length ? ` · ${skills.join(", ")}` : ""}`,
    },
    {
      label: "Sector match",
      points: b.sector,
      max: 15,
      detail: sector ? `${sector.label} (${sector.detail === "exact" ? "exact" : "related"})` : "None of your sectors",
    },
    { label: "Role fit", points: b.role, max: 10, detail: `${match.role} vs. your target role` },
    {
      label: "Location",
      points: b.location,
      max: 5,
      detail: location ? `Both in ${location.label}` : b.location > 0 ? "You are open to remote" : "Different or unknown city",
    },
    {
      label: "Reachability",
      points: b.reachability,
      max: 5,
      detail: match.email.badge === "none" ? "No email found yet" : match.email.badge === "company" ? "Company inbox only" : `Email: ${EMAIL_BADGE_LABELS[match.email.badge]}`,
    },
  ];

  return (
    <table className="w-full text-sm">
      <tbody>
        {rows.map((row) => (
          <tr key={row.label} className="border-b border-border last:border-0">
            <td className={cn("w-16 py-3 pr-3 font-mono font-semibold tabular-nums", row.points > 0 ? "text-primary" : "text-muted-foreground")}>
              +{row.points}
            </td>
            <td className="py-3 pr-3">
              <div className="font-medium">{row.label}</div>
              <div className="text-xs text-muted-foreground">{row.detail}</div>
            </td>
            <td className="py-3 text-right text-xs text-muted-foreground tabular-nums">of {row.max}</td>
          </tr>
        ))}
        <tr>
          <td className="pt-4 pr-3 font-mono text-lg font-semibold text-primary tabular-nums">{match.score}</td>
          <td className="pt-4 font-medium">Total</td>
          <td className="pt-4 text-right text-xs text-muted-foreground">of 100</td>
        </tr>
      </tbody>
    </table>
  );
}
