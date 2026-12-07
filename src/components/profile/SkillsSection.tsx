"use client";

import { EditableCard, NotFound } from "@/components/profile/EditableCard";
import { TagInput } from "@/components/profile/TagInput";
import { Badge } from "@/components/ui/badge";
import { canonicalSkill, groupSkills } from "@/lib/cv/extract/skills";

// Skills as small neutral keyword badges, grouped (Languages, Frameworks, Databases, AI / ML, Tools, Other).
export function SkillsSection({
  value,
  onSave,
  onEditingChange,
}: {
  value: string[];
  onSave: (next: string[]) => Promise<boolean>;
  onEditingChange?: (e: boolean) => void;
}) {
  return (
    <EditableCard
      title="Skills"
      value={value}
      onSave={onSave}
      onEditingChange={onEditingChange}
      action={value.length > 0 ? <span className="mr-2 text-xs text-muted-foreground tabular-nums">{value.length} keywords</span> : undefined}
      view={(edit) =>
        value.length === 0 ? (
          <NotFound label="Skills" onAdd={edit} />
        ) : (
          <div className="space-y-4">
            {groupSkills(value).map(({ group, skills }) => (
              <div key={group} className="grid gap-2 sm:grid-cols-[120px_1fr]">
                <p className="pt-0.5 text-xs text-muted-foreground">{group}</p>
                <div className="flex flex-wrap gap-1.5">
                  {skills.map((s) => (
                    <Badge key={s} variant="outline" className="rounded-md border-border font-normal text-foreground/90">
                      {s}
                    </Badge>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )
      }
      edit={(draft, set) => (
        <div className="space-y-2">
          <TagInput tags={draft} onChange={set} normalize={canonicalSkill} placeholder="Type a skill and press Enter" />
          <p className="text-xs text-muted-foreground">One keyword each, like Python or PostgreSQL. Separate several with commas.</p>
        </div>
      )}
    />
  );
}
