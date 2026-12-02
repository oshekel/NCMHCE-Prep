import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Book-derived study content lives in /content and is only served by
  // /api/content to signed-in users. It is never placed in /public.
  outputFileTracingIncludes: {
    "/api/content": ["./content/**/*"],
    "/api/ai": ["./content/**/*"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
