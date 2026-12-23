"use client";

import React, { useState } from "react";
import { Clock, Eye, EyeOff, KeyRound, Mail, ShieldCheck } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { useApp } from "@/components/Providers";
import { Spinner } from "@/components/Spinner";

export default function AdminSettingsPage() {
  const { user, refreshUser, notify } = useApp();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    if (!newEmail.trim() && !newPassword) {
      notify("Enter a new email or a new password to update.", "error");
      return;
    }

    if (newPassword && newPassword !== confirmPassword) {
      notify("New password and confirm password do not match.", "error");
      return;
    }

    setSaving(true);
    try {
      await apiFetch("/api/v1/admin/security", {
        method: "PATCH",
        body: {
          currentPassword,
          ...(newEmail.trim() ? { newEmail: newEmail.trim() } : {}),
          ...(newPassword ? { newPassword } : {}),
        },
      });
      setCurrentPassword("");
      setNewEmail("");
      setNewPassword("");
      setConfirmPassword("");
      await refreshUser();
      notify("Admin credentials updated and session refreshed (1 hour).", "success");
    } catch (err) {
      notify((err as Error).message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-8 sm:px-6">
      <div className="mb-6">
        <h1 className="inline-flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <ShieldCheck className="h-5 w-5 text-[#B68942] dark:text-[#D4AF6A]" />
          Admin Security Settings
        </h1>
        <p className="mt-1 text-xs text-zinc-500">
          Current email: <strong>{user?.email || "—"}</strong>
        </p>
      </div>

      <div className="mb-5 flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
        <Clock className="h-4 w-4 shrink-0" />
        <span>
          For security, admin login sessions automatically expire after <strong>1 hour</strong>.
        </span>
      </div>

      <form onSubmit={handleSubmit} className="card space-y-4 p-6">
        <div>
          <label className="label">Current Password * (required to verify identity)</label>
          <div className="relative">
            <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type={showPwd ? "text" : "password"}
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current admin password"
              className="input pl-10 pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPwd((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
            >
              {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div className="border-t border-zinc-100 pt-4 dark:border-zinc-800">
          <label className="label">New Admin Email (optional)</label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="Leave blank to keep current email"
              className="input pl-10"
            />
          </div>
        </div>

        <div>
          <label className="label">New Password (optional, min 8 characters)</label>
          <input
            type={showPwd ? "text" : "password"}
            minLength={newPassword ? 8 : undefined}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Leave blank to keep current password"
            className="input"
          />
        </div>

        {newPassword && (
          <div>
            <label className="label">Confirm New Password *</label>
            <input
              type={showPwd ? "text" : "password"}
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              className="input"
            />
          </div>
        )}

        <button type="submit" disabled={saving} className="btn-primary w-full">
          {saving && <Spinner className="h-4 w-4" />}
          {saving ? "Verifying & Updating..." : "Update Admin Credentials"}
        </button>
      </form>
    </div>
  );
}
