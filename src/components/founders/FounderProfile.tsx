import { ConfidenceBadge } from "@/components/ConfidenceBadge";
import { FounderBadge } from "@/components/FounderBadge";
import { EmptyState } from "@/components/EmptyState";
import { ExternalLink } from "@/components/ExternalLink";
import { Section } from "@/components/Section";
import type { FounderDetail } from "@/lib/startups/getFounder";

export function FounderProfile({ founder }: { founder: FounderDetail }) {
  const links = [
    { label: "LinkedIn", url: founder.linkedinUrl },
    { label: "X", url: founder.xUrl },
    { label: "Website", url: founder.personalSite },
  ].filter((link) => link.url);

  return (
    <div className="space-y-4 text-sm">
      <div>
        <h1 className="text-2xl font-semibold">{founder.name}</h1>
        <p className="text-gray-600">
          {founder.role} at {founder.startup.name} <FounderBadge foundVia={founder.foundVia} confidence={founder.confidence} />
        </p>
        {(founder.location || founder.hometown) && (
          <p className="text-gray-500">
            {[founder.location, founder.hometown && `grew up in ${founder.hometown}`].filter(Boolean).join(" · ")}
          </p>
        )}
      </div>

      <Section title="Bio">{founder.bio ? <p>{founder.bio}</p> : <EmptyState>No bio found yet.</EmptyState>}</Section>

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
              <div className="text-gray-600">{[e.startDate, e.endDate].filter(Boolean).join(" to ")}</div>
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
              <div className="text-gray-600">
                {[e.degree, e.field].filter(Boolean).join(", ")}
                {(e.startYear || e.endYear) && ` (${e.startYear ?? "?"} to ${e.endYear ?? "?"})`}
              </div>
            </div>
          ))
        )}
      </Section>

      <Section title="Interests">
        {founder.interests.length === 0 ? (
          <EmptyState>No interests found yet.</EmptyState>
        ) : (
          <p>{founder.interests.join(", ")}</p>
        )}
      </Section>

      <Section title="Links">
        {links.length === 0 ? (
          <EmptyState>No public profiles found yet.</EmptyState>
        ) : (
          <ul className="space-y-1">
            {links.map((link) => (
              <li key={link.label}>
                <span className="text-gray-500">{link.label}: </span>
                <ExternalLink href={link.url} />
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Email">
        {founder.primaryEmail ? (
          <div className="flex items-center gap-3">
            <span className="font-mono">{founder.primaryEmail.address}</span>
            <ConfidenceBadge confidence={founder.primaryEmail.confidence} />
            <span className="text-gray-500">{founder.primaryEmail.status}</span>
          </div>
        ) : (
          <EmptyState>No email found yet. Run the engine (Part 3).</EmptyState>
        )}
      </Section>

      <Section title="Sources">
        {founder.sourceUrls.length === 0 ? (
          <EmptyState>No source links yet.</EmptyState>
        ) : (
          <ul className="list-inside list-disc">
            {founder.sourceUrls.map((url) => (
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
