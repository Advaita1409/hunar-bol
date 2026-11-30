"use client";

// Cute 2D avatar: a friendly head-and-shoulders portrait (big head, big shiny eyes, rosy smile,
// trade hat). Pure SVG, so it is instant, sharp at any size, works on every phone and can be saved
// as an image. Driven entirely by AvatarConfig, the same data the Avatar Studio edits.

import { forwardRef } from "react";
import type { AvatarConfig } from "@/lib/avatar/types";

function shade(hex: string, amt: number): string {
  const n = parseInt(hex.replace("#", ""), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v + amt * 255)));
  const r = c((n >> 16) & 255), g = c((n >> 8) & 255), b = c(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

const INK = "#1d1a1f";

function Hair({ a, back }: { a: AvatarConfig; back?: boolean }) {
  const c = a.hair.color;
  const s = a.hair.style;
  if (s === "bald") return null;
  if (back) {
    if (s === "long") return <path d="M52 92 Q50 150 62 170 L138 170 Q150 150 148 92 Z" fill={c} />;
    if (s === "braid") return <g fill={c}><path d="M56 96 Q52 130 60 150 L70 150 Q66 125 70 98 Z" /><path d="M144 96 Q148 130 140 150 L130 150 Q134 125 130 98 Z" /><circle cx="64" cy="156" r="7" /><circle cx="136" cy="156" r="7" /></g>;
    if (s === "ponytail") return <path d="M138 70 Q166 84 156 130 Q150 116 142 108 Z" fill={c} />;
    if (s === "bun") return <circle cx="100" cy="30" r="15" fill={c} />;
    return null;
  }
  switch (s) {
    case "buzz":
      return <path d="M56 78 Q58 40 100 38 Q142 40 144 78 Q130 58 100 56 Q70 58 56 78 Z" fill={c} opacity="0.9" />;
    case "curly":
      return (
        <g fill={c}>
          {[60, 74, 88, 102, 116, 130, 142].map((x, i) => (
            <circle key={x} cx={x} cy={i % 2 ? 46 : 54} r="15" />
          ))}
          <circle cx="56" cy="72" r="11" />
          <circle cx="144" cy="72" r="11" />
        </g>
      );
    case "sidepart":
      return <path d="M54 82 Q52 38 100 36 Q148 38 146 82 Q140 62 118 56 Q96 62 74 58 Q60 66 54 82 Z" fill={c} />;
    case "long":
    case "braid":
    case "ponytail":
    case "bun":
      return <path d="M54 86 Q52 36 100 34 Q148 36 146 86 Q136 58 100 54 Q64 58 54 86 Z" fill={c} />;
    default: // crop
      return <path d="M54 80 Q54 36 100 35 Q146 36 146 80 Q136 54 112 52 Q92 60 70 56 Q58 64 54 80 Z" fill={c} />;
  }
}

function Headwear({ a }: { a: AvatarConfig }) {
  const c = a.headwear.color;
  const d = shade(c, -0.18);
  switch (a.headwear.kind) {
    case "cap":
      return (
        <g>
          <path d="M54 66 Q54 26 100 25 Q146 26 146 66 Z" fill={c} />
          <path d="M100 66 L166 66 Q170 74 160 76 L100 74 Z" fill={d} />
          <circle cx="100" cy="27" r="4" fill={d} />
        </g>
      );
    case "hardhat":
      return (
        <g>
          <path d="M52 68 Q52 20 100 19 Q148 20 148 68 Z" fill={c} />
          <rect x="40" y="64" width="120" height="11" rx="5.5" fill={d} />
          <rect x="94" y="22" width="12" height="44" rx="6" fill={d} opacity="0.55" />
        </g>
      );
    case "beanie":
      return (
        <g>
          <path d="M54 70 Q54 22 100 22 Q146 22 146 70 Z" fill={c} />
          <rect x="50" y="60" width="100" height="16" rx="8" fill={d} />
          <circle cx="100" cy="20" r="8" fill={d} />
        </g>
      );
    case "bandana":
      return (
        <g>
          <path d="M54 66 Q56 34 100 33 Q144 34 146 66 Q120 56 100 58 Q80 56 54 66 Z" fill={c} />
          <path d="M142 58 L162 70 L148 76 Z" fill={d} />
        </g>
      );
    default:
      return null;
  }
}

function Eyes({ a }: { a: AvatarConfig }) {
  const wink = a.expression === "wink";
  const sleepy = a.face.eyes === "sleepy";
  const eye = (x: number, closed: boolean) =>
    closed ? (
      <path d={`M${x - 8} 104 Q${x} 98 ${x + 8} 104`} stroke={INK} strokeWidth="3.5" fill="none" strokeLinecap="round" />
    ) : (
      <g>
        <ellipse cx={x} cy={102} rx={a.face.eyes === "almond" ? 7.5 : 7} ry={sleepy ? 5 : a.face.eyes === "almond" ? 8 : 9} fill={INK} />
        <circle cx={x + 2.5} cy={98} r="2.6" fill="#fff" />
        <circle cx={x - 2} cy={105} r="1.2" fill="#fff" opacity="0.8" />
        {sleepy && <path d={`M${x - 9} 97 L${x + 9} 97`} stroke={a.skin} strokeWidth="5" />}
      </g>
    );
  return (
    <g>
      {eye(82, false)}
      {eye(118, wink)}
    </g>
  );
}

function Brows({ a }: { a: AvatarConfig }) {
  const c = a.hair.style === "bald" ? shade(a.skin, -0.35) : shade(a.hair.color, 0.02);
  const w = a.face.brows === "thick" ? 5 : 3.5;
  const up = a.expression === "surprised" ? -5 : 0;
  const arch = a.face.brows === "arched" ? 4 : 1.5;
  return (
    <g stroke={c} strokeWidth={w} strokeLinecap="round" fill="none">
      <path d={`M72 ${86 + up} Q82 ${86 + up - arch} 91 ${87 + up}`} />
      <path d={`M109 ${87 + up} Q118 ${86 + up - arch} 128 ${86 + up}`} />
    </g>
  );
}

function Mouth({ a }: { a: AvatarConfig }) {
  switch (a.expression) {
    case "grin":
    case "wink":
      return (
        <g>
          <path d="M84 120 Q100 142 116 120 Z" fill="#5a1f24" />
          <path d="M86 121 L114 121 Q112 126 100 127 Q88 126 86 121 Z" fill="#fff" />
          <path d="M92 132 Q100 136 108 132 Q104 128 100 128 Q96 128 92 132 Z" fill="#ef8a8a" />
        </g>
      );
    case "surprised":
      return <ellipse cx="100" cy="126" rx="6" ry="7.5" fill="#5a1f24" />;
    case "focused":
      return <path d="M90 124 L110 124" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />;
    case "calm":
      return <path d="M90 122 Q100 128 110 122" stroke={INK} strokeWidth="3.5" fill="none" strokeLinecap="round" />;
    default: // smile
      return <path d="M86 120 Q100 134 114 120" stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round" />;
  }
}

function FacialHair({ a }: { a: AvatarConfig }) {
  const c = a.hair.color;
  switch (a.face.facialHair) {
    case "mustache":
      return <path d="M84 116 Q92 110 100 115 Q108 110 116 116 Q108 120 100 117 Q92 120 84 116 Z" fill={c} />;
    case "beard":
      return <path d="M60 100 Q62 150 100 154 Q138 150 140 100 Q134 128 116 126 Q100 134 84 126 Q66 128 60 100 Z" fill={c} />;
    case "stubble":
      return <path d="M66 112 Q70 146 100 148 Q130 146 134 112 Q120 132 100 134 Q80 132 66 112 Z" fill={c} opacity="0.22" />;
    default:
      return null;
  }
}

function Outfit({ a }: { a: AvatarConfig }) {
  const p = a.outfit.primary;
  const ac = a.outfit.accent;
  const body = "M28 200 Q30 160 62 150 Q80 144 100 146 Q120 144 138 150 Q170 160 172 200 Z";
  return (
    <g>
      <path d={body} fill={a.outfit.kind === "overalls" || a.outfit.kind === "apron" ? ac : p} />
      {a.outfit.kind === "overalls" && (
        <g fill={p}>
          <path d="M66 200 L70 168 L130 168 L134 200 Z" />
          <rect x="70" y="148" width="10" height="24" rx="3" />
          <rect x="120" y="148" width="10" height="24" rx="3" />
          <circle cx="75" cy="170" r="3.5" fill={shade(p, 0.35)} />
          <circle cx="125" cy="170" r="3.5" fill={shade(p, 0.35)} />
        </g>
      )}
      {a.outfit.kind === "apron" && <path d="M72 200 L74 160 Q100 154 126 160 L128 200 Z" fill={p} />}
      {a.outfit.kind === "vest" && (
        <g>
          <path d="M44 200 Q46 162 72 152 L88 200 Z M156 200 Q154 162 128 152 L112 200 Z" fill={ac} />
          <rect x="50" y="176" width="34" height="5" fill="#ffffff" opacity="0.8" />
          <rect x="116" y="176" width="34" height="5" fill="#ffffff" opacity="0.8" />
        </g>
      )}
      {a.outfit.kind === "coverall" && <path d="M100 150 L100 200" stroke={shade(p, -0.2)} strokeWidth="3" />}
      {(a.outfit.kind === "polo" || a.outfit.kind === "coverall") && (
        <path d="M82 148 L100 162 L118 148 L112 146 L100 154 L88 146 Z" fill={a.outfit.kind === "polo" ? ac : shade(p, -0.12)} />
      )}
      {a.outfit.kind === "kurta" && (
        <g>
          <path d="M100 148 L100 186" stroke={ac} strokeWidth="4" />
          <circle cx="100" cy="164" r="2.5" fill={ac} />
          <circle cx="100" cy="176" r="2.5" fill={ac} />
        </g>
      )}
      {a.accessories.includes("gamchha") && <path d="M58 152 Q86 168 120 150 Q126 160 116 166 Q84 182 54 162 Z" fill="#ffffff" stroke={shade(p, -0.1)} strokeWidth="2" strokeDasharray="4 3" />}
      {a.accessories.includes("lanyard") && (
        <g>
          <path d="M84 148 L100 176 L116 148" stroke={INK} strokeWidth="2.5" fill="none" />
          <rect x="91" y="174" width="18" height="22" rx="3" fill="#fff" stroke={INK} strokeWidth="1.5" />
        </g>
      )}
    </g>
  );
}

export const Avatar2D = forwardRef<SVGSVGElement, { a: AvatarConfig; className?: string; title?: string }>(function Avatar2D({ a, className, title }, ref) {
  const skinShade = shade(a.skin, -0.08);
  return (
    <svg ref={ref} viewBox="0 0 200 200" className={className} role="img" aria-label={title ?? a.name} xmlns="http://www.w3.org/2000/svg">
      <Hair a={a} back />
      <Outfit a={a} />
      {/* neck */}
      <path d="M86 132 L86 152 Q100 160 114 152 L114 132 Z" fill={skinShade} />
      {/* ears */}
      <ellipse cx="54" cy="104" rx="9" ry="11" fill={skinShade} />
      <ellipse cx="146" cy="104" rx="9" ry="11" fill={skinShade} />
      {/* head */}
      <path d="M54 96 Q54 46 100 44 Q146 46 146 96 Q146 140 100 142 Q54 140 54 96 Z" fill={a.skin} />
      <FacialHair a={a} />
      <Hair a={a} />
      <Headwear a={a} />
      <Brows a={a} />
      <Eyes a={a} />
      {/* cheeks + nose */}
      <ellipse cx="72" cy="118" rx="8" ry="5" fill="#ff8f8f" opacity="0.35" />
      <ellipse cx="128" cy="118" rx="8" ry="5" fill="#ff8f8f" opacity="0.35" />
      <path d="M97 108 Q100 114 103 108" stroke={skinShade} strokeWidth="3" fill="none" strokeLinecap="round" />
      <Mouth a={a} />
      {a.accessories.includes("glasses") && (
        <g fill="none" stroke={INK} strokeWidth="3">
          <circle cx="82" cy="102" r="13" />
          <circle cx="118" cy="102" r="13" />
          <path d="M95 101 L105 101" />
        </g>
      )}
      {a.accessories.includes("earmuffs") && (
        <g fill={shade(a.headwear.color || "#1f4e8c", -0.1)}>
          <circle cx="52" cy="104" r="12" />
          <circle cx="148" cy="104" r="12" />
        </g>
      )}
    </svg>
  );
});
