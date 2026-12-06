import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // This app is fundamentally dynamic (per-request DB reads, locale cookie,
  // moderation state) rather than statically cacheable, so we render with
  // plain per-request SSR instead of Next's Cache Components model. Pages
  // are still fully server-rendered HTML on every request — good for SEO —
  // just not statically cached.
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
