import type { Metadata } from "next";
import { Fraunces, Outfit } from "next/font/google";
import { connection } from "next/server";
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

  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
