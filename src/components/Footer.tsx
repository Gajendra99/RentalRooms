"use client";

import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { useApp } from "./Providers";
import { BrandLogo } from "./BrandLogo";

export function Footer() {
  const { t } = useApp();

  return (
    <footer className="mt-auto border-t border-zinc-200/80 bg-white dark:border-zinc-800/80 dark:bg-zinc-950">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-zinc-500 sm:flex-row sm:px-6 dark:text-zinc-400">
        <div className="flex flex-col items-center gap-1.5 sm:items-start">
          <BrandLogo size={24} />
          <span className="inline-flex items-center gap-1 text-[11px]">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
            AES-256-GCM Encrypted API · Auto WebP Compression · Light & Dark
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Link href="/search" className="hover:text-zinc-900 dark:hover:text-zinc-100">
            {t("search")}
          </Link>
          <Link href="/register?role=OWNER" className="hover:text-zinc-900 dark:hover:text-zinc-100">
            {t("listProperty")}
          </Link>
          <Link href="/admin/login" className="hover:text-zinc-900 dark:hover:text-zinc-100">
            Admin Portal
          </Link>
        </div>
      </div>
    </footer>
  );
}
