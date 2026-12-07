"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FileDropzone } from "@/components/upload/FileDropzone";
import { BlurFade } from "@/components/ui/blur-fade";
import { Button } from "@/components/ui/button";
import { setPendingCv } from "@/lib/cv/pendingUpload";
import { DemoNote } from "@/components/DemoNote";
import { DEMO_MODE } from "@/lib/demoMode";

export function UploadCard() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);

  // Load the local model while the user picks a file (fire and forget).
  useEffect(() => {
    if (!DEMO_MODE) fetch("/api/cv/warmup", { method: "POST" }).catch(() => undefined);
  }, []);

  function start() {
    if (!file || DEMO_MODE) return;
    setPendingCv(file);
    router.push("/upload/processing");
  }

  return (
    <div className="mx-auto flex max-w-[560px] flex-col items-stretch gap-8 pt-6 md:pt-14">
      <BlurFade className="space-y-3 text-center">
        <h2 className="font-heading text-4xl font-semibold tracking-[-0.04em] md:text-5xl">Upload your CV</h2>
        <p className="text-sm text-muted-foreground">
          We read your education, experience, skills and achievements. You check everything before it is used.
        </p>
      </BlurFade>

      <BlurFade delay={0.08} className={`rounded-2xl border bg-card p-6 transition-colors ${file ? "border-zinc-400" : "border-border"}`}>
        <FileDropzone file={file} onChange={setFile} />
      </BlurFade>

      <BlurFade delay={0.14} className="flex flex-col items-center gap-4">
        <Button
          onClick={start}
          disabled={!file || DEMO_MODE}
          className="h-11 w-full gap-2 rounded-full bg-foreground text-sm font-medium text-background hover:bg-foreground/85 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Upload and extract <ArrowRight className="size-4" />
        </Button>
        <DemoNote className="text-center" />
        <Link href="/profile?verify=1" className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
          Fill manually instead
        </Link>
      </BlurFade>
    </div>
  );
}
