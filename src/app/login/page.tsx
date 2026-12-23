"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { AuthUser, useApp } from "@/components/Providers";
import { BrandLogo } from "@/components/BrandLogo";
import { Spinner } from "@/components/Spinner";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const nextUrl = params.get("next");
  const { refreshUser, notify } = useApp();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [websiteTrap, setWebsiteTrap] = useState("");

  const redirectAfterLogin = (user: AuthUser) => {
    if (nextUrl && nextUrl.startsWith("/")) {
      router.push(nextUrl);
      return;
    }
    if (user.role === "ADMIN") router.push("/admin/dashboard");
    else if (user.role === "OWNER") router.push("/owner/dashboard");
    else router.push("/search");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch<{ user: AuthUser }>("/api/v1/auth/login", {
        method: "POST",
        body: { email, password, website: websiteTrap },
      });
      await refreshUser();
      notify(`Welcome back, ${res.data.user.name}!`, "success");
      redirectAfterLogin(res.data.user);
    } catch (err) {
      notify((err as Error).message, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-14 sm:px-6">
      <div className="card p-7">
        <div className="mb-4">
          <BrandLogo size={34} />
        </div>
        <h1 className="text-xl font-semibold tracking-tight">Sign in to RantelRooms</h1>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          {nextUrl
            ? "Please sign in to view the requested property details."
            : "Access full room details, filters, wishlist, and owner tools."}
        </p>

        <div className="mt-5">
          <GoogleSignInButton role="USER" onSuccess={redirectAfterLogin} />
        </div>

        <div className="my-5 flex items-center gap-3 text-[11px] text-zinc-400">
          <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
          OR WITH EMAIL
          <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <input type="text" name="website" tabIndex={-1} autoComplete="off" value={websiteTrap} onChange={(e) => setWebsiteTrap(e.target.value)} className="hidden" />
          <div>
            <label className="label">Email</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="input pl-9"
              />
            </div>
          </div>

          <div>
            <label className="label">Password</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type={showPwd ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="input pl-9 pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
              >
                {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading && <Spinner className="h-4 w-4" />}
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        {/* Quick demo credential buttons for easy testing */}
        <div className="mt-5 rounded-xl border border-dashed border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
          <p className="mb-2 text-[11px] font-medium text-zinc-500">Demo Accounts (click to fill):</p>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                setEmail("user@gmail.com");
                setPassword("Admin@123");
              }}
              className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900"
            >
              User
            </button>
            <button
              type="button"
              onClick={() => {
                setEmail("owner@gmail.com");
                setPassword("Admin@123");
              }}
              className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900"
            >
              Owner
            </button>
            <button
              type="button"
              onClick={() => {
                setEmail("admin@gmail.com");
                setPassword("Admin@123");
              }}
              className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900"
            >
              Admin
            </button>
          </div>
        </div>

        <p className="mt-5 text-center text-xs text-zinc-500 dark:text-zinc-400">
          New here?{" "}
          <Link href="/register" className="font-medium text-zinc-900 underline dark:text-zinc-100">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="py-20 text-center text-sm text-zinc-500">Loading...</div>}>
      <LoginForm />
    </Suspense>
  );
}
