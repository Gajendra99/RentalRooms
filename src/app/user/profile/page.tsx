"use client";

import React, { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { apiFetch } from "@/lib/api-client";
import { useApp } from "@/components/Providers";
import { LANGUAGE_LABELS, LangCode } from "@/lib/i18n";
import { Spinner } from "@/components/Spinner";

export default function ProfilePage() {
  const { user, refreshUser, setLang, setCurrency, notify } = useApp();
  const { theme, setTheme } = useTheme();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setPhone(user.phone || "");
    }
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/v1/me", {
        method: "PATCH",
        body: { name, phone, theme },
      });
      await refreshUser();
      notify("Profile updated.", "success");
    } catch (err) {
      notify((err as Error).message, "error");
    } finally {
      setSaving(false);
    }
  };

  if (!user) return null;

  return (
    <div className="mx-auto max-w-xl px-4 py-8 sm:px-6">
      <div className="card p-6">
        <h1 className="text-xl font-semibold tracking-tight">My Profile & Preferences</h1>
        <p className="mt-1 text-xs text-zinc-500">{user.email} · {user.role}</p>

        <form onSubmit={handleSave} className="mt-6 space-y-4">
          <div>
            <label className="label">Full Name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className="input" required />
          </div>
          <div>
            <label className="label">Phone</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className="input" />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="label">Language</label>
              <select value={user.language} onChange={(e) => setLang(e.target.value as LangCode)} className="input">
                {Object.entries(LANGUAGE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Currency</label>
              <select value={user.currency} onChange={(e) => setCurrency(e.target.value)} className="input">
                <option value="INR">INR</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
                <option value="AED">AED</option>
              </select>
            </div>
            <div>
              <label className="label">Theme</label>
              <select value={theme || "system"} onChange={(e) => setTheme(e.target.value)} className="input">
                <option value="system">System</option>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select>
            </div>
          </div>

          <button type="submit" disabled={saving} className="btn-primary">
            {saving && <Spinner className="h-4 w-4" />}
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </form>
      </div>
    </div>
  );
}
