"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FileDropzone } from "@/components/upload/FileDropzone";
import { BlurFade } from "@/components/ui/blur-fade";
import { BorderBeam } from "@/components/ui/border-beam";
import { ShimmerButton } from "@/components/ui/shimmer-button";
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
        <h2 className="text-4xl font-semibold tracking-tight md:text-5xl">Upload your CV</h2>
        <p className="text-sm text-muted-foreground">
          We read your education, experience, skills and achievements. You check everything before it is used.
        </p>
      </BlurFade>

      <BlurFade delay={0.08} className="relative overflow-hidden rounded-2xl border border-border bg-card/80 p-6 backdrop-blur">
        <FileDropzone file={file} onChange={setFile} />
        {file && <BorderBeam size={90} duration={6} colorFrom="#2563eb" colorTo="#7c3aed" borderWidth={1.5} />}
      </BlurFade>

      <BlurFade delay={0.14} className="flex flex-col items-center gap-4">
        <ShimmerButton
          onClick={start}
          disabled={!file || DEMO_MODE}
          background="linear-gradient(135deg, #2563eb 0%, #7c3aed 100%)"
          shimmerColor="#c4b5fd"
          borderRadius="12px"
          className="h-11 w-full gap-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-40"
        >
          Upload and extract <ArrowRight className="size-4" />
        </ShimmerButton>
        <DemoNote className="text-center" />
        <Link href="/profile?verify=1" className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
          Fill manually instead
        </Link>
      </BlurFade>
    </div>
  );
}
