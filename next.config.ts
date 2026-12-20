import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
  // PRD §8: the root opens Contextual Insights.
  async redirects() {
    return [{ source: "/", destination: "/insights", permanent: false }];
  },
};

export default nextConfig;
