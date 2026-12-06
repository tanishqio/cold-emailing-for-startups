import { Section } from "@/components/Section";
import type { ConfirmedProfile } from "@/lib/profile/schema";

// Shape returned by GET /api/profile (stored fields plus the normalised keys).
export type SavedProfile = Omit<ConfirmedProfile, "education" | "experience"> & {
  confirmedAt: string;
  education: (ConfirmedProfile["education"][number] & { id: string; institutionKey: string })[];
  experience: (ConfirmedProfile["experience"][number] & { id: string; companyKey: string })[];
};

export function ProfileSummary({ profile }: { profile: SavedProfile }) {
  return (
    <div className="space-y-4 text-sm">
      <Section title={profile.fullName ?? "Unnamed"}>
        {profile.headline && <p>{profile.headline}</p>}
        <Row label="Location" value={profile.location} />
        <Row label="LinkedIn" value={profile.linkedinUrl} />
        <Row label="GitHub" value={profile.githubUrl} />
        <Row label="Portfolio" value={profile.portfolioUrl} />
      </Section>

      <Section title="Education">
        {profile.education.length === 0 && <p className="text-gray-400">None</p>}
        {profile.education.map((e) => (
          <div key={e.id}>
            <div className="font-medium">{e.institution}</div>
            <div className="text-gray-600">
              {[e.degree, e.field].filter(Boolean).join(", ")} {yearRange(e.startYear, e.endYear)}
            </div>
          </div>
        ))}
      </Section>

      <Section title="Experience">
        {profile.experience.length === 0 && <p className="text-gray-400">None</p>}
        {profile.experience.map((e) => (
          <div key={e.id}>
            <div className="font-medium">
              {e.title ? `${e.title}, ` : ""}
              {e.company}
            </div>
            <div className="text-gray-600">{[e.startDate, e.endDate].filter(Boolean).join(" to ")}</div>
            {e.summary && <p>{e.summary}</p>}
          </div>
        ))}
      </Section>

      <Section title="Skills and interests">
        <Row label="Skills" value={profile.skills.join(", ")} />
        <Row label="Interests" value={profile.interests.join(", ")} />
      </Section>

      <Section title="What you are looking for">
        <Row label="Role" value={profile.targetRole} />
        <Row label="Sectors" value={profile.sectors.join(", ")} />
        <Row label="Stage" value={profile.stagePref} />
        <Row label="Location preference" value={profile.locationPref} />
        <Row label="Grew up in" value={profile.hometown} />
        <Row label="School or college" value={profile.school} />
        <Row label="Why outreach" value={profile.whyOutreach} />
      </Section>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <span className="text-gray-500">{label}: </span>
      {value || <span className="text-gray-400">Not given</span>}
    </div>
  );
}

function yearRange(start: number | null, end: number | null) {
  if (!start && !end) return "";
  return `(${start ?? "?"} to ${end ?? "?"})`;
}
