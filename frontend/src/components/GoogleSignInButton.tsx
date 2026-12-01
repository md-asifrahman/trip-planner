"use client";

import { useEffect, useRef, useState } from "react";
import { API_URL } from "@/lib/api";
import { useLanguage, useT } from "@/lib/i18n";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: Record<string, unknown>) => void;
          renderButton: (el: HTMLElement, config: Record<string, unknown>) => void;
        };
      };
    };
  }
}

type Props = {
  onCredential: (idToken: string) => Promise<void> | void;
  onError?: (message: string) => void;
};

/**
 * Renders the Google Identity Services button when the backend has Google configured.
 *
 * The mount node is always in the DOM (visually hidden until ready). Returning null until
 * config loaded used to leave btnRef unset, so initialize/renderButton ran against a null
 * element and the button never appeared.
 */
export function GoogleSignInButton({ onCredential, onError }: Props) {
  const btnRef = useRef<HTMLDivElement>(null);
  const onCredentialRef = useRef(onCredential);
  const onErrorRef = useRef(onError);
  const t = useT();
  const { lang } = useLanguage();
  const tRef = useRef(t);
  const langRef = useRef(lang);
  const [clientId, setClientId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    onCredentialRef.current = onCredential;
    onErrorRef.current = onError;
    tRef.current = t;
    langRef.current = lang;
  });

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch(`${API_URL}/api/auth/config`);
        if (!res.ok) return;
        const config = await res.json();
        if (cancelled) return;
        if (!config.googleEnabled || !config.googleClientId) return;
        setClientId(config.googleClientId as string);
      } catch {
        // Google sign-in is optional; leave the control hidden.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!clientId) return;

    let cancelled = false;

    (async () => {
      try {
        await loadGoogleScript();
        const mount = btnRef.current;
        if (cancelled || !window.google?.accounts?.id || !mount) return;

        mount.replaceChildren();

        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: async (response: { credential?: string }) => {
            if (!response.credential) {
              onErrorRef.current?.(tRef.current("Google sign-in returned no credential"));
              return;
            }
            try {
              await onCredentialRef.current(response.credential);
            } catch (err) {
              onErrorRef.current?.(
                err instanceof Error ? err.message : tRef.current("Google sign-in failed")
              );
            }
          },
          ux_mode: "popup",
          auto_select: false,
        });

        window.google.accounts.id.renderButton(mount, {
          theme: "outline",
          size: "large",
          shape: "pill",
          width: Math.min(320, Math.max(240, mount.parentElement?.clientWidth || 320)),
          text: "continue_with",
          // Google draws its own label; without a locale it follows the browser language.
          ...(langRef.current === "bn" ? { locale: "bn" } : {}),
        });

        if (!cancelled) setReady(true);
      } catch {
        if (!cancelled) {
          setFailed(true);
          onErrorRef.current?.(
            tRef.current("Could not load Google sign-in. Check that accounts.google.com is reachable.")
          );
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [clientId]);

  if (!clientId && !failed) return null;

  return (
    <div className="mt-5">
      <div className="mb-4 flex items-center gap-3 text-xs muted">
        <div className="h-px flex-1 bg-[var(--line)]" />
        <span>{t("or")}</span>
        <div className="h-px flex-1 bg-[var(--line)]" />
      </div>
      <div className="flex min-h-10 justify-center">
        {/* Always mounted so the GIS render call has a real element to target. */}
        <div ref={btnRef} />
      </div>
      {clientId && !ready && !failed && (
        <p className="muted mt-2 text-center text-xs">{t("Loading Google…")}</p>
      )}
    </div>
  );
}

function loadGoogleScript() {
  return new Promise<void>((resolve, reject) => {
    if (window.google?.accounts?.id) {
      resolve();
      return;
    }

    const existing = document.getElementById("google-identity") as HTMLScriptElement | null;
    if (existing) {
      if (window.google?.accounts?.id) {
        resolve();
        return;
      }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => reject(new Error("Failed to load Google script")),
        { once: true }
      );
      return;
    }

    const script = document.createElement("script");
    script.id = "google-identity";
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    // Required under a nonce + strict-dynamic CSP: host allowlists are ignored, so the
    // script must carry the page nonce (or be inserted by an already-trusted script).
    // Setting the nonce explicitly covers browsers that do not propagate trust reliably.
    const nonce = document.querySelector("meta[name='csp-nonce']")?.getAttribute("content");
    if (nonce) script.setAttribute("nonce", nonce);
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load Google script"));
    document.head.appendChild(script);
  });
}
