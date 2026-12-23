"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Building2,
  Globe,
  Heart,
  LogOut,
  Menu,
  Moon,
  Plus,
  Search,
  Shield,
  Sun,
  User,
  X,
} from "lucide-react";
import { useApp } from "./Providers";
import { BrandLogo } from "./BrandLogo";
import { Spinner } from "./Spinner";
import { LANGUAGE_LABELS, LangCode } from "@/lib/i18n";

export function Navbar() {
  const {
    user,
    wishlistCount,
    wishlistMax,
    lang,
    currency,
    setLang,
    setCurrency,
    logout,
    t,
  } = useApp();
  const { resolvedTheme, setTheme } = useTheme();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
      router.push("/");
    } finally {
      setLoggingOut(false);
    }
  };

  const navLinkCls = (href: string) =>
    `rounded-lg px-3 py-1.5 text-sm font-medium transition ${
      pathname === href
        ? "bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-white"
        : "text-zinc-600 hover:bg-zinc-100/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/70 dark:hover:text-white"
    }`;

  return (
    <header className="sticky top-0 z-40 w-full border-b border-zinc-200/80 bg-white/85 backdrop-blur-md dark:border-zinc-800/80 dark:bg-zinc-950/85">
      <div className="mx-auto flex h-16 w-full min-w-0 max-w-7xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6">
        {/* Brand */}
        <Link href="/" className="flex min-w-0 shrink items-center">
          <BrandLogo size={32} />
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1 md:flex">
          <Link href="/search" className={navLinkCls("/search")}>
            <span className="inline-flex items-center gap-1.5">
              <Search className="h-3.5 w-3.5" />
              {t("search")}
            </span>
          </Link>

          {!user && (
            <Link href="/register?role=OWNER" className={navLinkCls("/register")}>
              {t("listProperty")}
            </Link>
          )}

          {user?.role === "USER" && (
            <>
              <Link href="/user/wishlist" className={navLinkCls("/user/wishlist")}>
                <span className="inline-flex items-center gap-1.5">
                  <Heart className="h-3.5 w-3.5" />
                  {t("wishlist")} ({wishlistCount}/{wishlistMax})
                </span>
              </Link>
              <Link href="/user/inquiries" className={navLinkCls("/user/inquiries")}>
                {t("inquiries")}
              </Link>
              <Link href="/user/compare" className={navLinkCls("/user/compare")}>
                {t("compare")}
              </Link>
            </>
          )}

          {user?.role === "OWNER" && (
            <>
              <Link href="/owner/dashboard" className={navLinkCls("/owner/dashboard")}>
                {t("dashboard")}
              </Link>
              <Link href="/owner/properties" className={navLinkCls("/owner/properties")}>
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5" />
                  {t("myProperties")}
                </span>
              </Link>
              <Link href="/owner/inquiries" className={navLinkCls("/owner/inquiries")}>
                {t("inquiries")}
              </Link>
              <Link href="/owner/properties/new" className="ml-1 inline-flex items-center gap-1 rounded-xl bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900">
                <Plus className="h-3.5 w-3.5" />
                {t("addProperty")}
              </Link>
            </>
          )}

          {user?.role === "ADMIN" && (
            <>
              <Link href="/admin/dashboard" className={navLinkCls("/admin/dashboard")}>
                <span className="inline-flex items-center gap-1.5">
                  <Shield className="h-3.5 w-3.5" />
                  {t("admin")}
                </span>
              </Link>
              <Link href="/admin/properties" className={navLinkCls("/admin/properties")}>
                Properties
              </Link>
              <Link href="/admin/accounts" className={navLinkCls("/admin/accounts")}>
                Users & Owners
              </Link>
              <Link href="/admin/options" className={navLinkCls("/admin/options")}>
                Master Lists
              </Link>
              <Link href="/admin/settings" className={navLinkCls("/admin/settings")}>
                Security
              </Link>
            </>
          )}
        </nav>

        {/* Right Controls */}
        <div className="hidden items-center gap-2 md:flex">
          {/* Language */}
          <div className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2 py-1 text-xs dark:border-zinc-800">
            <Globe className="h-3.5 w-3.5 text-zinc-500" />
            <select
              aria-label="Language"
              value={lang}
              onChange={(e) => setLang(e.target.value as LangCode)}
              className="bg-transparent text-xs font-medium focus:outline-none dark:bg-zinc-950"
            >
              {Object.entries(LANGUAGE_LABELS).map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          {/* Currency */}
          <select
            aria-label="Currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="rounded-lg border border-zinc-200 bg-transparent px-2 py-1 text-xs font-medium focus:outline-none dark:border-zinc-800 dark:bg-zinc-950"
          >
            <option value="INR">₹ INR</option>
            <option value="USD">$ USD</option>
            <option value="EUR">€ EUR</option>
            <option value="GBP">£ GBP</option>
            <option value="AED">AED</option>
          </select>

          {/* Theme Toggle */}
          <button
            type="button"
            aria-label="Toggle theme"
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 text-zinc-600 transition hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            {mounted && resolvedTheme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {!user ? (
            <div className="flex items-center gap-2 pl-1">
              <Link href="/login" className="btn-secondary px-3 py-1.5 text-xs">
                {t("login")}
              </Link>
              <Link href="/register" className="btn-primary px-3 py-1.5 text-xs">
                {t("signUp")}
              </Link>
            </div>
          ) : (
            <div className="flex items-center gap-2 pl-1">
              <Link
                href={user.role === "ADMIN" ? "/admin/dashboard" : user.role === "OWNER" ? "/owner/dashboard" : "/user/profile"}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-800 dark:hover:bg-zinc-800"
              >
                <User className="h-3.5 w-3.5" />
                <span className="max-w-[100px] truncate">{user.name}</span>
              </Link>
              <button
                type="button"
                aria-label="Logout"
                disabled={loggingOut}
                onClick={handleLogout}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 text-zinc-600 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
              >
                {loggingOut ? <Spinner className="h-3.5 w-3.5" /> : <LogOut className="h-4 w-4" />}
              </button>
            </div>
          )}
        </div>

        {/* Mobile menu button */}
        <div className="flex shrink-0 items-center gap-2 md:hidden">
          <button
            type="button"
            aria-label="Toggle theme"
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800"
          >
            {mounted && resolvedTheme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            aria-label="Toggle menu"
            onClick={() => setMobileOpen((v) => !v)}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-zinc-200 bg-white px-4 pb-5 pt-3 dark:border-zinc-800 dark:bg-zinc-950 md:hidden">
          <div className="flex flex-col gap-1">
            <Link href="/search" onClick={() => setMobileOpen(false)} className={navLinkCls("/search")}>
              {t("search")}
            </Link>
            {user?.role === "USER" && (
              <>
                <Link href="/user/wishlist" onClick={() => setMobileOpen(false)} className={navLinkCls("/user/wishlist")}>
                  {t("wishlist")} ({wishlistCount}/{wishlistMax})
                </Link>
                <Link href="/user/inquiries" onClick={() => setMobileOpen(false)} className={navLinkCls("/user/inquiries")}>
                  {t("inquiries")}
                </Link>
                <Link href="/user/compare" onClick={() => setMobileOpen(false)} className={navLinkCls("/user/compare")}>
                  {t("compare")}
                </Link>
                <Link href="/user/profile" onClick={() => setMobileOpen(false)} className={navLinkCls("/user/profile")}>
                  {t("profile")}
                </Link>
              </>
            )}
            {user?.role === "OWNER" && (
              <>
                <Link href="/owner/dashboard" onClick={() => setMobileOpen(false)} className={navLinkCls("/owner/dashboard")}>
                  {t("dashboard")}
                </Link>
                <Link href="/owner/properties" onClick={() => setMobileOpen(false)} className={navLinkCls("/owner/properties")}>
                  {t("myProperties")}
                </Link>
                <Link href="/owner/properties/new" onClick={() => setMobileOpen(false)} className={navLinkCls("/owner/properties/new")}>
                  + {t("addProperty")}
                </Link>
                <Link href="/owner/inquiries" onClick={() => setMobileOpen(false)} className={navLinkCls("/owner/inquiries")}>
                  {t("inquiries")}
                </Link>
              </>
            )}
            {user?.role === "ADMIN" && (
              <>
                <Link href="/admin/dashboard" onClick={() => setMobileOpen(false)} className={navLinkCls("/admin/dashboard")}>
                  Admin Dashboard
                </Link>
                <Link href="/admin/properties" onClick={() => setMobileOpen(false)} className={navLinkCls("/admin/properties")}>
                  Properties
                </Link>
                <Link href="/admin/accounts" onClick={() => setMobileOpen(false)} className={navLinkCls("/admin/accounts")}>
                  Users & Owners
                </Link>
                <Link href="/admin/options" onClick={() => setMobileOpen(false)} className={navLinkCls("/admin/options")}>
                  Master Lists
                </Link>
                <Link href="/admin/settings" onClick={() => setMobileOpen(false)} className={navLinkCls("/admin/settings")}>
                  Security
                </Link>
              </>
            )}
          </div>

          <div className="mt-3 flex items-center gap-2 border-t border-zinc-200 pt-3 dark:border-zinc-800">
            <select
              value={lang}
              onChange={(e) => setLang(e.target.value as LangCode)}
              className="input py-1.5 text-xs"
            >
              {Object.entries(LANGUAGE_LABELS).map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </select>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="input py-1.5 text-xs"
            >
              <option value="INR">₹ INR</option>
              <option value="USD">$ USD</option>
              <option value="EUR">€ EUR</option>
              <option value="GBP">£ GBP</option>
              <option value="AED">AED</option>
            </select>
          </div>

          <div className="mt-3 flex gap-2">
            {!user ? (
              <>
                <Link href="/login" onClick={() => setMobileOpen(false)} className="btn-secondary flex-1">
                  {t("login")}
                </Link>
                <Link href="/register" onClick={() => setMobileOpen(false)} className="btn-primary flex-1">
                  {t("signUp")}
                </Link>
              </>
            ) : (
              <button onClick={handleLogout} disabled={loggingOut} className="btn-secondary w-full">
                {loggingOut ? <Spinner className="h-4 w-4" /> : <LogOut className="h-4 w-4" />}
                {loggingOut ? "Signing out..." : t("logout")}
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
