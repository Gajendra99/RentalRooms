"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { subscribeApiActivity } from "@/lib/api-client";

/**
 * Sleek global top loading bar (inspired by Linear / GitHub).
 * Instantly animates on:
 * 1) Any internal <Link> tap / route transition
 * 2) Any active apiFetch() request (search filters, wishlist, edits, admin actions)
 */
function NavigationProgressInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [navLoading, setNavLoading] = useState(false);
  const [apiCount, setApiCount] = useState(0);
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const hideRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const safetyRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isActive = navLoading || apiCount > 0;

  // Listen to global apiFetch activity
  useEffect(() => {
    return subscribeApiActivity((count) => setApiCount(count));
  }, []);

  // Trigger immediately when any internal link is tapped
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a");
      if (!anchor) return;
      if (anchor.target === "_blank" || anchor.hasAttribute("download")) return;

      const rawHref = anchor.getAttribute("href");
      if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("mailto:") || rawHref.startsWith("tel:")) {
        return;
      }

      try {
        const dest = new URL(anchor.href, window.location.href);
        if (dest.origin !== window.location.origin) return;
        const currentFull = `${window.location.pathname}${window.location.search}`;
        const destFull = `${dest.pathname}${dest.search}`;
        if (currentFull === destFull) return;

        setNavLoading(true);
        if (safetyRef.current) clearTimeout(safetyRef.current);
        safetyRef.current = setTimeout(() => setNavLoading(false), 8000);
      } catch {
        // ignore invalid URLs
      }
    };

    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, []);

  // Stop navigation loader as soon as route changes
  useEffect(() => {
    setNavLoading(false);
    if (safetyRef.current) {
      clearTimeout(safetyRef.current);
      safetyRef.current = null;
    }
  }, [pathname, searchParams]);

  // Smooth progress animation
  useEffect(() => {
    if (hideRef.current) {
      clearTimeout(hideRef.current);
      hideRef.current = null;
    }

    if (isActive) {
      setVisible(true);
      setProgress((p) => (p > 15 && p < 90 ? p : 18));
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = setInterval(() => {
        setProgress((p) => {
          if (p >= 88) return p;
          return p + Math.max(2, (90 - p) * 0.14);
        });
      }, 180);
    } else if (visible) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setProgress(100);
      hideRef.current = setTimeout(() => {
        setVisible(false);
        setProgress(0);
      }, 260);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isActive, visible]);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed left-0 right-0 top-0 z-[100] h-[3px] bg-transparent"
    >
      <div
        className="h-full bg-gradient-to-r from-[#B68942] via-[#D4AF6A] to-zinc-900 shadow-[0_0_8px_rgba(182,137,66,0.55)] transition-all duration-200 ease-out dark:to-zinc-100"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}

export function NavigationProgress() {
  return (
    <Suspense fallback={null}>
      <NavigationProgressInner />
    </Suspense>
  );
}
