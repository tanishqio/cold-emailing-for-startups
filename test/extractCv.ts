// Runs the CV extractor on every PDF in test/fixtures and prints what it found.
//   npm run test:cv
// Needs Ollama for the one-line summaries; without it the code-only fallbacks are printed.
// It also fails (exit code 1) if a basic rule is broken: skills must be short keywords that are
// written in the CV, and every experience role needs one summary per bullet.
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { extractCv } from "@/lib/cv/extract";
import { parsePdf } from "@/lib/cv/parsePdf";
import { appearsIn } from "@/lib/cv/extract/text";

const dir = path.join(process.cwd(), "test", "fixtures");

async function main() {
  const files = (await readdir(dir)).filter((f) => f.toLowerCase().endsWith(".pdf"));
  if (files.length === 0) throw new Error("No PDF in test/fixtures.");
  const problems: string[] = [];

  for (const file of files) {
    const pdf = await parsePdf(new Uint8Array(await readFile(path.join(dir, file))));
    const started = Date.now();
    const steps: string[] = [];
    const cv = await extractCv(pdf.text, pdf.annotationLinks, (e) => steps.push(e.step));

    console.log(`\n===== ${file} (${pdf.pages} page(s), ${Date.now() - started} ms)`);
    console.log("steps:", steps.join(" > "));
    console.log(
      JSON.stringify(
        {
          ...cv,
          experience: cv.experience.map((e) => ({ ...e, bulletCount: e.bullets.length })),
        },
        null,
        2,
      ),
    );

    for (const skill of cv.skills) {
      if (skill.split(/\s+/).filter((w) => w !== "&").length > 3) problems.push(`${file}: skill "${skill}" is longer than 3 words`);
      if (!appearsIn(skill, pdf.text) && !appearsIn(skill.replace(/\.js$/, ""), pdf.text)) {
        problems.push(`${file}: skill "${skill}" is not written in the CV`);
      }
    }
    for (const e of cv.experience) {
      if (e.bulletSummaries.length !== e.bullets.length) problems.push(`${file}: ${e.company} has ${e.bullets.length} bullets but ${e.bulletSummaries.length} summaries`);
      for (const b of e.bullets) if (!appearsIn(b, pdf.text)) problems.push(`${file}: bullet not found word for word: "${b.slice(0, 50)}..."`);
    }
  }

  if (problems.length) {
    console.error(`\n${problems.length} problem(s):\n- ${problems.join("\n- ")}`);
    process.exitCode = 1;
  } else {
    console.log("\nAll checks passed.");
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
