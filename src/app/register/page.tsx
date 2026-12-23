"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Building2, Search } from "lucide-react";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { AuthUser } from "@/components/Providers";
import { BrandLogo } from "@/components/BrandLogo";
import { PageLoader } from "@/components/Spinner";

function RegisterForm() {
  const router = useRouter();
  const params = useSearchParams();
  const initialRole = params.get("role") === "OWNER" ? "OWNER" : "USER";
  const [role, setRole] = useState<"USER" | "OWNER">(initialRole);

  const afterSignup = (user: AuthUser) => {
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
        <h1 className="text-xl font-semibold tracking-tight">Create your account</h1>
        <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
          Choose how you want to use RentalRooms and continue with Google.
        </p>

        {/* Role Selector */}
        <div className="mt-6 grid grid-cols-2 gap-2">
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

        <div className="mt-6">
          <GoogleSignInButton role={role} onSuccess={afterSignup} />
        </div>

        <p className="mt-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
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
    <Suspense fallback={<PageLoader label="Loading signup..." />}>
      <RegisterForm />
    </Suspense>
  );
}
