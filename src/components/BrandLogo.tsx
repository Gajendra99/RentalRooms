"use client";

import React from "react";

/**
 * Clean, minimal Arabic-inspired arch logo mark for RantelRooms.
 * Minimal geometric pointed arch + single warm sand-gold diamond accent.
 * Zero clutter, adapts seamlessly to Light & Dark themes.
 */
export function BrandLogo({
  size = 32,
  showWordmark = true,
  className = "",
}: {
  size?: number;
  showWordmark?: boolean;
  className?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="RantelRooms logo"
        className="shrink-0"
      >
        <rect
          width="64"
          height="64"
          rx="16"
          className="fill-zinc-900 dark:fill-zinc-100"
        />
        {/* Minimal Arabic pointed arch doorway */}
        <path
          d="M19 48V32.5C19 24.5 26 18.8 32 14C38 18.8 45 24.5 45 32.5V48"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-zinc-50 dark:stroke-zinc-900"
        />
        {/* Clean base threshold line */}
        <path
          d="M15 48H49"
          strokeWidth="3.2"
          strokeLinecap="round"
          className="stroke-zinc-50 dark:stroke-zinc-900"
        />
        {/* Single subtle warm gold geometric diamond accent */}
        <path
          d="M32 27.5L36 32.5L32 37.5L28 32.5L32 27.5Z"
          fill="#C89B54"
        />
      </svg>

      {showWordmark && (
        <span className="text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
          Rantel<span className="text-[#B68942] dark:text-[#D4AF6A]">Rooms</span>
        </span>
      )}
    </span>
  );
}
