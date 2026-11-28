"use client";

// Drop-in avatar viewer used across the app. Handles: loading (a drawn placeholder in the
// avatar's own colours), no-WebGL devices (a flat portrait instead), and reduced-motion users.

import dynamic from "next/dynamic";
import { useEffect, useState, type MutableRefObject } from "react";
import type { Angle, AvatarConfig } from "@/lib/avatar/types";
import { getProfession } from "@/lib/avatar/professions";
import { cn } from "@/lib/utils";

const AvatarScene = dynamic(() => import("@/components/avatar/AvatarScene"), { ssr: false });

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** Flat silhouette in the avatar's colours: shown while 3D loads, and instead of it without WebGL. */
export function AvatarSilhouette({ a, className }: { a: AvatarConfig; className?: string }) {
  const hat = a.headwear.kind !== "none" ? a.headwear.color : a.hair.color;
  return (
    <svg viewBox="0 0 120 160" className={cn("h-full w-auto", className)} role="img" aria-label={a.name || getProfession(a.profession).english}>
      <ellipse cx="60" cy="152" rx="30" ry="5" fill="black" opacity="0.25" />
      <rect x="42" y="112" width="14" height="38" rx="7" fill="#34363B" />
      <rect x="64" y="112" width="14" height="38" rx="7" fill="#34363B" />
      <rect x="32" y="66" width="56" height="56" rx="24" fill={a.outfit.primary} />
      <rect x="40" y="74" width="40" height="30" rx="8" fill={a.outfit.accent} opacity="0.85" />
      <circle cx="60" cy="42" r="26" fill={a.skin} />
      <path d="M34 40a26 26 0 0 1 52 0z" fill={hat} />
      <circle cx="51" cy="44" r="2.6" fill="#151612" />
      <circle cx="69" cy="44" r="2.6" fill="#151612" />
      <path d="M52 53q8 6 16 0" stroke="#151612" strokeWidth="2.2" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function AvatarStage({
  avatar,
  angle = "front",
  interactive = false,
  className,
  capture,
  label,
  framing = "portrait",
}: {
  framing?: "portrait" | "full";
  avatar: AvatarConfig;
  angle?: Angle;
  interactive?: boolean;
  className?: string;
  capture?: MutableRefObject<(() => string | null) | null>;
  /** Accessible description of what is shown, e.g. "Ramesh, plumber, smiling" */
  label?: string;
}) {
  const [gl, setGl] = useState<boolean | null>(null);
  const [ready, setReady] = useState(false);
  const [motion, setMotion] = useState(true);

  useEffect(() => {
    setGl(hasWebGL());
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setMotion(!mq.matches);
    const on = () => setMotion(!mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  return (
    <div className={cn("relative h-full w-full", className)} role="img" aria-label={label} title={label}>
      {(!ready || gl === false) && (
        <div className="absolute inset-0 grid place-items-center p-6" aria-hidden={gl !== false}>
          <AvatarSilhouette a={avatar} className={cn("max-h-[70%]", gl !== false && "animate-pulse opacity-60")} />
        </div>
      )}
      {gl && (
        <div className={cn("absolute inset-0 transition-opacity duration-300", ready ? "opacity-100" : "opacity-0")}>
          <AvatarScene avatar={avatar} angle={angle} framing={framing} interactive={interactive} motion={motion} onReady={() => setReady(true)} capture={capture} />
        </div>
      )}
    </div>
  );
}
