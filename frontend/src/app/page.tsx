"use client";

import Link from "next/link";
import { Nav } from "@/components/Nav";
import { useAuth } from "@/lib/auth";
import { DEMO_TRIP } from "@/lib/demo-trip";

const FEATURES = [
  {
    title: "Plan together",
    body: "Invite friends and build the perfect itinerary in real-time.",
    icon: "people",
  },
  {
    title: "Stay organized",
    body: "Itineraries, bookings, budgets, and notes — all in one place.",
    icon: "board",
  },
  {
    title: "Track & manage",
    body: "Split costs, track expenses, and keep everyone in sync.",
    icon: "wallet",
  },
  {
    title: "Discover more",
    body: "Find destinations, activities, and local experiences.",
    icon: "pin",
  },
] as const;

const PATHS = [
  {
    href: "/demo",
    kicker: "No account needed",
    title: "Explore a sample trip",
    body: "Open Bali Escape — map, days, budget, and packing in under a minute.",
    cta: "Open demo",
  },
  {
    href: "/split/new",
    kicker: "Quick tool",
    title: "Split a bill fairly",
    body: "Add who paid what. See who owes whom — separate from trips.",
    cta: "Try expense split",
  },
  {
    href: "/draft",
    kicker: "Scratchpad",
    title: "Sketch a trip idea",
    body: "Destination, dates, and places on this device until you sign up.",
    cta: "Start a draft",
  },
] as const;

const STEPS = [
  {
    n: "1",
    title: "Look around free",
    body: "Open the sample trip or bill splitter — no signup required.",
  },
  {
    n: "2",
    title: "Invite your crew",
    body: "Create an account when you want a shared trip with live updates.",
  },
  {
    n: "3",
    title: "Travel with less chaos",
    body: "One plan for maps, money, and packing — fewer group-chat threads.",
  },
] as const;

function FeatureIcon({ name }: { name: (typeof FEATURES)[number]["icon"] }) {
  const common = {
    width: 22,
    height: 22,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };
  if (name === "people") {
    return (
      <svg {...common}>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="3.5" />
        <path d="M22 21v-2a3.5 3.5 0 0 0-2.5-3.35" />
        <path d="M16.5 3.7a3.5 3.5 0 0 1 0 6.6" />
      </svg>
    );
  }
  if (name === "board") {
    return (
      <svg {...common}>
        <rect x="4" y="3" width="16" height="18" rx="2" />
        <path d="M8 8h8M8 12h8M8 16h5" />
      </svg>
    );
  }
  if (name === "wallet") {
    return (
      <svg {...common}>
        <path d="M3 8.5A2.5 2.5 0 0 1 5.5 6H19a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5.5A2.5 2.5 0 0 1 3 16.5v-8Z" />
        <path d="M21 12h-4a1.5 1.5 0 0 0 0 3h4" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M12 21s7-5.2 7-11a7 7 0 1 0-14 0c0 5.8 7 11 7 11Z" />
      <circle cx="12" cy="10" r="2.5" />
    </svg>
  );
}

function CompassIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
      <path d="m16.2 7.8-2.4 6-6 2.4 2.4-6 6-2.4Z" fill="currentColor" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M8 6.5v11l10-5.5L8 6.5Z" />
    </svg>
  );
}

function HeartIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MetaIcon({ name }: { name: "cal" | "budget" | "act" }) {
  const common = {
    width: 16,
    height: 16,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };
  if (name === "cal") {
    return (
      <svg {...common}>
        <rect x="3.5" y="5" width="17" height="15" rx="2" />
        <path d="M8 3.5v3M16 3.5v3M3.5 10h17" />
      </svg>
    );
  }
  if (name === "budget") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 7.5v9M9.5 9.5c.6-.8 1.5-1.2 2.5-1.2 1.4 0 2.5.8 2.5 2s-1.1 2-2.5 2h-1c-1.4 0-2.5.9-2.5 2s1.1 2 2.5 2c1 0 1.9-.4 2.5-1.2" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M12 4.5 13.8 9l4.7.4-3.6 3.2 1.1 4.6L12 14.8 8 17.2l1.1-4.6L5.5 9.4 10.2 9 12 4.5Z" />
    </svg>
  );
}

export default function HomePage() {
  const { user, hydrated } = useAuth();
  const activityCount = DEMO_TRIP.days.reduce((n, d) => n + d.activities.length, 0);
  const dayCount = DEMO_TRIP.days.length;
  const budget = DEMO_TRIP.budgetLimit ?? 1800;
  const perPerson = Math.round(budget / Math.max(DEMO_TRIP.members.length, 1));

  return (
    <div className="landing landing--v2">
      <Nav variant="marketing" />

      <main>
        <section className="lp-hero">
          <div className="lp-hero__media" aria-hidden="true">
            <div className="lp-hero__image" />
            <div className="lp-hero__wash" />
          </div>

          <div className="lp-hero__grid">
            <div className="lp-copy animate-fade-up">
              <h1 className="lp-headline">
                Plan unforgettable trips{" "}
                <span className="lp-headline__accent">
                  together
                  <svg className="lp-headline__scribble" viewBox="0 0 120 12" aria-hidden="true">
                    <path
                      d="M2 8c18-6 36-6 54-2s36 4 52-2"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
                .
              </h1>
              <p className="lp-lede">
                Organize itineraries, budgets, bookings, and group plans in one beautiful place. Less
                chaos, more adventure.
              </p>

              <div className="lp-cta">
                {!hydrated ? (
                  <div className="lp-cta__skeleton" aria-hidden="true" />
                ) : user ? (
                  <>
                    <Link href="/dashboard" className="btn btn-primary btn-lg lp-btn-primary">
                      Open my trips
                    </Link>
                    <Link href="/split" className="btn btn-lg lp-btn-secondary">
                      Expense splits
                    </Link>
                  </>
                ) : (
                  <>
                    <Link href="/register" className="btn btn-primary btn-lg lp-btn-primary">
                      <CompassIcon />
                      Start planning
                    </Link>
                    <Link href="/demo" className="btn btn-lg lp-btn-secondary">
                      <PlayIcon />
                      View demo
                    </Link>
                    <Link href="/demo" className="lp-sample-link">
                      New here? Try a sample trip <span aria-hidden="true">→</span>
                    </Link>
                  </>
                )}
              </div>
            </div>

            <Link href="/demo" className="lp-featured animate-fade-up" style={{ animationDelay: "0.1s" }}>
              <div className="lp-featured__top">
                <span className="lp-featured__label">
                  <span aria-hidden="true">✦</span> Featured trip
                </span>
                <span className="lp-featured__heart" aria-hidden="true">
                  <HeartIcon />
                </span>
              </div>
              <div className="lp-featured__title-row">
                <h2 className="lp-featured__title">{DEMO_TRIP.title}</h2>
                <span className="lp-featured__days">{dayCount} days</span>
              </div>
              <div
                className="lp-featured__photo"
                style={{
                  backgroundImage:
                    "url(https://images.unsplash.com/photo-1555400038-63f5ba517a47?w=900&q=80)",
                }}
              />
              <ul className="lp-featured__meta">
                <li>
                  <span className="lp-featured__meta-icon">
                    <MetaIcon name="cal" />
                  </span>
                  <span className="lp-featured__meta-k">Itinerary</span>
                  <strong>{dayCount} days</strong>
                </li>
                <li>
                  <span className="lp-featured__meta-icon">
                    <MetaIcon name="budget" />
                  </span>
                  <span className="lp-featured__meta-k">Budget</span>
                  <strong>${perPerson.toLocaleString()} / person</strong>
                </li>
                <li>
                  <span className="lp-featured__meta-icon">
                    <MetaIcon name="act" />
                  </span>
                  <span className="lp-featured__meta-k">Activities</span>
                  <strong>{activityCount} planned</strong>
                </li>
              </ul>
              <span className="lp-featured__cta">
                View trip <span aria-hidden="true">→</span>
              </span>
            </Link>
          </div>

          <div className="lp-strip" id="features">
            <div className="lp-strip__inner">
              {FEATURES.map((f) => (
                <div key={f.title} className="lp-strip__item">
                  <span className="lp-strip__icon">
                    <FeatureIcon name={f.icon} />
                  </span>
                  <div>
                    <h2 className="lp-strip__title">{f.title}</h2>
                    <p className="lp-strip__body">{f.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {!user && (
          <>
            <section id="how-it-works" className="landing-section">
              <div className="landing-section__inner">
                <p className="landing-section__kicker">How it works</p>
                <h2 className="landing-section__title">Three calm steps</h2>
                <p className="landing-section__lede">
                  Built for friends and family planning a real trip — maps, money, and packing without
                  the spreadsheet spiral.
                </p>
                <ol className="landing-steps">
                  {STEPS.map((step) => (
                    <li key={step.n} className="landing-step">
                      <span className="landing-step__n" aria-hidden="true">
                        {step.n}
                      </span>
                      <div>
                        <h3 className="landing-step__title">{step.title}</h3>
                        <p className="landing-step__body">{step.body}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </section>

            <section className="landing-section landing-section--paths" id="explore">
              <div className="landing-section__inner">
                <p className="landing-section__kicker">Explore</p>
                <h2 className="landing-section__title">What do you want to do right now?</h2>
                <p className="landing-section__lede">
                  Pick a starting point. You can try these without creating an account.
                </p>
                <div className="landing-paths">
                  {PATHS.map((path) => (
                    <Link key={path.href} href={path.href} className="landing-path">
                      <span className="landing-path__kicker">{path.kicker}</span>
                      <span className="landing-path__title">{path.title}</span>
                      <span className="landing-path__body">{path.body}</span>
                      <span className="landing-path__cta">
                        {path.cta}
                        <span aria-hidden="true"> →</span>
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            </section>

            <section className="landing-section landing-section--close">
              <div className="landing-section__inner landing-close">
                <h2 className="landing-section__title">Ready to keep a trip of your own?</h2>
                <p className="landing-section__lede">
                  Accounts are free. Drafts and splits can move into your account when you sign up.
                </p>
                <div className="landing-cta landing-cta--light">
                  <Link href="/register" className="btn btn-primary btn-lg">
                    Create free account
                  </Link>
                  <Link href="/demo" className="btn btn-soft btn-lg">
                    Keep exploring the demo
                  </Link>
                </div>
              </div>
            </section>
          </>
        )}

        {user && hydrated && (
          <section className="landing-section">
            <div className="landing-section__inner landing-close">
              <h2 className="landing-section__title">Welcome back</h2>
              <p className="landing-section__lede">Jump into your trips or open the expense splitter.</p>
              <div className="landing-cta landing-cta--light">
                <Link href="/dashboard" className="btn btn-primary btn-lg">
                  My trips
                </Link>
                <Link href="/split" className="btn btn-soft btn-lg">
                  Expense splits
                </Link>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
