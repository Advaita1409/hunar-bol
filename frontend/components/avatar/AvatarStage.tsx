"use client";

// Drop-in avatar viewer used across the app: the cute 2D portrait (components/avatar/Avatar2D).
// SVG, so it renders instantly on any phone, needs no WebGL, and can be saved as an image.

import { useEffect, useRef, type MutableRefObject } from "react";
import type { Angle, AvatarConfig } from "@/lib/avatar/types";
import { normaliseAvatar } from "@/lib/avatar/store";
import { cn } from "@/lib/utils";
import { Avatar2D } from "@/components/avatar/Avatar2D";

/** Small avatar for lists, cards and the header. */
export function AvatarSilhouette({ a, className }: { a: AvatarConfig; className?: string }) {
  const safe = normaliseAvatar(a) ?? a;
  return <Avatar2D a={safe} className={cn("h-full w-auto", className)} />;
}

export function AvatarStage({
  avatar,
  angle = "front",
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
  const svg = useRef<SVGSVGElement>(null);
  const safe = normaliseAvatar(avatar) ?? avatar;

  // The studio saves a thumbnail: serialise the SVG into a data URL.
  useEffect(() => {
    if (!capture) return;
    capture.current = () => {
      if (!svg.current) return null;
      const xml = new XMLSerializer().serializeToString(svg.current);
      return `data:image/svg+xml;base64,${window.btoa(unescape(encodeURIComponent(xml)))}`;
    };
  }, [capture]);

  return (
    <div className={cn("relative grid h-full w-full place-items-center", className)} role="img" aria-label={label} title={label}>
      <Avatar2D
        ref={svg}
        a={safe}
        title={label}
        className={cn(
          "h-full max-h-full w-auto drop-shadow-[0_18px_24px_rgba(15,30,70,0.18)] transition-transform duration-300",
          framing === "full" ? "max-w-[70%] p-6" : "max-w-[92%] p-2",
          angle === "side" && "-scale-x-100",
          angle === "back" && "opacity-90",
        )}
      />
    </div>
  );
}
