const MAX_FILE_BYTES = 5 * 1024 * 1024;
// Below this many characters the PDF is almost certainly an image (scan or photo).
export const MIN_TEXT_CHARS = 200;

// An error whose message is safe and useful to show the user.
export class CvError extends Error {}

export async function readPdfFile(file: File): Promise<Uint8Array> {
  if (file.size === 0) throw new CvError("The file is empty.");
  if (file.size > MAX_FILE_BYTES) throw new CvError("The file is larger than 5 MB. Please upload a smaller PDF.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  // Check the real file signature, not just the name or the browser's MIME type.
  const signature = new TextDecoder().decode(bytes.subarray(0, 5));
  if (signature !== "%PDF-") throw new CvError("Only PDF files are accepted.");
  return bytes;
}
