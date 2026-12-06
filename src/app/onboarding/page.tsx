"use client";

import { useState } from "react";
import { ConfirmStep } from "@/components/onboarding/ConfirmStep";
import { UploadStep } from "@/components/onboarding/UploadStep";
import type { CvExtraction } from "@/lib/cv/schema";

export default function OnboardingPage() {
  const [extraction, setExtraction] = useState<CvExtraction | null>(null);

  return (
    <main className="mx-auto w-full max-w-2xl p-6">
      {extraction ? <ConfirmStep extraction={extraction} /> : <UploadStep onExtracted={setExtraction} />}
    </main>
  );
}
