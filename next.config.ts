import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The describe-images check reads the picture from disk to show it to the AI.
  outputFileTracingIncludes: {
    "/api/describe/check": ["./public/images/describe/**/*"],
  },
  async headers() {
    return [
      {
        // The service worker must never be cached, so updates reach users.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
    ];
  },
};

export default nextConfig;
