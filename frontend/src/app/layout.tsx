import type { Metadata } from "next";
import { Fraunces, Outfit } from "next/font/google";
import { connection } from "next/server";
import { headers } from "next/headers";
import "./globals.css";
import { Providers } from "@/components/Providers";

const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
});

const body = Outfit({
  subsets: ["latin"],
  variable: "--font-body",
});

export const metadata: Metadata = {
  title: "Wanderly — Plan trips together",
  description: "Map-first collaborative trip planner with budgets, packing, and live sync.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Next.js can only stamp the per-request CSP nonce onto its bootstrap scripts while rendering
  // against a real request. Without this, pages would be prerendered at build time with no nonce
  // and `strict-dynamic` would block every script.
  await connection();
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <html lang="en" className={`${display.variable} ${body.variable}`} suppressHydrationWarning>
      <head>
        {/* Lets client code (Google Identity script) attach the same CSP nonce. */}
        {nonce ? <meta name="csp-nonce" content={nonce} /> : null}
        {/*
          Applies the saved theme before first paint, so the page never flashes light before a
          client effect can correct it. Carries the request nonce so `strict-dynamic` allows it.
        */}
        {/*
          Browsers blank out the nonce *attribute* once CSP has consumed it, so the server HTML and
          the hydrated DOM never agree on it. The mismatch is expected and harmless here.
        */}
        <script
          nonce={nonce}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html:
              "try{if(localStorage.getItem('wanderly-theme')==='dark')" +
              "document.documentElement.classList.add('dark')}catch(e){}",
          }}
        />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
