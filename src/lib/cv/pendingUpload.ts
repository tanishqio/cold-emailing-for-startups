"use client";

// The CV picked on /upload, handed to /upload/processing. Navigation between the two is
// client-side, so a module variable is enough; a page reload clears it (the processing page
// then asks for the file again).
let pending: File | null = null;

export function setPendingCv(file: File) {
  pending = file;
}

export function getPendingCv(): File | null {
  return pending;
}

export const MAX_CV_BYTES = 5 * 1024 * 1024;

// Same rules as the server: a PDF of at most 5 MB. Returns an error message, or null if fine.
export function checkCvFile(file: File): string | null {
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) return "Please choose a PDF file.";
  if (file.size > MAX_CV_BYTES) return "The PDF must be 5 MB or smaller.";
  return null;
}

export function formatBytes(bytes: number): string {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
