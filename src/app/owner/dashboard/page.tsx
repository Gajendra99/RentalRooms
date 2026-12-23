"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, Eye, Heart, Mail, Plus, Sparkles } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { useApp } from "@/components/Providers";
import { Spinner } from "@/components/Spinner";

interface OwnerProp {
  id: string;
  title: string;
  status: string;
  viewsCount: number;
  wishlistCount: number;
  inquiryCount: number;
}

export default function OwnerDashboardPage() {
  const { notify } = useApp();
  const [props, setProps] = useState<OwnerProp[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ items: OwnerProp[] }>("/api/v1/owner/properties")
      .then((res) => setProps(res.data.items))
      .catch((err) => notify((err as Error).message, "error"))
      .finally(() => setLoading(false));
  }, [notify]);

  const active = props.filter((p) => p.status === "ACTIVE").length;
  const inactive = props.filter((p) => ["RENTED", "SOLD_OUT", "DISABLED", "PAUSED"].includes(p.status)).length;
  const views = props.reduce((s, p) => s + p.viewsCount, 0);
  const inquiries = props.reduce((s, p) => s + p.inquiryCount, 0);
  const wishlists = props.reduce((s, p) => s + p.wishlistCount, 0);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Owner Dashboard</h1>
          <p className="mt-1 text-xs text-zinc-500">Manage your properties, availability, and tenant inquiries.</p>
        </div>
        <Link href="/owner/properties/new" className="btn-primary">
          <Plus className="h-4 w-4" />
          Add New Property
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[
          { label: "Active Listings", val: active, icon: Building2 },
          { label: "Sold Out / Disabled", val: inactive, icon: Building2 },
          { label: "Total Views", val: views, icon: Eye },
          { label: "Saved in Wishlists", val: wishlists, icon: Heart },
          { label: "Inquiries", val: inquiries, icon: Mail },
        ].map((c) => (
          <div key={c.label} className="card p-4">
            <c.icon className="h-4 w-4 text-zinc-400" />
            <p className="mt-2 text-2xl font-semibold">
              {loading ? <Spinner className="h-5 w-5 text-zinc-400" /> : c.val}
            </p>
            <p className="text-xs text-zinc-500">{c.label}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="card p-5">
          <h2 className="text-sm font-semibold">Quick Actions</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href="/owner/properties" className="btn-secondary text-xs">
              Manage My Properties
            </Link>
            <Link href="/owner/inquiries" className="btn-secondary text-xs">
              View Inquiries
            </Link>
          </div>
        </div>

        <div className="card border-dashed border-amber-300 bg-amber-50/50 p-5 dark:border-amber-800 dark:bg-amber-950/20">
          <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-800 dark:text-amber-300">
            <Sparkles className="h-4 w-4" />
            Show on Top Promotions (Coming Soon)
          </h2>
          <p className="mt-1 text-xs text-amber-700/90 dark:text-amber-200/80">
            Soon you will be able to boost your listings to appear at the top of search results.
          </p>
        </div>
      </div>
    </div>
  );
}
