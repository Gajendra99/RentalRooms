"use client";

import React, { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import { apiFetch } from "@/lib/api-client";
import { AuthUser, useApp } from "./Providers";
import { getClientRuntimeConfig } from "@/lib/runtime-config";
import { Spinner } from "./Spinner";

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (cfg: {
            client_id: string;
            callback: (res: { credential?: string }) => void;
          }) => void;
          renderButton: (el: HTMLElement, cfg: Record<string, unknown>) => void;
        };
      };
    };
  }
}

export function GoogleSignInButton({
  role = "USER",
  onSuccess,
}: {
  role?: "USER" | "OWNER";
  onSuccess: (user: AuthUser) => void;
}) {
  const { notify, refreshUser } = useApp();
  const { resolvedTheme } = useTheme();
  const btnRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const clientId = getClientRuntimeConfig().googleClientId;

  useEffect(() => {
    if (!clientId || !btnRef.current) return;

    const loadScript = () => {
      if (window.google?.accounts?.id && btnRef.current) {
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: async (response) => {
            if (!response.credential) return;
            setBusy(true);
            try {
              const res = await apiFetch<{ user: AuthUser }>("/api/v1/auth/google", {
                method: "POST",
                body: { idToken: response.credential, role },
              });
              await refreshUser();
              notify("Signed in with Google!", "success");
              onSuccess(res.data.user);
            } catch (err) {
              notify((err as Error).message, "error");
            } finally {
              setBusy(false);
            }
          },
        });
        btnRef.current.innerHTML = "";
        window.google.accounts.id.renderButton(btnRef.current, {
          theme: resolvedTheme === "dark" ? "filled_black" : "outline",
          size: "large",
          width: 320,
          text: "continue_with",
          shape: "pill",
        });
      }
    };

    if (document.getElementById("google-gsi-script")) {
      loadScript();
      return;
    }

    const script = document.createElement("script");
    script.id = "google-gsi-script";
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = loadScript;
    document.head.appendChild(script);
  }, [clientId, notify, onSuccess, refreshUser, resolvedTheme, role]);

  if (clientId) {
    return (
      <div className="flex flex-col items-center gap-2">
        <div ref={btnRef} className={busy ? "pointer-events-none opacity-60" : "flex justify-center"} />
        {busy && (
          <span className="inline-flex items-center gap-1.5 text-xs text-zinc-500">
            <Spinner className="h-3.5 w-3.5 text-[#B68942]" />
            Signing in with Google...
          </span>
        )}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() =>
        notify(
          "To enable live Google Login, add GOOGLE_CLIENT_ID in your .env file.",
          "info"
        )
      }
      className="btn-secondary w-full"
    >
      <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        />
        <path
          fill="#34A853"
          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        />
        <path
          fill="#FBBC05"
          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        />
        <path
          fill="#EA4335"
          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        />
      </svg>
      Continue with Google
    </button>
  );
}
