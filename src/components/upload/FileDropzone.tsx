"use client";

import { FileText, UploadCloud, X } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { checkCvFile, formatBytes } from "@/lib/cv/pendingUpload";
import { cn } from "@/lib/utils";

// Single-file dropzone in the style of Origin UI's file upload: drag a PDF in or click to browse.
// Shows the file name and size once picked, with a button to remove it.
export function FileDropzone({ file, onChange }: { file: File | null; onChange: (file: File | null) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function pick(candidate: File | undefined) {
    if (!candidate) return;
    const problem = checkCvFile(candidate);
    setError(problem);
    if (!problem) onChange(candidate);
  }

  if (file) {
    return (
      <div className="flex items-center gap-4 rounded-xl border border-border bg-background/60 p-4">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-border bg-card">
          <FileText className="size-5 text-muted-foreground" strokeWidth={1.75} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{file.name}</p>
          <p className="text-xs text-muted-foreground">PDF · {formatBytes(file.size)}</p>
        </div>
        <Button variant="ghost" size="icon-sm" onClick={() => onChange(null)} aria-label="Remove file">
          <X />
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload your CV as a PDF"
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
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
          "flex min-h-52 cursor-pointer flex-col items-center justify-center gap-4 rounded-xl border border-dashed p-8 text-center transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
          dragging ? "border-primary bg-primary/5" : "border-zinc-700 hover:border-zinc-500 hover:bg-white/[0.02]",
        )}
      >
        <div className="flex size-11 items-center justify-center rounded-full border border-border bg-card">
          <UploadCloud className="size-5 text-muted-foreground" strokeWidth={1.75} />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-medium">Drop your CV here, or click to browse</p>
          <p className="text-xs text-muted-foreground">PDF only, up to 5 MB</p>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            pick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
