import type { Metadata } from "next";
import { Fraunces, Noto_Sans_Bengali, Outfit } from "next/font/google";
import { connection } from "next/server";
import { cookies, headers } from "next/headers";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { BN } from "@/lib/i18n/bn";
import { LANG_COOKIE, parseLang } from "@/lib/i18n/lang";

const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
});

const body = Outfit({
  subsets: ["latin"],
  variable: "--font-body",
});

// Outfit and Fraunces have no Bengali glyphs; this supplies them when the UI is in Bangla.
const bengali = Noto_Sans_Bengali({
  subsets: ["bengali"],
  variable: "--font-bengali",
});

const TITLE = "Wanderly — Plan trips together";
const DESCRIPTION = "Map-first collaborative trip planner with budgets, packing, and live sync.";

export async function generateMetadata(): Promise<Metadata> {
  const lang = parseLang((await cookies()).get(LANG_COOKIE)?.value);
  return lang === "bn"
    ? { title: BN[TITLE] ?? TITLE, description: BN[DESCRIPTION] ?? DESCRIPTION }
    : { title: TITLE, description: DESCRIPTION };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Next.js can only stamp the per-request CSP nonce onto its bootstrap scripts while rendering
  // against a real request. Without this, pages would be prerendered at build time with no nonce
  // and `strict-dynamic` would block every script.
  await connection();
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const lang = parseLang((await cookies()).get(LANG_COOKIE)?.value);

  return (
    <html
      lang={lang}
      className={`${display.variable} ${body.variable} ${bengali.variable}`}
      suppressHydrationWarning
    >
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
        <Providers initialLang={lang}>{children}</Providers>
      </body>
    </html>
  );
}
