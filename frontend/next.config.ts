import type { NextConfig } from "next";
import { staticSecurityHeaders } from "./src/lib/security-headers";

// Configuration comes from frontend/.env.local, which Next.js loads on its own. The frontend
// intentionally has no access to backend/.env, so server secrets cannot reach the browser bundle.
const isProduction = process.env.NODE_ENV === "production";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  turbopack: {},
  // Do not advertise the framework version to attackers fingerprinting the stack.
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: staticSecurityHeaders(isProduction),
      },
    ];
  },
};

export default nextConfig;
