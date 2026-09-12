import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  async headers() {
    // Admin pages and the admin API must never be cached, by browsers or by Cloudflare.
    // ":path*" also matches the bare /admin and /api/admin.
    const noStore = [{ key: "Cache-Control", value: "no-store" }];
    return [
      { source: "/admin/:path*", headers: noStore },
      { source: "/api/admin/:path*", headers: noStore },
    ];
  },
};

export default nextConfig;
