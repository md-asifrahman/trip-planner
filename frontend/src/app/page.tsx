"use client";

import Link from "next/link";
import { Nav } from "@/components/Nav";
import { useAuth } from "@/lib/auth";

export default function HomePage() {
  const { user, hydrated } = useAuth();

  return (
    <div>
      <Nav />
      <main className="relative min-h-[calc(100vh-64px)] overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage:
              "linear-gradient(120deg, rgba(7,21,26,0.55), rgba(13,148,136,0.35)), url(https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?w=1600&q=80)",
          }}
        />
        <div className="relative mx-auto flex min-h-[calc(100vh-64px)] max-w-6xl flex-col justify-end px-4 pb-16 pt-24 text-white sm:justify-center sm:pb-24">
          <p className="animate-fade-up mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-teal-100">
            Collaborative travel
          </p>
          <h1 className="display animate-fade-up max-w-3xl text-5xl leading-[1.05] sm:text-7xl" style={{ animationDelay: "0.08s" }}>
            Wanderly
          </h1>
          <p className="animate-fade-up mt-5 max-w-xl text-lg text-teal-50/95 sm:text-xl" style={{ animationDelay: "0.16s" }}>
            Build day-by-day itineraries on a live map, split budgets, pack together, and sync every change with your crew.
          </p>
          <div className="animate-fade-up mt-8 flex flex-wrap gap-3" style={{ animationDelay: "0.24s" }}>
            <Link
              href={hydrated && user ? "/dashboard" : "/register"}
              className="btn btn-accent px-6 py-3 text-base"
            >
              {hydrated && user ? "Open my trips" : "Start planning free"}
            </Link>
            <Link href="/login" className="btn border border-white/40 bg-white/10 px-6 py-3 text-base text-white backdrop-blur">
              Log in
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
