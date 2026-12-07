import { extractCv, type ExtractEvent } from "@/lib/cv/extract";
import { parsePdf } from "@/lib/cv/parsePdf";
import { findUrls } from "@/lib/cv/regexFacts";
import { CvError, MIN_TEXT_CHARS, readPdfFile } from "@/lib/cv/validatePdf";
import { getDemoUser } from "@/lib/demoUser";
import { CHAT_MODEL } from "@/lib/llm";
import { saveExtractedProfile } from "@/lib/profile/saveExtracted";
import { aiBlocked } from "@/lib/demoMode";

// POST /api/cv/extract - multipart form with one "file" field (the CV PDF).
// Streams one JSON object per line as each step really finishes:
//   {"step":"reading_pdf","pages":2,"chars":5358}
//   {"step":"found_sections","sections":["Education","Experience",...]}
//   {"step":"education",...} {"step":"cgpa",...} {"step":"experience",...} {"step":"role",...}
//   {"step":"bullets",...} {"step":"skills",...} {"step":"achievements",...}
//   {"step":"saving"} then {"step":"done","profileId":"..."} or {"step":"error","failedStep":"...","message":"..."}
// A CV takes several model calls; on Vercel allow up to 5 minutes (the free plan's limit).
export const maxDuration = 300;

export async function POST(request: Request) {
  const blocked = aiBlocked();
  if (blocked) return blocked;
  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get("file");
  } catch {
    return Response.json({ error: "Send the CV as a form upload with a file field." }, { status: 400 });
  }
  if (!(file instanceof File)) return Response.json({ error: "Please choose a PDF file to upload." }, { status: 400 });
  const pdfFile = file;

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      let currentStep = "reading_pdf";
      const send = (event: ExtractEvent) => {
        controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };
      // The step that is running now is the one after the last finished step.
      const emit = (event: ExtractEvent) => {
        send(event);
        currentStep = NEXT_STEP[event.step] ?? currentStep;
      };

      try {
        const started = Date.now();
        const bytes = await readPdfFile(pdfFile);
        const pdf = await parsePdf(bytes).catch(() => {
          throw new CvError("We could not read this PDF. It may be damaged or password-protected.");
        });
        if (pdf.text.replace(/\s/g, "").length < MIN_TEXT_CHARS) {
          throw new CvError("This looks like a scanned PDF. Please upload a text-based PDF.");
        }
        emit({ step: "reading_pdf", pages: pdf.pages, chars: pdf.text.length });

        const cv = await extractCv(pdf.text, pdf.annotationLinks, emit);

        emit({ step: "saving" });
        const user = await getDemoUser();
        const profileId = await saveExtractedProfile(user.id, cv, {
          fileName: pdfFile.name,
          text: pdf.text,
          links: findUrls(pdf.text, pdf.annotationLinks),
          durationMs: Date.now() - started,
          model: CHAT_MODEL,
        });
        emit({ step: "done", profileId, durationMs: Date.now() - started });
      } catch (error) {
        console.error(`CV extraction failed at ${currentStep}:`, error);
        const message = error instanceof CvError ? error.message : "Something went wrong at this step. Please try again.";
        send({ step: "error", failedStep: currentStep, message });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}

const NEXT_STEP: Partial<Record<ExtractEvent["step"], string>> = {
  reading_pdf: "found_sections",
  found_sections: "education",
  cgpa: "experience",
  experience: "experience",
  bullets: "skills",
  skills: "achievements",
  achievements: "saving",
  saving: "saving",
};
