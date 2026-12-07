import { EmailBadge } from "@/components/badges";
import { EmptyState } from "@/components/EmptyState";
import { ExternalLink } from "@/components/ExternalLink";
import { Section } from "@/components/Section";
import { emailBadge } from "@/lib/emailLabel";
import type { FounderDetail } from "@/lib/startups/getFounder";

// The founder's own facts: bio, experience, education, links, email and sources.
// Every section has an empty state, because the engine often finds only a name and a role.
export function FounderProfile({ founder }: { founder: FounderDetail }) {
  const links = [
    { label: "LinkedIn", url: founder.linkedinUrl },
    { label: "X", url: founder.xUrl },
    { label: "Website", url: founder.personalSite },
  ].filter((link) => link.url);

  return (
    <div className="grid gap-6 text-sm md:grid-cols-2">
      <div className="md:col-span-2">
        <Section title="Bio">{founder.bio ? <p className="leading-relaxed">{founder.bio}</p> : <EmptyState>No bio found yet.</EmptyState>}</Section>
      </div>

      <Section title="Experience">
        {founder.experience.length === 0 ? (
          <EmptyState>No experience found yet.</EmptyState>
        ) : (
          founder.experience.map((e) => (
            <div key={e.id}>
              <div className="font-medium">
                {e.title ? `${e.title}, ` : ""}
                {e.company}
              </div>
              <div className="text-muted-foreground">{[e.startDate, e.endDate].filter(Boolean).join(" to ")}</div>
            </div>
          ))
        )}
      </Section>

      <Section title="Education">
        {founder.education.length === 0 ? (
          <EmptyState>No education found yet.</EmptyState>
        ) : (
          founder.education.map((e) => (
            <div key={e.id}>
              <div className="font-medium">{e.institution}</div>
              <div className="text-muted-foreground">
                {[e.degree, e.field].filter(Boolean).join(", ")}
                {(e.startYear || e.endYear) && ` (${e.startYear ?? "?"} to ${e.endYear ?? "?"})`}
              </div>
            </div>
          ))
        )}
      </Section>

      <Section title="Email">
        {founder.primaryEmail ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono">{founder.primaryEmail.address}</span>
            <EmailBadge badge={emailBadge(founder.primaryEmail.confidence)} />
            <span className="text-muted-foreground">{founder.primaryEmail.status}</span>
          </div>
        ) : founder.startup.companyEmail ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono">{founder.startup.companyEmail}</span>
            <EmailBadge badge="company" />
            <span className="text-muted-foreground">No personal email found; this is the company&apos;s shared inbox.</span>
          </div>
        ) : (
          <EmptyState>No email found yet.</EmptyState>
        )}
        <p className="text-xs text-muted-foreground">Shown for reference. This tool only sends test emails to you.</p>
      </Section>

      <Section title="Links and interests">
        {links.length === 0 && founder.interests.length === 0 && <EmptyState>No public profiles found yet.</EmptyState>}
        {links.map((link) => (
          <div key={link.label}>
            <span className="text-muted-foreground">{link.label}: </span>
            <ExternalLink href={link.url} />
          </div>
        ))}
        {founder.interests.length > 0 && <p>Interests: {founder.interests.join(", ")}</p>}
      </Section>

      <div className="md:col-span-2">
        <Section title="Sources">
          {founder.sourceUrls.length === 0 ? (
            <EmptyState>No source links yet.</EmptyState>
          ) : (
            <ul className="space-y-1">
              {founder.sourceUrls.map((url) => (
                <li key={url}>
                  <ExternalLink href={url} />
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </div>
  );
}
