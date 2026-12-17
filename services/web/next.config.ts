import path from "path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Parent lockfile at C:\Users\vinod confused PostCSS/Tailwind resolution — pin to this app.
  outputFileTracingRoot: path.join(__dirname),
  async rewrites() {
    const api = process.env.API_PROXY_TARGET ?? "http://127.0.0.1:8000";
    return [{ source: "/api/:path*", destination: `${api}/api/:path*` }];
  },
};

export default nextConfig;
