"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Heart,
  Lock,
  Search,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { PropertyCard, CardPropertyData } from "@/components/PropertyCard";
import { useApp } from "@/components/Providers";
import { CardSkeleton, Spinner } from "@/components/Spinner";

const ROOM_TYPES = [
  { code: "SINGLE_ROOM", label: "Single Room" },
  { code: "SINGLE_ROOM_KITCHEN", label: "Room + Kitchen" },
  { code: "STUDIO", label: "Studio" },
  { code: "1_BHK", label: "1 BHK" },
  { code: "2_BHK", label: "2 BHK" },
  { code: "3_BHK", label: "3 BHK" },
  { code: "PG_HOSTEL", label: "PG / Hostel" },
  { code: "FULL_HOUSE", label: "Full House" },
];

export default function LandingPage() {
  const { user, t } = useApp();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [type, setType] = useState("");
  const [previews, setPreviews] = useState<CardPropertyData[]>([]);
  const [loadingPreviews, setLoadingPreviews] = useState(true);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    setLoadingPreviews(true);
    apiFetch<{ items: CardPropertyData[] }>("/api/v1/properties/preview")
      .then((res) => setPreviews(res.data.items))
      .catch(() => {})
      .finally(() => setLoadingPreviews(false));
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searching) return;
    setSearching(true);
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (type) params.set("propertyType", type);
    router.push(`/search?${params.toString()}`);
  };

  return (
    <div className="flex flex-col">
      {/* Hero Section */}
      <section className="border-b border-zinc-200/70 bg-white dark:border-zinc-800/70 dark:bg-zinc-950">
        <div className="mx-auto max-w-5xl px-4 py-16 text-center sm:px-6 sm:py-24">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-zinc-50 px-3.5 py-1 text-xs font-medium text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
            Encrypted API · Transparent Utility Costs · Light & Dark
          </div>

          <h1 className="mx-auto max-w-3xl text-3xl font-semibold tracking-tight sm:text-5xl">
            {t("heroTitle")}
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm text-zinc-600 sm:text-base dark:text-zinc-400">
            {t("heroSubtitle")}
          </p>

          {/* Clean Search Bar */}
          <form
            onSubmit={handleSearch}
            className="mx-auto mt-8 flex max-w-3xl flex-col gap-2 rounded-2xl border border-zinc-200 bg-white p-2 shadow-sm sm:flex-row sm:items-center dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("searchPlaceholder")}
                className="w-full rounded-xl bg-transparent py-2.5 pl-9 pr-3 text-sm focus:outline-none"
              />
            </div>

            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm focus:outline-none sm:w-44 dark:border-zinc-800 dark:bg-zinc-950"
            >
              <option value="">All Property Types</option>
              {ROOM_TYPES.map((rt) => (
                <option key={rt.code} value={rt.code}>
                  {rt.label}
                </option>
              ))}
            </select>

            <button type="submit" disabled={searching} className="btn-primary px-6">
              {searching && <Spinner className="h-4 w-4" />}
              {searching ? "Searching..." : t("searchBtn")}
            </button>
          </form>

          {!user && (
            <p className="mt-4 inline-flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
              <Lock className="h-3.5 w-3.5" />
              {t("loginGateNote")}
            </p>
          )}

          {/* Quick Room Type Pills */}
          <div className="mt-8 flex flex-wrap justify-center gap-2">
            {ROOM_TYPES.map((rt) => (
              <Link
                key={rt.code}
                href={`/search?propertyType=${rt.code}`}
                className="rounded-full border border-zinc-200 bg-zinc-50 px-3.5 py-1.5 text-xs font-medium text-zinc-700 transition hover:border-zinc-400 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-600"
              >
                {rt.label}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Preview Listings Strip */}
      <section className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">
              {user ? "Featured & Latest Rooms" : "Preview Available Rooms"}
            </h2>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              {user
                ? "Click any listing to inspect full costs, parking, rules, and map location."
                : "Sign in to unlock full photos, exact address, utility charges, and owner contact."}
            </p>
          </div>
          <Link href="/search" className="inline-flex items-center gap-1 text-xs font-medium hover:underline">
            Explore all
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {loadingPreviews ? (
          <CardSkeleton count={4} />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {previews.slice(0, 4).map((item) => (
              <PropertyCard
                key={item.id}
                property={item}
                previewOnly={!user}
              />
            ))}
          </div>
        )}
      </section>

      {/* How It Works */}
      <section className="border-t border-zinc-200/70 bg-white dark:border-zinc-800/70 dark:bg-zinc-950">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <h2 className="text-center text-xl font-semibold tracking-tight">
            {t("howItWorks")}
          </h2>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {[
              {
                icon: CheckCircle2,
                title: "1. Simple Login or Google Sign-In",
                desc: "Sign up in seconds as a Room Seeker or Property Owner. Your privacy stays protected.",
              },
              {
                icon: SlidersHorizontal,
                title: "2. Filter Every Detail",
                desc: "Search by city, area (sqft), budget, bathroom/kitchen type, parking, shared area, rules, and extra utility bills.",
              },
              {
                icon: Heart,
                title: "3. Wishlist up to 20 & Contact",
                desc: "Save your top 20 favorite rooms, track if any become inactive/sold out, compare side by side, and message owners.",
              },
            ].map((step) => (
              <div key={step.title} className="card p-6">
                <step.icon className="h-6 w-6 text-zinc-900 dark:text-zinc-100" />
                <h3 className="mt-4 text-sm font-semibold">{step.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>

          {/* Owner CTA */}
          <div className="mt-10 flex flex-col items-start justify-between gap-4 rounded-2xl border border-zinc-200 bg-zinc-50 p-6 sm:flex-row sm:items-center dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold">Have a room or flat to rent?</h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  List your property in an easy 6-step form with custom restrictions, multiple utility costs, and instant sold-out toggle.
                </p>
              </div>
            </div>
            <Link href={user?.role === "OWNER" ? "/owner/properties/new" : "/register?role=OWNER"} className="btn-primary shrink-0">
              {t("listProperty")}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
