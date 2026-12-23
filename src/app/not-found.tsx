"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Home, Search } from "lucide-react";

export default function NotFoundPage() {
  const router = useRouter();

  return (
    <div className="mx-auto flex min-h-[72vh] max-w-2xl flex-col items-center justify-center px-4 py-16 text-center">
      {/* Animated Minimal Arabic Arch Emblem */}
      <div className="relative mb-8 flex h-44 w-44 items-center justify-center">
        {/* Soft pulsing gold halo */}
        <div className="animate-rr-glow absolute inset-2 rounded-full bg-[#C89B54]/20 blur-2xl dark:bg-[#D4AF6A]/15" />

        {/* Floating arch SVG */}
        <div className="animate-rr-float relative flex h-36 w-36 items-center justify-center rounded-[2.2rem] border border-zinc-200/90 bg-white shadow-xl shadow-zinc-900/5 dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-black/40">
          <svg
            width="92"
            height="92"
            viewBox="0 0 64 64"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            {/* Outer subtle pointed arch */}
            <path
              d="M15 50V32C15 22 24 15 32 9.5C40 15 49 22 49 32V50"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="stroke-zinc-300 dark:stroke-zinc-700"
            />
            {/* Inner doorway */}
            <path
              d="M21 50V34C21 27 27 22 32 18C37 22 43 27 43 34V50"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="stroke-zinc-900 dark:stroke-zinc-100"
            />
            {/* Threshold line */}
            <path
              d="M11 50H53"
              strokeWidth="2.6"
              strokeLinecap="round"
              className="stroke-zinc-900 dark:stroke-zinc-100"
            />
            {/* Warm sand-gold diamond star */}
            <path
              d="M32 29L36.5 34.5L32 40L27.5 34.5L32 29Z"
              fill="#C89B54"
            />
          </svg>
        </div>
      </div>

      <span className="mb-2 inline-flex items-center rounded-full border border-[#C89B54]/40 bg-[#C89B54]/10 px-3 py-1 text-xs font-semibold tracking-wider text-[#8C6422] dark:text-[#E5C585]">
        ERROR 404
      </span>

      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        Room not found
      </h1>
      <p className="mt-3 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
        The page or listing you&apos;re looking for may have moved, been disabled by the owner, or doesn&apos;t exist.
      </p>

      <div className="mt-8 flex w-full flex-col items-center justify-center gap-2.5 sm:w-auto sm:flex-row">
        <Link href="/search" className="btn-primary w-full px-5 sm:w-auto">
          <Search className="h-4 w-4" />
          Search Available Rooms
        </Link>
        <Link href="/" className="btn-secondary w-full px-5 sm:w-auto">
          <Home className="h-4 w-4" />
          Go Home
        </Link>
        <button
          type="button"
          onClick={() => router.back()}
          className="btn-secondary w-full px-4 sm:w-auto"
        >
          <ArrowLeft className="h-4 w-4" />
          Go Back
        </button>
      </div>
    </div>
  );
}
