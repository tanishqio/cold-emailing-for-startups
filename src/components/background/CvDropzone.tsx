"use client";

import { FileText, Loader2, UploadCloud, X } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { TextShimmer } from "@/components/ui/text-shimmer";
import { cn } from "@/lib/utils";

const MAX_BYTES = 5 * 1024 * 1024;

// File dropzone in the style of Origin UI's single-file upload: drag a PDF in or browse.
export function CvDropzone({ loading, onUpload }: { loading: boolean; onUpload: (file: File) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function pick(candidate: File | undefined) {
    setError(null);
    if (!candidate) return;
    if (candidate.type !== "application/pdf" && !candidate.name.toLowerCase().endsWith(".pdf")) {
      setError("Please choose a PDF file.");
      return;
    }
    if (candidate.size > MAX_BYTES) {
      setError("The PDF must be 5 MB or smaller.");
      return;
    }
    setFile(candidate);
  }

  return (
    <div className="space-y-4">
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload your CV as a PDF"
        onClick={() => !loading && inputRef.current?.click()}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          pick(e.dataTransfer.files[0]);
        }}
        className={cn(
          "flex min-h-56 cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-card p-8 text-center transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
          dragging ? "border-primary bg-primary/5" : "border-border hover:border-foreground/30",
          loading && "pointer-events-none opacity-70",
        )}
      >
        <div className="flex size-11 items-center justify-center rounded-full border border-border bg-background">
          <UploadCloud className="size-5 text-muted-foreground" strokeWidth={1.75} />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-medium">Drop your CV here or click to browse</p>
          <p className="text-xs text-muted-foreground">PDF only, up to 5 MB. Read once, never stored.</p>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => pick(e.target.files?.[0])}
        />
      </div>

      {file && (
        <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3">
          <FileText className="size-4 text-muted-foreground" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{file.name}</p>
            <p className="text-xs text-muted-foreground">{(file.size / 1024).toFixed(0)} KB</p>
          </div>
          {!loading && (
            <Button variant="ghost" size="icon-sm" onClick={() => setFile(null)} aria-label="Remove file">
              <X />
            </Button>
          )}
        </div>
      )}

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="flex items-center gap-4">
        <Button size="lg" disabled={!file || loading} onClick={() => file && onUpload(file)} className="px-4">
          {loading ? <Loader2 className="animate-spin" /> : null}
          {loading ? "Reading your CV" : "Upload and extract"}
        </Button>
        {loading && (
          <TextShimmer className="text-sm" duration={1.6}>
            A local model is reading your CV. Up to a minute.
          </TextShimmer>
        )}
      </div>
    </div>
  );
}
