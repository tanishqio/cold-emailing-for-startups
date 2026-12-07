// Facts found deterministically (regex and PDF link annotations), never by a model.
export type UrlType = "linkedin" | "github" | "portfolio" | "other";

export type RegexFacts = {
  emails: string[];
  phones: string[];
  urls: { url: string; type: UrlType }[];
  // The single best guess per profile link.
  linkedinUrl: string | null;
  githubUrl: string | null;
  portfolioUrl: string | null;
};
