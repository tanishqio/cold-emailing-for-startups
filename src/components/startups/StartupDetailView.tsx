import Link from "next/link";
import type { ReactNode } from "react";
import { EmailBadge, FounderSourceBadge } from "@/components/badges";
import { ExternalLink } from "@/components/ExternalLink";
import { FlagBadges } from "@/components/FlagBadges";
import { StatusBadge } from "@/components/StatusBadge";
import { CompanyLogo, TableFrame, Td, Th, Tr } from "@/components/table/DataTable";
import { emailBadge } from "@/lib/emailLabel";
import { founderSource } from "@/lib/founderSource";
import type { StartupDetail } from "@/lib/startups/getStartup";

// One startup as tables: its details, what the engine found, its founders and its sources.
export function StartupDetailView({ startup }: { startup: StartupDetail }) {
  const check = startup.domainCheck;
  return (
    <div className="space-y-6 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <CompanyLogo name={startup.name} domain={startup.domain} className="size-9 rounded-lg [&_img]:size-6" />
        <h1 className="text-3xl font-semibold tracking-tight">{startup.name}</h1>
        <StatusBadge status={startup.status} />
        <FlagBadges flags={startup.flags} />
      </div>
      {startup.description && <p className="max-w-3xl text-[15px] leading-relaxed text-foreground/85">{startup.description}</p>}

      <div className="grid gap-6 lg:grid-cols-2">
        <KeyValues
          title="Company"
          rows={[
            ["Website", startup.website ? <ExternalLink href={startup.website} /> : null],
            ["Domain", startup.domain],
            ["Sector", startup.sector],
            ["Stage", startup.stage],
            ["City", startup.city],
            ["Country", startup.country],
            ["Founded", startup.foundedYear],
            ["Investors", startup.investors.length ? startup.investors.join(", ") : null],
            ["Why work here", startup.whyIWantToWorkHere],
          ]}
        />
        <KeyValues
          title="Engine"
          rows={[
            ["Last enriched", startup.enrichedAt ? new Date(startup.enrichedAt).toLocaleString() : null],
            ["Mail provider", check?.provider],
            ["MX hosts", check?.mxHosts.length ? check.mxHosts.join(", ") : null],
            ["Company inbox", startup.companyEmail ? `${startup.companyEmail} (${startup.companyEmailSource ?? "source unknown"})` : null],
            ["Email pattern", check?.pattern ? `${check.pattern} (${check.patternExamples} real address(es))` : null],
            ["Catch-all", check?.isCatchAll === null || check?.isCatchAll === undefined ? null : check.isCatchAll ? "yes (SMTP checks prove nothing)" : "no"],
          ]}
        />
      </div>

      <div className="space-y-2">
        <h2 className="text-xs font-medium tracking-[0.08em] text-muted-foreground uppercase">Founders</h2>
        {startup.founders.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-5 text-muted-foreground">Founders not found yet. Press Enrich to run the engine.</p>
        ) : (
          <TableFrame>
            <thead>
              <tr>
                <Th>Name</Th>
                <Th>Role</Th>
                <Th>Found on</Th>
                <Th>Email</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {startup.founders.map((f) => (
                <Tr key={f.id}>
                  <Td className="font-medium">{f.name}</Td>
                  <Td className="text-muted-foreground">{f.role}</Td>
                  <Td>
                    <FounderSourceBadge source={founderSource(f, startup.domain)} />
                  </Td>
                  <Td>
                    {f.primaryEmail ? (
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs">{f.primaryEmail.address}</span>
                        <EmailBadge badge={emailBadge(f.primaryEmail.confidence)} />
                      </span>
                    ) : (
                      <span className="text-muted-foreground/60">not found</span>
                    )}
                  </Td>
                  <Td className="text-right">
                    <Link href={`/people/${f.id}`} className="underline decoration-border underline-offset-4 hover:decoration-foreground">
                      View profile
                    </Link>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </TableFrame>
        )}
      </div>

      <div className="space-y-2">
        <h2 className="text-xs font-medium tracking-[0.08em] text-muted-foreground uppercase">Sources and evidence</h2>
        {startup.sourceUrls.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-5 text-muted-foreground">No source links yet.</p>
        ) : (
          <TableFrame>
            <tbody>
              {startup.sourceUrls.map((url) => (
                <Tr key={url}>
                  <Td className="break-all">{/^https?:\/\//.test(url) ? <ExternalLink href={url} /> : <span className="text-muted-foreground">{url}</span>}</Td>
                </Tr>
              ))}
            </tbody>
          </TableFrame>
        )}
      </div>
    </div>
  );
}

function KeyValues({ title, rows }: { title: string; rows: [string, ReactNode][] }) {
  return (
    <div className="space-y-2">
      <h2 className="text-xs font-medium tracking-[0.08em] text-muted-foreground uppercase">{title}</h2>
      <TableFrame>
        <tbody>
          {rows.map(([label, value]) => (
            <Tr key={label}>
              <Td className="w-40 bg-zinc-50/60 whitespace-nowrap text-muted-foreground">{label}</Td>
              <Td className="[overflow-wrap:anywhere]">{value === null || value === undefined || value === "" ? <span className="text-muted-foreground/60">Not found yet</span> : value}</Td>
            </Tr>
          ))}
        </tbody>
      </TableFrame>
    </div>
  );
}
