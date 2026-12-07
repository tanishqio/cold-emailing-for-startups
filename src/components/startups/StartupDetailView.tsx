import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";
import { ExternalLink } from "@/components/ExternalLink";
import { FlagBadges } from "@/components/FlagBadges";
import { FounderSourceBadge } from "@/components/badges";
import { Section } from "@/components/Section";
import { StatusBadge } from "@/components/StatusBadge";
import { founderSource } from "@/lib/founderSource";
import type { StartupDetail } from "@/lib/startups/getStartup";

export function StartupDetailView({ startup }: { startup: StartupDetail }) {
  return (
    <div className="space-y-4 text-sm">
      <div className="flex items-center gap-3">
        <h1 className="font-heading text-3xl font-semibold tracking-[-0.04em]">{startup.name}</h1>
        <StatusBadge status={startup.status} />
        <FlagBadges flags={startup.flags} />
      </div>

      <Section title="About">
        <Field label="Website">{startup.website ? <ExternalLink href={startup.website} /> : null}</Field>
        <Field label="Domain">{startup.domain}</Field>
        <Field label="Sector">{startup.sector}</Field>
        <Field label="Stage">{startup.stage}</Field>
        <Field label="City">{startup.city}</Field>
        <Field label="Country">{startup.country}</Field>
        <Field label="Founded">{startup.foundedYear}</Field>
        <Field label="Investors">{startup.investors.length ? startup.investors.join(", ") : null}</Field>
        <Field label="Description">{startup.description}</Field>
      </Section>

      <Section title="Engine">
        <Field label="Last enriched">{startup.enrichedAt ? new Date(startup.enrichedAt).toLocaleString() : null}</Field>
        <Field label="Mail provider (MX)">{startup.domainCheck?.provider}</Field>
        <Field label="MX hosts">{startup.domainCheck?.mxHosts.length ? startup.domainCheck.mxHosts.join(", ") : null}</Field>
        <Field label="Company inbox">{startup.companyEmail ? `${startup.companyEmail} (${startup.companyEmailSource ?? "source unknown"})` : null}</Field>
        <Field label="Email pattern">{startup.domainCheck?.pattern ? `${startup.domainCheck.pattern} (${startup.domainCheck.patternExamples} real address(es))` : null}</Field>
        <Field label="Catch-all">{startup.domainCheck?.isCatchAll === null || startup.domainCheck?.isCatchAll === undefined ? null : startup.domainCheck.isCatchAll ? "yes (SMTP checks prove nothing)" : "no"}</Field>
        <Field label="Flags">{startup.flags.length ? <FlagBadges flags={startup.flags} /> : null}</Field>
      </Section>

      <Section title="Why I want to work here">
        {startup.whyIWantToWorkHere ? (
          <p>{startup.whyIWantToWorkHere}</p>
        ) : (
          <EmptyState>Not written yet.</EmptyState>
        )}
      </Section>

      <Section title="Founders">
        {startup.founders.length === 0 ? (
          <EmptyState>Founders not found yet. Run the engine (Part 3).</EmptyState>
        ) : (
          <ul className="space-y-2">
            {startup.founders.map((f) => (
              <li key={f.id} className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
                <span>
                  <span className="font-medium">{f.name}</span>
                  <span className="text-muted-foreground">, {f.role}</span>{" "}
                  <FounderSourceBadge source={founderSource(f, startup.domain)} />
                </span>
                <Link href={`/people/${f.id}`} className="underline decoration-border underline-offset-4 hover:decoration-foreground">
                  View profile
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Sources and evidence">
        {startup.sourceUrls.length === 0 ? (
          <EmptyState>No source links yet.</EmptyState>
        ) : (
          <ul className="list-inside list-disc">
            {startup.sourceUrls.map((url) => (
              <li key={url}>
                <ExternalLink href={url} />
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <span className="text-muted-foreground">{label}: </span>
      {children ?? <span className="text-muted-foreground/70">Not found yet</span>}
    </div>
  );
}
