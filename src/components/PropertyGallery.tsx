"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ChevronLeft,
  ChevronRight,
  Images,
  Maximize2,
  X,
} from "lucide-react";

export interface GalleryPhoto {
  url: string;
  caption?: string;
}

/**
 * Modern, balanced bento-style photo gallery that adapts cleanly to ANY photo count:
 * - 1 photo  -> Full-width showcase
 * - 2 photos -> Balanced 50 / 50 split (zero empty space)
 * - 3 photos -> Big hero left + 2 equal stacked right
 * - 4 photos -> Hero left + 1 top right + 2 bottom right
 * - 5+ photos -> Classic Airbnb hero left + 2x2 grid right with "+N Show all" badge
 */
export function PropertyGallery({
  photos,
  title,
  isInactive = false,
}: {
  photos: GalleryPhoto[];
  title: string;
  isInactive?: boolean;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const count = photos.length;
  const imgFilter = isInactive ? "grayscale opacity-80" : "";

  const goPrev = () => setActiveIndex((p) => (p - 1 + count) % count);
  const goNext = () => setActiveIndex((p) => (p + 1) % count);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || count <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) < 45) return;
    if (delta < 0) goNext();
    else goPrev();
  };

  const openAt = (idx: number) => {
    setActiveIndex(idx);
    setLightboxOpen(true);
  };

  // Keyboard navigation & background scroll lock while lightbox is open
  useEffect(() => {
    if (!lightboxOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxOpen(false);
      if (e.key === "ArrowRight") setActiveIndex((p) => (p + 1) % count);
      if (e.key === "ArrowLeft") setActiveIndex((p) => (p - 1 + count) % count);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [lightboxOpen, count]);

  const tile = (idx: number, className = "", extraOverlay?: React.ReactNode) => {
    const photo = photos[idx];
    if (!photo) return null;
    return (
      <button
        key={`${photo.url}-${idx}`}
        type="button"
        onClick={() => openAt(idx)}
        className={`group relative block h-full w-full overflow-hidden bg-zinc-100 p-0 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#B68942] dark:bg-zinc-900 ${className}`}
      >
        <img
          src={photo.url}
          alt={photo.caption || `${title} photo ${idx + 1}`}
          className={`block h-full w-full object-cover transition duration-300 group-hover:brightness-[1.06] ${imgFilter}`}
        />
        {/* Subtle bottom gradient for clean readability of badges */}
        <span className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/45 via-black/10 to-transparent opacity-0 transition duration-200 group-hover:opacity-100" />
        {photo.caption && (
          <span className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-medium text-white opacity-0 backdrop-blur-sm transition duration-200 group-hover:opacity-100">
            {photo.caption}
          </span>
        )}
        {extraOverlay}
      </button>
    );
  };

  return (
    <>
      <div className="isolate relative overflow-hidden rounded-2xl border border-zinc-200/70 bg-zinc-100 shadow-sm dark:border-zinc-800/80 dark:bg-zinc-900">
        {/* Mobile: sleek full-width swipeable image + compact thumbnail strip */}
        <div className="md:hidden">
          <div
            className="relative h-[280px] w-full touch-pan-y sm:h-[340px]"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            {tile(activeIndex)}
            {count > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous photo"
                  onClick={() => setActiveIndex((p) => (p - 1 + count) % count)}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-1.5 text-white backdrop-blur-sm"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next photo"
                  onClick={() => setActiveIndex((p) => (p + 1) % count)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-1.5 text-white backdrop-blur-sm"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
          {count > 1 && (
            <div className="flex gap-1.5 overflow-x-auto bg-white p-2 dark:bg-zinc-950">
              {photos.map((p, idx) => (
                <button
                  key={`${p.url}-mob-${idx}`}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className={`block h-14 w-20 shrink-0 overflow-hidden rounded-lg border-2 p-0 transition ${
                    idx === activeIndex
                      ? "border-[#B68942] dark:border-[#D4AF6A]"
                      : "border-transparent opacity-65"
                  }`}
                >
                  <img src={p.url} alt="" className="block h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Desktop: balanced adaptive bento layouts (NO empty voids!) */}
        <div className="hidden h-[430px] w-full gap-1.5 md:grid lg:h-[460px]">
          {count === 1 && tile(0)}

          {count === 2 && (
            <div className="grid h-full grid-cols-2 gap-1.5">
              {tile(0)}
              {tile(1)}
            </div>
          )}

          {count === 3 && (
            <div className="grid h-full grid-cols-[1.6fr_1fr] gap-1.5">
              {tile(0)}
              <div className="grid h-full grid-rows-2 gap-1.5">
                {tile(1)}
                {tile(2)}
              </div>
            </div>
          )}

          {count === 4 && (
            <div className="grid h-full grid-cols-[1.4fr_1fr] gap-1.5">
              {tile(0)}
              <div className="grid h-full grid-rows-2 gap-1.5">
                {tile(1)}
                <div className="grid h-full grid-cols-2 gap-1.5">
                  {tile(2)}
                  {tile(3)}
                </div>
              </div>
            </div>
          )}

          {count >= 5 && (
            <div className="grid h-full grid-cols-2 gap-1.5">
              {tile(0)}
              <div className="grid h-full grid-cols-2 grid-rows-2 gap-1.5">
                {tile(1)}
                {tile(2)}
                {tile(3)}
                {tile(
                  4,
                  "",
                  count > 5 ? (
                    <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/45 text-sm font-semibold text-white backdrop-blur-[1px]">
                      +{count - 5} more
                    </span>
                  ) : null
                )}
              </div>
            </div>
          )}
        </div>

        {/* Clean floating action pill (bottom-right) */}
        <button
          type="button"
          onClick={() => openAt(activeIndex)}
          className="absolute bottom-3.5 right-3.5 z-10 inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-zinc-950/75 px-3 py-1.5 text-xs font-medium text-white shadow-lg backdrop-blur-md transition hover:bg-zinc-900"
        >
          {count > 1 ? (
            <>
              <Images className="h-3.5 w-3.5 text-[#D4AF6A]" />
              Show all {count} photos
            </>
          ) : (
            <>
              <Maximize2 className="h-3.5 w-3.5 text-[#D4AF6A]" />
              View full photo
            </>
          )}
        </button>
      </div>

      {/* Fullscreen Viewport-Locked Lightbox with Thumbnail Filmstrip */}
      {lightboxOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] flex h-dvh w-dvw flex-col bg-zinc-950/96 text-white backdrop-blur-md"
            onClick={() => setLightboxOpen(false)}
          >
            {/* Top Bar */}
            <div
              className="flex shrink-0 items-center justify-between px-4 py-3 sm:px-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{title}</p>
                <p className="text-[11px] text-zinc-400">
                  {activeIndex + 1} / {count}
                  {photos[activeIndex]?.caption ? ` · ${photos[activeIndex].caption}` : ""}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close gallery"
                onClick={() => setLightboxOpen(false)}
                className="rounded-full bg-white/10 p-2 text-white transition hover:bg-white/20"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Center Image Stage (supports swipe left/right on phones) */}
            <div
              className="relative flex min-h-0 flex-1 touch-pan-y items-center justify-center px-4 sm:px-14"
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
            >
              {count > 1 && (
                <button
                  type="button"
                  aria-label="Previous photo"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveIndex((p) => (p - 1 + count) % count);
                  }}
                  className="absolute left-3 z-10 rounded-full bg-white/10 p-2.5 text-white transition hover:bg-white/25 sm:left-5"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>
              )}

              <img
                src={photos[activeIndex]?.url}
                alt={photos[activeIndex]?.caption || title}
                onClick={(e) => e.stopPropagation()}
                className="max-h-full max-w-full rounded-xl object-contain shadow-2xl"
              />

              {count > 1 && (
                <button
                  type="button"
                  aria-label="Next photo"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveIndex((p) => (p + 1) % count);
                  }}
                  className="absolute right-3 z-10 rounded-full bg-white/10 p-2.5 text-white transition hover:bg-white/25 sm:right-5"
                >
                  <ChevronRight className="h-6 w-6" />
                </button>
              )}
            </div>

            {/* Bottom Thumbnail Filmstrip */}
            {count > 1 && (
              <div
                className="flex shrink-0 items-center justify-center gap-2 overflow-x-auto px-4 py-3.5"
                onClick={(e) => e.stopPropagation()}
              >
                {photos.map((p, idx) => (
                  <button
                    key={`${p.url}-lb-${idx}`}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    className={`block h-14 w-20 shrink-0 overflow-hidden rounded-lg border-2 p-0 transition ${
                      idx === activeIndex
                        ? "border-[#D4AF6A] opacity-100"
                        : "border-transparent opacity-45 hover:opacity-85"
                    }`}
                  >
                    <img src={p.url} alt="" className="block h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
}
