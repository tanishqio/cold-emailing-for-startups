"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

// The picked file only exists in the browser, so the processing view is not rendered on the server.
export const ProcessingLoader = dynamic(() => import("@/components/upload/Processing").then((m) => m.Processing), {
  ssr: false,
  loading: () => <Skeleton className="mx-auto h-96 w-full max-w-[880px] rounded-xl" />,
});
