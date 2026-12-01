/**
 * Browser security headers.
 *
 * The access token is held in client-accessible storage, so any successful XSS would be an
 * account-takeover primitive. A nonce + `strict-dynamic` script policy is therefore the primary
 * compensating control, alongside clickjacking and referrer restrictions.
 */

const API_ORIGIN = originOf(process.env.NEXT_PUBLIC_API_URL) || "http://localhost:8080";
const WS_ORIGIN = originOf(process.env.NEXT_PUBLIC_WS_URL) || API_ORIGIN;

const GOOGLE_IDENTITY = "https://accounts.google.com";

/** Static headers that do not depend on a per-request nonce. */
export function staticSecurityHeaders(isProduction: boolean) {
  const headers: { key: string; value: string }[] = [
    { key: "X-Content-Type-Options", value: "nosniff" },
    // frame-ancestors in the CSP is authoritative; this covers older browsers.
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "no-referrer" },
    {
      key: "Permissions-Policy",
      value: "geolocation=(), camera=(), microphone=(), payment=(), usb=()",
    },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
    { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
  ];

  if (isProduction) {
    // Only meaningful once HTTPS is terminated in front of the app.
    headers.push({
      key: "Strict-Transport-Security",
      value: "max-age=31536000; includeSubDomains",
    });
  }

  return headers;
}

/**
 * Content Security Policy.
 *
 * `strict-dynamic` lets the nonce-approved Next.js bundles load their own chunks and the Google
 * Identity script without allowlisting every path. Style `unsafe-inline` is retained because
 * Tailwind and Google Identity inject inline styles; injected CSS cannot execute script.
 */
export function contentSecurityPolicy(nonce: string, isProduction: boolean) {
  const scriptSrc = [
    "'self'",
    `'nonce-${nonce}'`,
    "'strict-dynamic'",
    GOOGLE_IDENTITY,
    // Next.js dev tooling and React refresh require eval; never enabled in production.
    ...(isProduction ? [] : ["'unsafe-eval'"]),
  ];

  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": scriptSrc,
    "style-src": ["'self'", "'unsafe-inline'", GOOGLE_IDENTITY],
    "img-src": [
      "'self'",
      "data:",
      "blob:",
      "https://res.cloudinary.com",
      "https://lh3.googleusercontent.com",
      "https://images.unsplash.com",
      // Place photos on /explore.
      "https://upload.wikimedia.org",
      "https://thumb.wikimedia.org",
      "https://*.tile.openstreetmap.org",
      "https://unpkg.com",
      GOOGLE_IDENTITY,
    ],
    "font-src": ["'self'", "data:"],
    "connect-src": [
      "'self'",
      API_ORIGIN,
      WS_ORIGIN,
      wsSchemeOf(WS_ORIGIN),
      "https://api.open-meteo.com",
      "https://nominatim.openstreetmap.org",
      GOOGLE_IDENTITY,
    ],
    // Google renders its sign-in UI in an iframe.
    "frame-src": [GOOGLE_IDENTITY],
    "worker-src": ["'self'", "blob:"],
    "manifest-src": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };

  const policy = Object.entries(directives)
    .map(([directive, values]) => `${directive} ${dedupe(values).join(" ")}`)
    .join("; ");

  return isProduction ? `${policy}; upgrade-insecure-requests` : policy;
}

function dedupe(values: string[]) {
  return Array.from(new Set(values.filter(Boolean)));
}

function originOf(value: string | undefined) {
  if (!value) return "";
  try {
    return new URL(value).origin;
  } catch {
    return "";
  }
}

/** SockJS falls back to a raw WebSocket on the ws/wss scheme of the same origin. */
function wsSchemeOf(httpOrigin: string) {
  if (httpOrigin.startsWith("https://")) return httpOrigin.replace("https://", "wss://");
  if (httpOrigin.startsWith("http://")) return httpOrigin.replace("http://", "ws://");
  return "";
}
