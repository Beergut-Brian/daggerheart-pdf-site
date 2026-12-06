import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The accounts e2e (npm run test:e2e:mock) builds with mock public env values into its own folder.
  // forbidden() for /admin: signed-out visitors and players get a real 403 page.
  experimental: { authInterrupts: true },
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // HTML-in-Canvas test page (Kaden, Nov 17): the static table lives in public/table/.
  async rewrites() {
    return [{ source: "/table", destination: "/table/index.html" }];
  },
  // Personal site: keep it out of search and AI crawlers on every route, static assets included.
  async headers() {
    return [{
      source: "/:path*",
      headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive, nosnippet, noimageindex, notranslate" }],
    }];
  },
};

export default nextConfig;
