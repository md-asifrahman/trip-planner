import { NextRequest, NextResponse } from "next/server";
import { contentSecurityPolicy } from "@/lib/security-headers";

/**
 * Issues a per-response CSP nonce. Next.js picks the nonce up from this header and applies it to
 * the framework's own inline scripts, which lets the policy avoid `unsafe-inline` for scripts.
 *
 * Note: this only sets headers. It is not an authorization boundary — every protected
 * resource is enforced by the backend, because the edge cannot verify a token held by the client.
 */
export function proxy(request: NextRequest) {
  const isProduction = process.env.NODE_ENV === "production";
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = contentSecurityPolicy(nonce, isProduction);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    // Skip static assets and image optimisation, which never execute inline script.
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
