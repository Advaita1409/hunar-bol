"use client";

// Building blocks of the stylised worker: head, face, hair, headwear and clothing.
// Everything is made from soft primitives so it renders crisply on low-end phones and needs no
// downloaded models. Shapes are sized for a ~2.3 unit tall figure standing on y = 0, facing +z.

import { RoundedBox } from "@react-three/drei";
import { useMemo } from "react";
import * as THREE from "three";
import type { AvatarConfig, BrowShape, Expression, EyeShape } from "@/lib/avatar/types";

export const INK = "#151612";

/** Matte vinyl, the toy-figure finish used for skin, cloth and hair. */
export function Mat({ color, rough = 0.62, metal = 0, opacity = 1 }: { color: string; rough?: number; metal?: number; opacity?: number }) {
  return <meshStandardMaterial color={color} roughness={rough} metalness={metal} transparent={opacity < 1} opacity={opacity} />;
}

export function shade(hex: string, amount: number) {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.min(1, Math.max(0, hsl.l + amount)));
  return `#${c.getHexString()}`;
}

/* ---------------- Face ---------------- */

const EYE_SCALE: Record<EyeShape, [number, number, number]> = {
  round: [1, 1.18, 0.6],
  almond: [1.3, 0.82, 0.6],
  sleepy: [1.25, 0.58, 0.6],
};

function Eye({ x, shape, closed }: { x: number; shape: EyeShape; closed: boolean }) {
  if (closed) {
    // a closed eye is a small upturned arc
    return (
      <mesh position={[x, 0.06, 0.37]} rotation={[0, 0, Math.PI]}>
        <torusGeometry args={[0.042, 0.011, 8, 16, Math.PI]} />
        <Mat color={INK} rough={0.4} />
      </mesh>
    );
  }
  return (
    <group position={[x, 0.05, 0.36]}>
      <mesh scale={EYE_SCALE[shape]}>
        <sphereGeometry args={[0.05, 20, 20]} />
        <meshStandardMaterial color={INK} roughness={0.15} metalness={0.1} />
      </mesh>
      <mesh position={[0.016, 0.02, 0.03]}>
        <sphereGeometry args={[0.012, 8, 8]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
    </group>
  );
}

const BROW_TILT: Record<Expression, number> = { smile: 0.05, grin: 0.12, calm: 0, focused: -0.28, surprised: 0.25, wink: 0.1 };
const BROW_LIFT: Record<Expression, number> = { smile: 0, grin: 0.01, calm: -0.01, focused: -0.02, surprised: 0.045, wink: 0.01 };

function Brow({ x, shape, expression, color }: { x: number; shape: BrowShape; expression: Expression; color: string }) {
  const side = Math.sign(x);
  const thick = shape === "thick" ? 0.022 : 0.014;
  const arch = shape === "arched" ? 0.12 : 0;
  // Capsules stand upright by default, so turn them flat and then tilt by the expression.
  return (
    <mesh position={[x, 0.165 + BROW_LIFT[expression], 0.355]} rotation={[0, 0, Math.PI / 2 - side * (BROW_TILT[expression] + arch)]}>
      <capsuleGeometry args={[thick, 0.075, 4, 8]} />
      <Mat color={color} />
    </mesh>
  );
}

function Mouth({ expression }: { expression: Expression }) {
  const z = 0.37;
  switch (expression) {
    case "grin":
      return (
        <group position={[0, -0.17, z - 0.01]}>
          <mesh rotation={[0, 0, Math.PI]} scale={[1, 0.8, 0.5]}>
            <sphereGeometry args={[0.085, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#5B1E1A" roughness={0.5} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, -0.012, 0.02]}>
            <boxGeometry args={[0.12, 0.022, 0.02]} />
            <meshStandardMaterial color="#FBF7EE" roughness={0.3} />
          </mesh>
        </group>
      );
    case "focused":
      return (
        <mesh position={[0, -0.18, z]} rotation={[0, 0, Math.PI / 2]}>
          <capsuleGeometry args={[0.011, 0.07, 4, 8]} />
          <Mat color={INK} rough={0.4} />
        </mesh>
      );
    case "surprised":
      return (
        <mesh position={[0, -0.18, z]}>
          <torusGeometry args={[0.03, 0.012, 10, 20]} />
          <Mat color={INK} rough={0.4} />
        </mesh>
      );
    case "calm":
      return (
        <mesh position={[0, -0.15, z]} rotation={[0, 0, Math.PI + 0.35]}>
          <torusGeometry args={[0.05, 0.011, 8, 16, Math.PI - 0.7]} />
          <Mat color={INK} rough={0.4} />
        </mesh>
      );
    default: // smile, wink
      return (
        <mesh position={[0, -0.135, z]} rotation={[0, 0, Math.PI + 0.15]}>
          <torusGeometry args={[0.07, 0.013, 8, 20, Math.PI - 0.3]} />
          <Mat color={INK} rough={0.4} />
        </mesh>
      );
  }
}

export function Head({ a }: { a: AvatarConfig }) {
  const skin = a.skin;
  const skinShade = useMemo(() => shade(a.skin, -0.06), [a.skin]);
  const blush = useMemo(() => shade(a.skin, 0.08), [a.skin]);
  const hasGlasses = a.accessories.includes("glasses");
  return (
    <group>
      <mesh castShadow scale={[1, 1.02, 0.95]}>
        <sphereGeometry args={[0.4, 48, 48]} />
        <Mat color={skin} rough={0.68} />
      </mesh>
      {/* ears */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.385, -0.02, -0.02]} scale={[0.6, 1, 0.8]}>
          <sphereGeometry args={[0.08, 16, 16]} />
          <Mat color={skinShade} rough={0.7} />
        </mesh>
      ))}
      {/* nose */}
      <mesh position={[0, -0.055, 0.385]} scale={[1, 0.9, 0.8]}>
        <sphereGeometry args={[0.05, 16, 16]} />
        <Mat color={skinShade} rough={0.65} />
      </mesh>
      {/* cheeks */}
      {[-1, 1].map((s) => (
        <mesh key={`c${s}`} position={[s * 0.22, -0.09, 0.32]} scale={[1, 0.6, 0.3]}>
          <sphereGeometry args={[0.06, 12, 12]} />
          <meshStandardMaterial color={blush} roughness={0.9} transparent opacity={0.55} />
        </mesh>
      ))}
      <Eye x={-0.14} shape={a.face.eyes} closed={false} />
      <Eye x={0.14} shape={a.face.eyes} closed={a.expression === "wink"} />
      <Brow x={-0.14} shape={a.face.brows} expression={a.expression} color={a.hair.color} />
      <Brow x={0.14} shape={a.face.brows} expression={a.expression} color={a.hair.color} />
      <Mouth expression={a.expression} />
      <FacialHair a={a} />
      {hasGlasses && <Glasses />}
    </group>
  );
}

function Glasses() {
  return (
    <group position={[0, 0.05, 0.385]}>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.14, 0, 0]}>
          <torusGeometry args={[0.075, 0.012, 10, 28]} />
          <meshStandardMaterial color={INK} roughness={0.3} metalness={0.4} />
        </mesh>
      ))}
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <capsuleGeometry args={[0.008, 0.06, 4, 8]} />
        <meshStandardMaterial color={INK} roughness={0.3} metalness={0.4} />
      </mesh>
    </group>
  );
}

function FacialHair({ a }: { a: AvatarConfig }) {
  const c = a.hair.color;
  switch (a.face.facialHair) {
    case "mustache":
      return (
        <group position={[0, -0.105, 0.38]}>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.045, 0, 0]} rotation={[0, 0, Math.PI / 2 + s * 0.35]}>
              <capsuleGeometry args={[0.02, 0.06, 4, 8]} />
              <Mat color={c} />
            </mesh>
          ))}
        </group>
      );
    case "stubble":
      return (
        <mesh rotation={[0.25, 0, 0]} scale={[1, 1.02, 0.96]}>
          <sphereGeometry args={[0.404, 40, 24, -Math.PI / 2.4, Math.PI / 1.2, Math.PI * 0.56, Math.PI * 0.3]} />
          <meshStandardMaterial color={c} roughness={1} transparent opacity={0.32} side={THREE.DoubleSide} />
        </mesh>
      );
    case "beard":
      return (
        <group>
          <mesh rotation={[0.25, 0, 0]} scale={[1, 1.03, 0.97]}>
            <sphereGeometry args={[0.41, 40, 24, -Math.PI / 2.2, Math.PI / 1.1, Math.PI * 0.55, Math.PI * 0.33]} />
            <Mat color={c} rough={0.9} />
          </mesh>
          <mesh position={[0, -0.33, 0.2]} scale={[1.2, 0.9, 0.9]}>
            <sphereGeometry args={[0.12, 20, 20]} />
            <Mat color={c} rough={0.9} />
          </mesh>
          <group position={[0, -0.105, 0.39]}>
            {[-1, 1].map((s) => (
              <mesh key={s} position={[s * 0.045, 0, 0]} rotation={[0, 0, Math.PI / 2 + s * 0.3]}>
                <capsuleGeometry args={[0.022, 0.06, 4, 8]} />
                <Mat color={c} />
              </mesh>
            ))}
          </group>
        </group>
      );
    default:
      return null;
  }
}

/* ---------------- Hair ---------------- */

/** A shell over the top of the head; `reach` is how far down it comes (radians from the crown). */
function Shell({ color, reach, r = 0.418, front = 1 }: { color: string; reach: number; r?: number; front?: number }) {
  return (
    <mesh castShadow scale={[1, 1.02, 0.97]} rotation={[-0.25 * front, 0, 0]}>
      <sphereGeometry args={[r, 48, 32, 0, Math.PI * 2, 0, reach]} />
      <Mat color={color} rough={0.75} />
    </mesh>
  );
}

export function Hair({ a }: { a: AvatarConfig }) {
  const c = a.hair.color;
  // Hats hide the top of the hair; fringes and curls would poke through them.
  const covered = a.headwear.kind !== "none" && a.headwear.kind !== "bandana";
  switch (a.hair.style) {
    case "bald":
      return null;
    case "buzz":
      return covered ? null : <Shell color={c} reach={1.25} r={0.406} />;
    case "crop":
      return (
        <group>
          <Shell color={c} reach={1.2} />
          {!covered && (
            <mesh position={[0, 0.3, 0.27]} rotation={[0.6, 0, 0]} scale={[1.6, 0.5, 0.7]}>
              <sphereGeometry args={[0.13, 20, 20]} />
              <Mat color={c} rough={0.75} />
            </mesh>
          )}
        </group>
      );
    case "sidepart":
      return (
        <group>
          <Shell color={c} reach={1.28} />
          {!covered && (
            <mesh position={[0.12, 0.3, 0.24]} rotation={[0.5, 0, -0.5]} scale={[1.8, 0.65, 0.9]}>
              <sphereGeometry args={[0.14, 24, 24]} />
              <Mat color={c} rough={0.75} />
            </mesh>
          )}
        </group>
      );
    case "curly":
      return (
        <group>
          <Shell color={c} reach={1.3} />
          {!covered &&
            CURLS.map((p, i) => (
              <mesh key={i} position={p} castShadow>
                <sphereGeometry args={[0.085, 14, 14]} />
                <Mat color={c} rough={0.85} />
              </mesh>
            ))}
        </group>
      );
    case "bun":
      return (
        <group>
          <Shell color={c} reach={1.45} />
          <mesh position={[0, 0.3, -0.32]} castShadow>
            <sphereGeometry args={[0.14, 24, 24]} />
            <Mat color={c} rough={0.75} />
          </mesh>
        </group>
      );
    case "ponytail":
      return (
        <group>
          <Shell color={c} reach={1.5} />
          <mesh position={[0, -0.05, -0.42]} rotation={[0.35, 0, 0]} castShadow>
            <capsuleGeometry args={[0.075, 0.32, 8, 16]} />
            <Mat color={c} rough={0.75} />
          </mesh>
        </group>
      );
    case "braid":
      return (
        <group>
          <Shell color={c} reach={1.5} />
          {[0, 1, 2, 3, 4].map((i) => (
            <mesh key={i} position={[0, 0.05 - i * 0.13, -0.42 - i * 0.025]} castShadow>
              <sphereGeometry args={[0.075 - i * 0.006, 16, 16]} />
              <Mat color={c} rough={0.75} />
            </mesh>
          ))}
        </group>
      );
  }
}

// Curl positions over the crown, precomputed on a golden-angle spiral.
const CURLS: [number, number, number][] = Array.from({ length: 22 }, (_, i) => {
  const t = i / 22;
  const phi = 0.15 + t * 1.05;
  const theta = i * 2.39996;
  const r = 0.4;
  return [r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi) + 0.03, r * Math.sin(phi) * Math.sin(theta) * 0.95 - 0.02];
});

/* ---------------- Headwear ---------------- */

export function Headwear({ a }: { a: AvatarConfig }) {
  const c = a.headwear.color;
  switch (a.headwear.kind) {
    case "hardhat":
      return (
        <group position={[0, 0.05, 0]} scale={0.94}>
          <mesh castShadow scale={[1, 0.95, 1.02]}>
            <sphereGeometry args={[0.45, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color={c} roughness={0.35} metalness={0.05} />
          </mesh>
          <mesh position={[0, 0.02, 0.06]} scale={[1, 1, 1.12]}>
            <cylinderGeometry args={[0.53, 0.53, 0.035, 48]} />
            <meshStandardMaterial color={c} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.4, 0]} scale={[0.35, 0.18, 1]}>
            <sphereGeometry args={[0.24, 20, 12]} />
            <meshStandardMaterial color={shade(c, -0.05)} roughness={0.35} />
          </mesh>
        </group>
      );
    case "cap":
      return (
        <group position={[0, 0.07, 0]}>
          <mesh castShadow scale={[1, 0.85, 1]}>
            <sphereGeometry args={[0.43, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <Mat color={c} rough={0.7} />
          </mesh>
          <mesh position={[0, 0.03, 0.4]} rotation={[0.18, 0, 0]} scale={[1, 1, 0.6]}>
            <cylinderGeometry args={[0.28, 0.28, 0.025, 32, 1, false, -Math.PI / 2, Math.PI]} />
            <Mat color={shade(c, -0.08)} rough={0.7} />
          </mesh>
          <mesh position={[0, 0.37, 0]}>
            <sphereGeometry args={[0.03, 12, 12]} />
            <Mat color={shade(c, -0.1)} />
          </mesh>
        </group>
      );
    case "beanie":
      return (
        <group position={[0, 0.05, 0]}>
          <mesh castShadow scale={[1, 1.05, 1]}>
            <sphereGeometry args={[0.435, 48, 24, 0, Math.PI * 2, 0, Math.PI / 1.9]} />
            <Mat color={c} rough={0.95} />
          </mesh>
          <mesh position={[0, -0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.425, 0.05, 12, 48]} />
            <Mat color={shade(c, -0.06)} rough={0.95} />
          </mesh>
        </group>
      );
    case "bandana":
      return (
        <group position={[0, 0.17, 0]}>
          <mesh rotation={[Math.PI / 2 - 0.2, 0, 0]}>
            <torusGeometry args={[0.405, 0.045, 12, 48]} />
            <Mat color={c} rough={0.8} />
          </mesh>
          <mesh position={[0.1, -0.06, -0.42]} rotation={[0, 0, 0.6]}>
            <capsuleGeometry args={[0.035, 0.12, 4, 8]} />
            <Mat color={c} rough={0.8} />
          </mesh>
        </group>
      );
    default:
      return null;
  }
}

/* ---------------- Body & clothing ---------------- */

export function Torso({ a }: { a: AvatarConfig }) {
  const { kind, primary, accent } = a.outfit;
  // What the shirt underneath looks like depends on the outfit.
  const shirt = kind === "overalls" ? accent : kind === "apron" ? primary : kind === "vest" ? primary : primary;
  const long = kind === "kurta";
  return (
    <group>
      {/* torso */}
      <mesh castShadow position={[0, 0.98, 0]} scale={[1, 1, 0.82]}>
        <capsuleGeometry args={[0.31, long ? 0.5 : 0.36, 12, 32]} />
        <Mat color={shirt} rough={0.8} />
      </mesh>
      {kind === "kurta" && (
        <mesh castShadow position={[0, 0.62, 0]} scale={[1, 1, 0.82]}>
          <cylinderGeometry args={[0.31, 0.36, 0.28, 32, 1, true]} />
          <meshStandardMaterial color={primary} roughness={0.8} side={THREE.DoubleSide} />
        </mesh>
      )}
      {kind === "kurta" && (
        <mesh position={[0, 1.2, 0.235]} scale={[1, 1.6, 1]}>
          <boxGeometry args={[0.03, 0.1, 0.02]} />
          <Mat color={accent} />
        </mesh>
      )}
      {/* collars */}
      {(kind === "polo" || kind === "coverall") && (
        <group position={[0, 1.27, 0.12]}>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.08, 0, 0.06]} rotation={[0.6, 0, s * 0.5]}>
              <boxGeometry args={[0.13, 0.03, 0.09]} />
              <Mat color={kind === "polo" ? accent : shade(primary, -0.06)} rough={0.8} />
            </mesh>
          ))}
        </group>
      )}
      {kind === "coverall" && (
        <mesh position={[0, 0.98, 0.262]}>
          <boxGeometry args={[0.018, 0.55, 0.01]} />
          <meshStandardMaterial color="#B8B9B3" metalness={0.6} roughness={0.3} />
        </mesh>
      )}
      {kind === "overalls" && <Overalls color={primary} splats={a.profession === "painter" ? accent : null} />}
      {kind === "vest" && <Vest color={accent} />}
      {kind === "apron" && <Apron color={accent} />}
      {a.accessories.includes("lanyard") && <Lanyard />}
      {a.accessories.includes("gamchha") && <Gamchha />}
      {a.accessories.includes("toolbelt") && <ToolBelt />}
    </group>
  );
}

function Overalls({ color, splats }: { color: string; splats: string | null }) {
  return (
    <group>
      <RoundedBox args={[0.44, 0.34, 0.08]} radius={0.035} position={[0, 0.9, 0.235]} castShadow>
        <Mat color={color} rough={0.8} />
      </RoundedBox>
      <RoundedBox args={[0.16, 0.08, 0.02]} radius={0.01} position={[0, 0.95, 0.28]}>
        <Mat color={shade(color, -0.07)} rough={0.8} />
      </RoundedBox>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 0.15, 1.15, 0.2]} rotation={[0.35, 0, 0]}>
            <boxGeometry args={[0.07, 0.3, 0.02]} />
            <Mat color={color} rough={0.8} />
          </mesh>
          <mesh position={[s * 0.15, 1.05, 0.275]}>
            <cylinderGeometry args={[0.022, 0.022, 0.015, 16]} />
            <meshStandardMaterial color="#C9A94A" metalness={0.7} roughness={0.3} />
          </mesh>
        </group>
      ))}
      {splats &&
        [
          [0.12, 0.82, 0.28],
          [-0.1, 0.98, 0.28],
          [0.05, 0.66, 0.3],
        ].map((p, i) => (
          <mesh key={i} position={p as [number, number, number]} scale={[1, 0.7, 0.2]}>
            <sphereGeometry args={[0.035 + i * 0.008, 12, 12]} />
            <Mat color={splats} rough={0.5} />
          </mesh>
        ))}
    </group>
  );
}

function Vest({ color }: { color: string }) {
  return (
    <group>
      <mesh castShadow position={[0, 1.0, 0]} scale={[1, 1, 0.84]}>
        <capsuleGeometry args={[0.322, 0.26, 12, 32]} />
        <meshStandardMaterial color={color} roughness={0.55} />
      </mesh>
      {/* reflective bands */}
      {[0.9, 1.06].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.84, 1]}>
          <torusGeometry args={[0.326, 0.018, 8, 48]} />
          <meshStandardMaterial color="#E9ECEF" metalness={0.5} roughness={0.2} />
        </mesh>
      ))}
      {/* open front */}
      <mesh position={[0, 1.02, 0.27]}>
        <boxGeometry args={[0.07, 0.48, 0.01]} />
        <Mat color={INK} rough={0.9} opacity={0.18} />
      </mesh>
    </group>
  );
}

function Apron({ color }: { color: string }) {
  return (
    <group>
      <RoundedBox args={[0.44, 0.62, 0.05]} radius={0.03} position={[0, 0.78, 0.25]} castShadow>
        <Mat color={color} rough={0.85} />
      </RoundedBox>
      <RoundedBox args={[0.3, 0.12, 0.02]} radius={0.01} position={[0, 0.68, 0.285]}>
        <Mat color={shade(color, -0.08)} rough={0.85} />
      </RoundedBox>
      <mesh position={[0, 1.24, 0.12]} rotation={[Math.PI / 2 - 0.5, 0, 0]}>
        <torusGeometry args={[0.15, 0.015, 8, 24, Math.PI]} />
        <Mat color={color} />
      </mesh>
    </group>
  );
}

function Lanyard() {
  return (
    <group>
      <mesh position={[0, 1.18, 0.15]} rotation={[0.5, 0, Math.PI]}>
        <torusGeometry args={[0.15, 0.01, 6, 24, Math.PI]} />
        <Mat color="#C2471F" />
      </mesh>
      <RoundedBox args={[0.1, 0.13, 0.015]} radius={0.01} position={[0, 0.98, 0.27]}>
        <Mat color="#F1EEE4" rough={0.4} />
      </RoundedBox>
    </group>
  );
}

/** The red-and-white cotton towel many workers keep around the neck. */
function Gamchha() {
  return (
    <group position={[0, 1.27, 0]}>
      <mesh rotation={[Math.PI / 2 - 0.15, 0, 0]} scale={[1, 0.9, 1]}>
        <torusGeometry args={[0.2, 0.055, 12, 36]} />
        <Mat color="#B23A2E" rough={0.9} />
      </mesh>
      <mesh position={[0.13, -0.17, 0.2]} rotation={[0.2, 0, 0.15]}>
        <boxGeometry args={[0.11, 0.26, 0.04]} />
        <Mat color="#B23A2E" rough={0.9} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[0.13, -0.08 - i * 0.08, 0.223]} rotation={[0.2, 0, 0.15]}>
          <boxGeometry args={[0.112, 0.012, 0.005]} />
          <Mat color="#F1EEE4" />
        </mesh>
      ))}
    </group>
  );
}

function ToolBelt() {
  return (
    <group position={[0, 0.64, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.85, 1]}>
        <torusGeometry args={[0.34, 0.035, 10, 48]} />
        <Mat color="#6B4428" rough={0.7} />
      </mesh>
      {[-1, 1].map((s) => (
        <RoundedBox key={s} args={[0.13, 0.15, 0.08]} radius={0.02} position={[s * 0.26, -0.06, 0.16]} rotation={[0, s * 0.6, 0]} castShadow>
          <Mat color="#7A4E2E" rough={0.7} />
        </RoundedBox>
      ))}
      <mesh position={[0, 0, 0.29]}>
        <boxGeometry args={[0.07, 0.05, 0.02]} />
        <meshStandardMaterial color="#C9A94A" metalness={0.7} roughness={0.3} />
      </mesh>
    </group>
  );
}

export function Legs({ a }: { a: AvatarConfig }) {
  const k = a.outfit.kind;
  const trouser = k === "overalls" || k === "coverall" ? a.outfit.primary : k === "kurta" ? "#E7E1D3" : "#34363B";
  return (
    <group>
      <RoundedBox args={[0.56, 0.24, 0.4]} radius={0.1} position={[0, 0.6, 0]} castShadow>
        <Mat color={trouser} rough={0.8} />
      </RoundedBox>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.15, 0, 0]}>
          <mesh castShadow position={[0, 0.34, 0]}>
            <capsuleGeometry args={[0.115, 0.3, 8, 16]} />
            <Mat color={trouser} rough={0.8} />
          </mesh>
          <RoundedBox args={[0.24, 0.15, 0.34]} radius={0.06} position={[0, 0.075, 0.04]} castShadow>
            <Mat color="#2A221B" rough={0.55} />
          </RoundedBox>
        </group>
      ))}
    </group>
  );
}
