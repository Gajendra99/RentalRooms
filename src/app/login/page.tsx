"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Building2, Search } from "lucide-react";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { AuthUser } from "@/components/Providers";
import { BrandLogo } from "@/components/BrandLogo";
import { PageLoader } from "@/components/Spinner";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const nextUrl = params.get("next");
  const initialRole = params.get("role") === "OWNER" ? "OWNER" : "USER";
  const [role, setRole] = useState<"USER" | "OWNER">(initialRole);

  const redirectAfterLogin = (user: AuthUser) => {
    if (nextUrl && nextUrl.startsWith("/")) {
      router.push(nextUrl);
      return;
    }
    if (user.role === "ADMIN") router.push("/admin/dashboard");
    else if (user.role === "OWNER") router.push("/owner/dashboard");
    else router.push("/search");
  };

  return (
    <div className="mx-auto flex max-w-md flex-col px-4 py-14 sm:px-6">
      <div className="card p-7 text-center">
        <div className="mb-5 flex justify-center">
          <BrandLogo size={36} />
        </div>
        <h1 className="text-xl font-semibold tracking-tight">Sign in to RentalRooms</h1>
        <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
          {nextUrl
            ? "Sign in with Google to view the full property details."
            : "Quick, secure sign-in with your Google account."}
        </p>

        {/* Role picker for first-time Google sign-ups */}
        <div className="mt-6">
          <p className="mb-2 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
            New here? Choose your account type:
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setRole("USER")}
              className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-medium transition ${
                role === "USER"
                  ? "border-[#B68942] bg-[#B68942]/10 text-[#8C6422] dark:border-[#D4AF6A] dark:bg-[#D4AF6A]/15 dark:text-[#E5C585]"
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
                  ? "border-[#B68942] bg-[#B68942]/10 text-[#8C6422] dark:border-[#D4AF6A] dark:bg-[#D4AF6A]/15 dark:text-[#E5C585]"
                  : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800"
              }`}
            >
              <Building2 className="h-4 w-4" />
              List Property
            </button>
          </div>
        </div>

        <div className="mt-6">
          <GoogleSignInButton role={role} onSuccess={redirectAfterLogin} />
        </div>

        <p className="mt-6 text-[11px] text-zinc-400">
          Existing accounts keep their current role automatically.
        </p>

        <div className="mt-5 border-t border-zinc-100 pt-4 text-[11px] text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
          Are you an administrator?{" "}
          <Link href="/admin/login" className="font-medium text-zinc-900 underline dark:text-zinc-100">
            Admin Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading sign-in..." />}>
      <LoginForm />
    </Suspense>
  );
}
