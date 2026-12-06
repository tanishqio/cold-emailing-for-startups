import { extractLinks, extractText } from "unpdf";

export type ParsedPdf = {
  text: string;
  // URLs from link annotations. Clickable words like "LinkedIn" keep their URL
  // here, not in the visible text.
  annotationLinks: string[];
};

export async function parsePdf(bytes: Uint8Array): Promise<ParsedPdf> {
  // Each call gets its own copy because PDF.js may take ownership of the buffer.
  // unpdf opens and closes the document inside each call.
  const { text } = await extractText(bytes.slice(), { mergePages: true });
  const { links } = await extractLinks(bytes.slice());
  const annotationLinks = [...new Set(links.flat().map((link) => link.trim()))].filter(Boolean);
  return { text: text.trim(), annotationLinks };
}
