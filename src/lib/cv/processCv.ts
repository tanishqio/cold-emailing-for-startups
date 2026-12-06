import { db } from "@/lib/db";
import { getDemoUser } from "@/lib/demoUser";
import { llmExtract } from "@/lib/cv/llmExtract";
import { parsePdf, type ParsedPdf } from "@/lib/cv/parsePdf";
import { extractRegexFacts, findUrls } from "@/lib/cv/regexFacts";
import type { CvExtraction } from "@/lib/cv/schema";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
// Below this many characters the PDF is almost certainly an image (scan or photo).
const MIN_TEXT_CHARS = 200;

// An error whose message is safe and useful to show the user.
export class CvError extends Error {}

export async function processCv(file: File): Promise<CvExtraction> {
  const startedAt = Date.now();
  const bytes = await readPdfFile(file);

  let parsed: ParsedPdf;
  try {
    parsed = await parsePdf(bytes);
  } catch (error) {
    console.warn("PDF parse failed:", error);
    throw new CvError("We could not read this PDF. It may be damaged or password-protected.");
  }

  if (parsed.text.replace(/\s/g, "").length < MIN_TEXT_CHARS) {
    throw new CvError("This looks like a scanned PDF. Please upload a text-based PDF.");
  }

  const regexFacts = extractRegexFacts(parsed.text, parsed.annotationLinks);
  const allLinks = findUrls(parsed.text, parsed.annotationLinks);
  const llm = await llmExtract(parsed.text, allLinks);

  const user = await getDemoUser();
  const upload = await db.cvUpload.create({
    data: {
      userId: user.id,
      fileName: file.name,
      rawText: parsed.text,
      links: allLinks,
      regexFacts,
      llmFacts: llm.facts ?? undefined,
      llmStatus: llm.status,
      llmModel: llm.model,
      durationMs: Date.now() - startedAt,
    },
  });

  return {
    cvUploadId: upload.id,
    regexFacts,
    llmFacts: llm.facts,
    llmStatus: llm.status,
  };
}

async function readPdfFile(file: File): Promise<Uint8Array> {
  if (file.size === 0) {
    throw new CvError("The file is empty.");
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new CvError("The file is larger than 5 MB. Please upload a smaller PDF.");
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  // Check the real file signature, not just the name or the browser's MIME type.
  const signature = new TextDecoder().decode(bytes.subarray(0, 5));
  if (signature !== "%PDF-") {
    throw new CvError("Only PDF files are accepted.");
  }
  return bytes;
}
