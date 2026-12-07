"use client";

import dynamic from "next/dynamic";

// three, three-globe and the map data only load in the browser, after the page is on screen.
const Globe = dynamic(() => import("@/components/landing-v2/Globe"), { ssr: false, loading: () => null });

export function GlobeLazy(props: { active: boolean; reduced: boolean; interactive: boolean }) {
  return <Globe {...props} />;
}
