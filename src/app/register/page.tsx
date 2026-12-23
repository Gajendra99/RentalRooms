"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Building2, Search } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { AuthUser, useApp } from "@/components/Providers";
import { BrandLogo } from "@/components/BrandLogo";
import { Spinner } from "@/components/Spinner";

function RegisterForm() {
  const router = useRouter();
  const params = useSearchParams();
  const initialRole = params.get("role") === "OWNER" ? "OWNER" : "USER";
  const { refreshUser, notify } = useApp();

  const [role, setRole] = useState<"USER" | "OWNER">(initialRole);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [websiteTrap, setWebsiteTrap] = useState("");

  const afterSignup = (user: AuthUser) => {
    router.push(user.role === "OWNER" ? "/owner/dashboard" : "/search");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch<{ user: AuthUser }>("/api/v1/auth/register", {
        method: "POST",
        body: { name, email, phone, password, role, website: websiteTrap },
      });
      await refreshUser();
      notify("Account created successfully!", "success");
      afterSignup(res.data.user);
    } catch (err) {
      notify((err as Error).message, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-12 sm:px-6">
      <div className="card p-7">
        <div className="mb-4">
          <BrandLogo size={34} />
        </div>
        <h1 className="text-xl font-semibold tracking-tight">Create your account</h1>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          Choose how you want to use RantelRooms.
        </p>

        {/* Role Selector */}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setRole("USER")}
            className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-medium transition ${
              role === "USER"
                ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800"
            }`}
          >
            <Search className="h-4 w-4" />
            Find a Room
          </button>
          <button
            type="button"
            onClick={() => setRole("OWNER")}
            className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-medium transition ${
              role === "OWNER"
                ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800"
            }`}
          >
            <Building2 className="h-4 w-4" />
            List Property
          </button>
        </div>

        <div className="mt-5">
          <GoogleSignInButton role={role} onSuccess={afterSignup} />
        </div>

        <div className="my-5 flex items-center gap-3 text-[11px] text-zinc-400">
          <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
          OR WITH EMAIL
          <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <input type="text" name="website" tabIndex={-1} autoComplete="off" value={websiteTrap} onChange={(e) => setWebsiteTrap(e.target.value)} className="hidden" />
          <div>
            <label className="label">Full Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              className="input"
            />
          </div>
          <div>
            <label className="label">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="input"
            />
          </div>
          <div>
            <label className="label">Phone (optional)</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="input"
            />
          </div>
          <div>
            <label className="label">Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="input"
            />
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading && <Spinner className="h-4 w-4" />}
            {loading ? "Creating account..." : `Create ${role === "OWNER" ? "Owner" : "User"} Account`}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-zinc-500 dark:text-zinc-400">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-zinc-900 underline dark:text-zinc-100">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="py-20 text-center text-sm text-zinc-500">Loading...</div>}>
      <RegisterForm />
    </Suspense>
  );
}
