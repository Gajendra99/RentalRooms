"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, Flag, Mail, MapPin, Shield, Sparkles, Users } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { useApp } from "@/components/Providers";
import { LocationPathMap, TrackPoint } from "@/components/LocationPathMap";
import { PageLoader, Spinner } from "@/components/Spinner";

interface AdminStats {
  totalUsers: number;
  totalOwners: number;
  totalProperties: number;
  activeProperties: number;
  pendingProperties: number;
  inactiveProperties: number;
  featuredProperties: number;
  totalInquiries: number;
  openReports: number;
}

interface LogItem {
  id: string;
  action: string;
  entityType: string;
  details: string | null;
  createdAt: string;
  actor: { name: string; role: string } | null;
}

export default function AdminDashboardPage() {
  const { notify } = useApp();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [logs, setLogs] = useState<LogItem[]>([]);
  const [locationPoints, setLocationPoints] = useState<TrackPoint[]>([]);
  const [locationsLoading, setLocationsLoading] = useState(true);
  const [locationsError, setLocationsError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiFetch<{ stats: AdminStats; recentLogs: LogItem[] }>("/api/v1/admin/dashboard")
      .then((res) => {
        setStats(res.data.stats);
        setLogs(res.data.recentLogs);
      })
      .catch((err) => notify((err as Error).message, "error"))
      .finally(() => setLoading(false));
  }, [notify]);

  useEffect(() => {
    let active = true;
    const fetchLocations = (silent = false) => {
      if (!silent) setLocationsLoading(true);
      apiFetch<{ points: TrackPoint[] }>("/api/v1/locations?limit=500")
        .then((res) => {
          if (!active) return;
          setLocationPoints(res.data.points);
          setLocationsError(null);
        })
        .catch((err) => {
          if (!active) return;
          setLocationsError((err as Error).message);
        })
        .finally(() => {
          if (active) setLocationsLoading(false);
        });
    };

    fetchLocations(false);
    const timer = setInterval(() => fetchLocations(true), 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const latestPoint = locationPoints[locationPoints.length - 1] ?? null;

  const cards = [
    { label: "Registered Users", val: stats?.totalUsers ?? "-", icon: Users },
    { label: "Registered Owners", val: stats?.totalOwners ?? "-", icon: Shield },
    { label: "Active Properties", val: stats?.activeProperties ?? "-", icon: Building2 },
    { label: "Inactive / Sold Out", val: stats?.inactiveProperties ?? "-", icon: Building2 },
    { label: "Featured (Top)", val: stats?.featuredProperties ?? "-", icon: Sparkles },
    { label: "Total Inquiries", val: stats?.totalInquiries ?? "-", icon: Mail },
    { label: "Open Reports", val: stats?.openReports ?? "-", icon: Flag },
    { label: "All Properties", val: stats?.totalProperties ?? "-", icon: Building2 },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Admin Dashboard</h1>
          <p className="mt-1 text-xs text-zinc-500">Full platform oversight: users, owners, properties, master lists, and reports.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/accounts" className="btn-secondary text-xs">Users & Owners</Link>
          <Link href="/admin/properties" className="btn-secondary text-xs">Properties</Link>
          <Link href="/admin/options" className="btn-secondary text-xs">Master Lists</Link>
          <Link href="/admin/locations" className="btn-secondary text-xs">Locations</Link>
          <Link href="/admin/settings" className="btn-primary text-xs">Security</Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="card p-5">
            <c.icon className="h-4 w-4 text-zinc-400" />
            <p className="mt-2 text-2xl font-semibold">
              {loading ? <Spinner className="h-5 w-5 text-zinc-400" /> : c.val}
            </p>
            <p className="text-xs text-zinc-500">{c.label}</p>
          </div>
        ))}
      </div>

      <div className="card mt-6 p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-1.5 text-sm font-semibold">
              <MapPin className="h-4 w-4 text-blue-600" />
              Live Location Updates
            </h2>
            <p className="text-xs text-zinc-500">
              {latestPoint
                ? `Latest: ${latestPoint.latitude.toFixed(5)}, ${latestPoint.longitude.toFixed(5)} · ${new Date(latestPoint.recordedAt).toLocaleString()} (${locationPoints.length} points)`
                : "Auto-refreshes every 30s with the latest device coordinates and path."}
            </p>
          </div>
          <Link href="/admin/locations" className="btn-secondary text-xs">
            Full Tracker & Recovery File Map →
          </Link>
        </div>
        {locationsLoading ? (
          <PageLoader label="Loading live location map..." />
        ) : locationsError ? (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
            Could not load locations: {locationsError}. Make sure <code>npx prisma db push</code> has been run for <code>DeviceLocationLog</code>.
          </p>
        ) : (
          <LocationPathMap
            points={locationPoints}
            accentColor="#2563eb"
            emptyLabel="No coordinates received yet. Open the tracker app and tap Start or Capture Now."
            heightClass="h-[340px]"
          />
        )}
      </div>

      <div className="card mt-6 p-5">
        <h2 className="text-sm font-semibold">Recent Platform Activity</h2>
        {loading ? (
          <PageLoader label="Loading activity..." />
        ) : logs.length === 0 ? (
          <p className="mt-3 text-xs text-zinc-500">No activity recorded yet.</p>
        ) : (
          <div className="mt-3 divide-y divide-zinc-100 text-xs dark:divide-zinc-800">
            {logs.map((log) => (
              <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <span className="font-medium">{log.action}</span>
                  <span className="text-zinc-500"> · {log.details || log.entityType}</span>
                </div>
                <span className="text-zinc-400">
                  {log.actor?.name || "System"} · {new Date(log.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
