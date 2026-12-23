"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { ThemeProvider } from "next-themes";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { LangCode, translate } from "@/lib/i18n";
import { WISHLIST_MAX_LIMIT } from "@/lib/property-utils";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  avatarUrl?: string | null;
  role: "USER" | "OWNER" | "ADMIN";
  isVerified: boolean;
  language: string;
  currency: string;
  theme: string;
}

interface ToastItem {
  id: number;
  message: string;
  type: "info" | "success" | "error";
}

interface AppContextValue {
  user: AuthUser | null;
  authLoading: boolean;
  wishlistCount: number;
  wishlistMax: number;
  lang: LangCode;
  currency: string;
  areaUnit: "sqft" | "sqm";
  t: (key: string) => string;
  setLang: (lang: LangCode) => void;
  setCurrency: (currency: string) => void;
  setAreaUnit: (unit: "sqft" | "sqm") => void;
  setWishlistCount: (count: number) => void;
  refreshUser: () => Promise<void>;
  setSessionUser: (user: AuthUser | null) => void;
  logout: () => Promise<void>;
  notify: (message: string, type?: "info" | "success" | "error") => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside Providers");
  return ctx;
}

function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [wishlistCount, setWishlistCount] = useState(0);
  const [lang, setLangState] = useState<LangCode>("en");
  const [currency, setCurrencyState] = useState("INR");
  const [areaUnit, setAreaUnit] = useState<"sqft" | "sqm">("sqft");
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback(
    (message: string, type: "info" | "success" | "error" = "info") => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const refreshUser = useCallback(async () => {
    try {
      const res = await apiFetch<{
        user: AuthUser;
        wishlistCount: number;
        wishlistMax: number;
      }>("/api/v1/me");
      setUser(res.data.user);
      setWishlistCount(res.data.wishlistCount);
      if (res.data.user.language === "en" || res.data.user.language === "hi" || res.data.user.language === "es") {
        setLangState(res.data.user.language);
      }
      if (res.data.user.currency) {
        setCurrencyState(res.data.user.currency);
      }
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        setUser(null);
        setWishlistCount(0);
      }
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    const savedLang = localStorage.getItem("rr_lang") as LangCode | null;
    const savedCurrency = localStorage.getItem("rr_currency");
    const savedUnit = localStorage.getItem("rr_unit") as "sqft" | "sqm" | null;
    if (savedLang && ["en", "hi", "es"].includes(savedLang)) setLangState(savedLang);
    if (savedCurrency) setCurrencyState(savedCurrency);
    if (savedUnit === "sqft" || savedUnit === "sqm") setAreaUnit(savedUnit);
    void refreshUser();
  }, [refreshUser]);

  const setLang = useCallback(
    (next: LangCode) => {
      setLangState(next);
      localStorage.setItem("rr_lang", next);
      if (user) {
        void apiFetch("/api/v1/me", { method: "PATCH", body: { language: next } }).catch(() => {});
      }
    },
    [user]
  );

  const setCurrency = useCallback(
    (next: string) => {
      setCurrencyState(next);
      localStorage.setItem("rr_currency", next);
      if (user) {
        void apiFetch("/api/v1/me", { method: "PATCH", body: { currency: next } }).catch(() => {});
      }
    },
    [user]
  );

  const handleSetAreaUnit = useCallback((next: "sqft" | "sqm") => {
    setAreaUnit(next);
    localStorage.setItem("rr_unit", next);
  }, []);

  const logout = useCallback(async () => {
    await apiFetch("/api/v1/auth/logout", { method: "POST" }).catch(() => {});
    setUser(null);
    setWishlistCount(0);
    notify("Signed out successfully.", "info");
  }, [notify]);

  const t = useCallback((key: string) => translate(lang, key), [lang]);

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        wishlistCount,
        wishlistMax: WISHLIST_MAX_LIMIT,
        lang,
        currency,
        areaUnit,
        t,
        setLang,
        setCurrency,
        setAreaUnit: handleSetAreaUnit,
        setWishlistCount,
        refreshUser,
        setSessionUser: setUser,
        logout,
        notify,
      }}
    >
      {children}
      {/* Minimal Toast Stack */}
      <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex flex-col gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto rounded-xl border px-4 py-3 text-sm font-medium shadow-lg backdrop-blur transition ${
              toast.type === "error"
                ? "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/90 dark:text-red-300"
                : toast.type === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/90 dark:text-emerald-300"
                  : "border-zinc-200 bg-white text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            }`}
          >
            {toast.message}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <AppStateProvider>{children}</AppStateProvider>
    </ThemeProvider>
  );
}
