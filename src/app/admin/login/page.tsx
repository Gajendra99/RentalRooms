"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Shield } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { AuthUser, useApp } from "@/components/Providers";
import { Spinner } from "@/components/Spinner";

export default function AdminLoginPage() {
  const router = useRouter();
  const { refreshUser, notify } = useApp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch<{ user: AuthUser }>("/api/v1/auth/login", {
        method: "POST",
        body: { email, password },
      });
      if (res.data.user.role !== "ADMIN") {
        notify("This account does not have Admin access.", "error");
        return;
      }
      await refreshUser();
      notify("Signed in to Admin Portal.", "success");
      router.push("/admin/dashboard");
    } catch (err) {
      notify((err as Error).message, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-sm px-4 py-16">
      <div className="card p-7">
        <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900">
          <Shield className="h-5 w-5" />
        </div>
        <h1 className="text-lg font-semibold">Admin Sign In</h1>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          Private login for platform administrators only.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <div>
            <label className="label">Admin Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@gmail.com"
              className="input"
            />
          </div>
          <div>
            <label className="label">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="input"
            />
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading && <Spinner className="h-4 w-4" />}
            {loading ? "Verifying..." : "Enter Admin Portal"}
          </button>
        </form>
        <p className="mt-4 text-[11px] text-zinc-400">
          Demo: admin@gmail.com / Admin@123
        </p>
      </div>
    </div>
  );
}
