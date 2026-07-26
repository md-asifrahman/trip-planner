"use client";

import { useEffect, useRef, useState } from "react";
import { API_URL } from "@/lib/api";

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

export function GoogleSignInButton({ onCredential, onError }: Props) {
  const btnRef = useRef<HTMLDivElement>(null);
  const onCredentialRef = useRef(onCredential);
  const onErrorRef = useRef(onError);
  const [enabled, setEnabled] = useState(false);
  const [ready, setReady] = useState(false);

  onCredentialRef.current = onCredential;
  onErrorRef.current = onError;

  useEffect(() => {
    let cancelled = false;

    async function setup() {
      try {
        const res = await fetch(`${API_URL}/api/auth/config`);
        if (!res.ok) return;
        const config = await res.json();
        if (cancelled || !config.googleEnabled || !config.googleClientId) return;
        setEnabled(true);

        await loadGoogleScript();
        if (cancelled || !window.google || !btnRef.current) return;

        window.google.accounts.id.initialize({
          client_id: config.googleClientId,
          callback: async (response: { credential?: string }) => {
            if (!response.credential) {
              onErrorRef.current?.("Google sign-in returned no credential");
              return;
            }
            try {
              await onCredentialRef.current(response.credential);
            } catch (err) {
              onErrorRef.current?.(err instanceof Error ? err.message : "Google sign-in failed");
            }
          },
          ux_mode: "popup",
          auto_select: false,
        });

        window.google.accounts.id.renderButton(btnRef.current, {
          theme: "outline",
          size: "large",
          shape: "pill",
          width: 320,
          text: "continue_with",
        });
        setReady(true);
      } catch {
        // Google optional
      }
    }

    setup();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!enabled) return null;

  return (
    <div className="mt-5">
      <div className="mb-4 flex items-center gap-3 text-xs muted">
        <div className="h-px flex-1 bg-[var(--line)]" />
        <span>or</span>
        <div className="h-px flex-1 bg-[var(--line)]" />
      </div>
      <div className="flex justify-center">
        <div ref={btnRef} />
      </div>
      {!ready && <p className="muted mt-2 text-center text-xs">Loading Google…</p>}
    </div>
  );
}

function loadGoogleScript() {
  return new Promise<void>((resolve, reject) => {
    if (window.google?.accounts?.id) {
      resolve();
      return;
    }
    const existing = document.getElementById("google-identity");
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () => reject(new Error("Failed to load Google script")));
      return;
    }
    const script = document.createElement("script");
    script.id = "google-identity";
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load Google script"));
    document.head.appendChild(script);
  });
}
