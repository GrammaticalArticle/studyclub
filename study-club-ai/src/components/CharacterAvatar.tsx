"use client";

import { useEffect, useState } from "react";
import type { CharacterId } from "@/lib/types";

interface CharacterAvatarProps {
  characterId: CharacterId;
  size?: "xs" | "sm" | "md" | "hero";
  customPortrait?: string | null;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<CharacterAvatarProps["size"]>, string> = {
  xs: "h-6 w-6 rounded-full",
  sm: "h-8 w-8 rounded-full",
  md: "h-10 w-10 rounded-full",
  hero: "h-40 w-40 rounded-3xl sm:h-48 sm:w-48",
};

const FILE_EXTS = ["png", "webp", "jpg"];

function FallbackVector({ characterId, isHero }: { characterId: CharacterId; isHero: boolean }) {
  if (characterId === "alya") {
    return (
      <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br from-slate-100 via-rose-50 to-sky-100 dark:from-slate-800 dark:via-rose-950/60 dark:to-sky-950/60">
        <svg viewBox="0 0 120 120" className={isHero ? "h-28 w-28" : "h-3/4 w-3/4"} fill="none">
          <circle cx="60" cy="60" r="46" stroke="#fb7185" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.55" />
          <path d="M60 18V102M18 60H102M30 30L90 90M90 30L30 90" stroke="#64748b" strokeWidth="2.5" strokeLinecap="round" className="dark:stroke-slate-300" />
          <path d="M60 28L67 45L60 39L53 45L60 28ZM60 92L67 75L60 81L53 75L60 92ZM28 60L45 53L39 60L45 67L28 60ZM92 60L75 53L81 60L75 67L92 60Z" fill="#f43f5e" />
          <circle cx="60" cy="60" r="10" fill="#ffffff" stroke="#f43f5e" strokeWidth="2.5" />
        </svg>
        {isHero && (
          <span className="absolute bottom-3 rounded-full bg-white/85 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-rose-600 shadow-sm dark:bg-zinc-900/80 dark:text-rose-300">
            ALYA
          </span>
        )}
      </div>
    );
  }

  if (characterId === "miku") {
    return (
      <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br from-cyan-100 via-teal-50 to-emerald-100 dark:from-cyan-950/70 dark:via-teal-950/70 dark:to-emerald-950/70">
        <svg viewBox="0 0 120 120" className={isHero ? "h-28 w-28" : "h-3/4 w-3/4"} fill="none">
          <rect x="20" y="54" width="10" height="22" rx="5" fill="#14b8a6" />
          <rect x="36" y="34" width="10" height="58" rx="5" fill="#06b6d4" />
          <rect x="52" y="20" width="10" height="82" rx="5" fill="#0d9488" />
          <rect x="68" y="38" width="10" height="52" rx="5" fill="#2dd4bf" />
          <rect x="84" y="48" width="10" height="32" rx="5" fill="#14b8a6" />
          <circle cx="92" cy="28" r="7" fill="#f43f5e" opacity="0.85" />
        </svg>
        {isHero && (
          <span className="absolute bottom-3 rounded-full bg-white/85 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-teal-700 shadow-sm dark:bg-zinc-900/80 dark:text-teal-300">
            MIKU
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br from-red-100 via-rose-100 to-orange-50 dark:from-red-950/75 dark:via-rose-950/60 dark:to-zinc-900">
      <svg viewBox="0 0 120 120" className={isHero ? "h-28 w-28" : "h-3/4 w-3/4"} fill="none">
        <path d="M22 68C22 40 38 28 60 28C82 28 98 40 98 68" stroke="#ef4444" strokeWidth="5" strokeLinecap="round" />
        <path d="M22 68L10 90L32 82L22 68Z" fill="#dc2626" />
        <path d="M98 68L110 90L88 82L98 68Z" fill="#dc2626" />
        <path d="M40 72C46 58 54 58 60 72C66 86 74 86 80 72" stroke="#f97316" strokeWidth="4.5" strokeLinecap="round" />
        <circle cx="60" cy="48" r="9" fill="#ef4444" opacity="0.9" />
      </svg>
      {isHero && (
        <span className="absolute bottom-3 rounded-full bg-white/85 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-red-600 shadow-sm dark:bg-zinc-900/80 dark:text-red-300">
          TETO
        </span>
      )}
    </div>
  );
}

export default function CharacterAvatar({
  characterId,
  size = "sm",
  customPortrait,
  className = "",
}: CharacterAvatarProps) {
  const [extIndex, setExtIndex] = useState(0);
  const [useFallback, setUseFallback] = useState(false);

  useEffect(() => {
    setExtIndex(0);
    setUseFallback(false);
  }, [characterId, customPortrait]);

  const isHero = size === "hero";
  const src = customPortrait || `/characters/${characterId}.${FILE_EXTS[extIndex]}`;

  return (
    <div
      className={`relative shrink-0 overflow-hidden border border-zinc-200/80 bg-white shadow-sm dark:border-zinc-700/80 dark:bg-zinc-900 ${SIZE_CLASSES[size]} ${className}`}
    >
      {useFallback ? (
        <FallbackVector characterId={characterId} isHero={isHero} />
      ) : (
        <img
          src={src}
          alt={characterId}
          className="h-full w-full object-cover object-top"
          onError={() => {
            if (customPortrait) {
              setUseFallback(true);
            } else if (extIndex < FILE_EXTS.length - 1) {
              setExtIndex((i) => i + 1);
            } else {
              setUseFallback(true);
            }
          }}
        />
      )}
    </div>
  );
}
