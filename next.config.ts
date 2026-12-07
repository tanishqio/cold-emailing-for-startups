import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Old Part 1-2 routes now live in the app shell.
  async redirects() {
    return [
      { source: "/onboarding", destination: "/upload", permanent: false },
      { source: "/background", destination: "/profile", permanent: false },
      { source: "/founders/:id", destination: "/people/:id", permanent: false },
      // The new landing page was previewed at /landing-v2 before it became the main page.
      { source: "/landing-v2", destination: "/", permanent: false },
    ];
  },
};

export default nextConfig;
