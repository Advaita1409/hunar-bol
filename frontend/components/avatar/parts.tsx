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
  round: [0.92, 1.12, 0.55],
  almond: [1.15, 0.86, 0.55],
  sleepy: [1.15, 0.62, 0.55],
};

/** Big glossy clay eyes with two catch-lights, the main source of warmth in the face. */
function Eye({ x, shape, closed }: { x: number; shape: EyeShape; closed: boolean }) {
  if (closed) {
    return (
      <mesh position={[x, 0.045, 0.372]} rotation={[0, 0, Math.PI]}>
        <torusGeometry args={[0.05, 0.014, 10, 20, Math.PI]} />
        <Mat color={INK} rough={0.4} />
      </mesh>
    );
  }
  return (
    <group position={[x, 0.04, 0.352]}>
      <mesh scale={EYE_SCALE[shape]}>
        <sphereGeometry args={[0.064, 28, 28]} />
        <meshPhysicalMaterial color="#17120F" roughness={0.08} clearcoat={1} clearcoatRoughness={0.05} />
      </mesh>
      <mesh position={[0.02, 0.026, 0.032]}>
        <sphereGeometry args={[0.016, 12, 12]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
      <mesh position={[-0.018, -0.02, 0.033]}>
        <sphereGeometry args={[0.007, 8, 8]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
    </group>
  );
}

const BROW_TILT: Record<Expression, number> = { smile: 0.06, grin: 0.12, calm: 0, focused: -0.3, surprised: 0.22, wink: 0.1 };
const BROW_LIFT: Record<Expression, number> = { smile: 0, grin: 0.012, calm: -0.008, focused: -0.02, surprised: 0.04, wink: 0.012 };

function Brow({ x, shape, expression, color }: { x: number; shape: BrowShape; expression: Expression; color: string }) {
  const side = Math.sign(x);
  const thick = shape === "thick" ? 0.03 : shape === "arched" ? 0.02 : 0.024;
  const arch = shape === "arched" ? 0.14 : 0.04;
  // Capsules stand upright by default, so turn them flat and then tilt by the expression.
  return (
    <mesh position={[x, 0.168 + BROW_LIFT[expression], 0.352]} rotation={[0.15, 0, Math.PI / 2 - side * (BROW_TILT[expression] + arch)]}>
      <capsuleGeometry args={[thick, 0.085, 6, 12]} />
      <Mat color={shade(color, -0.05)} rough={0.8} />
    </mesh>
  );
}

function Mouth({ expression, skin }: { expression: Expression; skin: string }) {
  const z = 0.36;
  const lip = shade(skin, -0.12);
  switch (expression) {
    case "grin":
    case "wink":
      // Open, toothy laugh: a D-shaped mouth with upper teeth and a tongue.
      return (
        <group position={[0, -0.155, z]} rotation={[-0.12, 0, 0]}>
          <mesh scale={[1.3, 0.95, 0.42]}>
            <sphereGeometry args={[0.075, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
            <meshStandardMaterial color="#5A1C18" roughness={0.6} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, -0.012, 0.012]} scale={[1.18, 0.38, 0.4]}>
            <sphereGeometry args={[0.07, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
            <meshStandardMaterial color="#F7F3EA" roughness={0.35} />
          </mesh>
          <mesh position={[0, -0.05, 0.004]} scale={[1.1, 0.45, 0.5]}>
            <sphereGeometry args={[0.05, 20, 12]} />
            <meshStandardMaterial color="#D9665E" roughness={0.6} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI]} position={[0, 0.002, 0.008]}>
            <torusGeometry args={[0.096, 0.011, 8, 28, Math.PI]} />
            <Mat color={lip} rough={0.7} />
          </mesh>
        </group>
      );
    case "focused":
      return (
        <mesh position={[0, -0.18, z + 0.01]} rotation={[0, 0, Math.PI / 2]}>
          <capsuleGeometry args={[0.014, 0.08, 4, 8]} />
          <Mat color={lip} rough={0.6} />
        </mesh>
      );
    case "surprised":
      return (
        <mesh position={[0, -0.18, z]} scale={[1, 1.2, 0.5]}>
          <sphereGeometry args={[0.04, 20, 20]} />
          <meshStandardMaterial color="#5A1C18" roughness={0.6} />
        </mesh>
      );
    case "calm":
      return (
        <mesh position={[0, -0.15, z + 0.01]} rotation={[0, 0, Math.PI + 0.35]}>
          <torusGeometry args={[0.055, 0.014, 8, 20, Math.PI - 0.7]} />
          <Mat color={lip} rough={0.6} />
        </mesh>
      );
    default: // smile
      return (
        <mesh position={[0, -0.13, z + 0.01]} rotation={[0, 0, Math.PI + 0.15]}>
          <torusGeometry args={[0.08, 0.016, 10, 24, Math.PI - 0.3]} />
          <Mat color={lip} rough={0.6} />
        </mesh>
      );
  }
}

export function Head({ a }: { a: AvatarConfig }) {
  const skin = a.skin;
  const skinShade = useMemo(() => shade(a.skin, -0.05), [a.skin]);
  const nose = useMemo(() => {
    const c = new THREE.Color(a.skin).lerp(new THREE.Color("#C8604B"), 0.12);
    return `#${c.getHexString()}`;
  }, [a.skin]);
  const blush = useMemo(() => {
    const c = new THREE.Color(a.skin).lerp(new THREE.Color("#E46A5B"), 0.35);
    return `#${c.getHexString()}`;
  }, [a.skin]);
  const hasGlasses = a.accessories.includes("glasses");
  return (
    <group>
      {/* skull and a fuller lower face, for the soft clay-figure jaw */}
      <mesh castShadow scale={[1.02, 1, 0.95]}>
        <sphereGeometry args={[0.4, 56, 56]} />
        <Mat color={skin} rough={0.58} />
      </mesh>
      <mesh position={[0, -0.12, 0.04]} scale={[1.05, 0.86, 0.92]}>
        <sphereGeometry args={[0.33, 40, 40]} />
        <Mat color={skin} rough={0.58} />
      </mesh>
      {/* ears with an inner fold */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.4, -0.02, -0.01]}>
          <mesh scale={[0.55, 1, 0.75]}>
            <sphereGeometry args={[0.1, 20, 20]} />
            <Mat color={skin} rough={0.6} />
          </mesh>
          <mesh position={[s * 0.02, 0, 0.02]} rotation={[0, s * 1.2, 0]} scale={[0.6, 1, 1]}>
            <torusGeometry args={[0.045, 0.012, 8, 16]} />
            <Mat color={skinShade} rough={0.7} />
          </mesh>
        </group>
      ))}
      {/* round button nose */}
      <mesh position={[0, -0.055, 0.398]} scale={[1.05, 0.88, 0.8]}>
        <sphereGeometry args={[0.068, 24, 24]} />
        <Mat color={nose} rough={0.55} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={`c${s}`} position={[s * 0.24, -0.1, 0.3]} scale={[1, 0.65, 0.35]}>
          <sphereGeometry args={[0.065, 14, 14]} />
          <meshStandardMaterial color={blush} roughness={0.9} transparent opacity={0.6} />
        </mesh>
      ))}
      <Eye x={-0.15} shape={a.face.eyes} closed={false} />
      <Eye x={0.15} shape={a.face.eyes} closed={a.expression === "wink"} />
      <Brow x={-0.15} shape={a.face.brows} expression={a.expression} color={a.hair.color} />
      <Brow x={0.15} shape={a.face.brows} expression={a.expression} color={a.hair.color} />
      <Mouth expression={a.expression} skin={a.skin} />
      <FacialHair a={a} />
      {hasGlasses && <Glasses />}
    </group>
  );
}

/** Thin round frames, like the reference portraits. */
function Glasses() {
  return (
    <group position={[0, 0.045, 0.4]}>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.15, 0, 0]}>
          <torusGeometry args={[0.092, 0.011, 12, 40]} />
          <meshStandardMaterial color="#2A1F18" roughness={0.3} metalness={0.3} />
        </mesh>
      ))}
      <mesh position={[0, 0.01, 0]} rotation={[0, 0, Math.PI / 2]}>
        <torusGeometry args={[0.03, 0.009, 8, 12, Math.PI]} />
        <meshStandardMaterial color="#2A1F18" roughness={0.3} metalness={0.3} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={`t${s}`} position={[s * 0.25, 0.01, -0.16]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.008, 0.008, 0.3, 6]} />
          <meshStandardMaterial color="#2A1F18" roughness={0.3} metalness={0.3} />
        </mesh>
      ))}
    </group>
  );
}

function FacialHair({ a }: { a: AvatarConfig }) {
  const c = a.hair.color;
  const mustache = (
    <group position={[0, -0.1, 0.392]}>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.05, -0.008, 0]} rotation={[0, 0, Math.PI / 2 + s * 0.28]} scale={[1, 1, 0.7]}>
          <capsuleGeometry args={[0.026, 0.07, 6, 10]} />
          <Mat color={c} rough={0.85} />
        </mesh>
      ))}
    </group>
  );
  switch (a.face.facialHair) {
    case "mustache":
      return mustache;
    case "stubble":
      return (
        <mesh position={[0, -0.12, 0.04]} scale={[1.06, 0.87, 0.93]}>
          <sphereGeometry args={[0.334, 40, 24, -Math.PI / 2.3, Math.PI / 1.15, Math.PI * 0.5, Math.PI * 0.34]} />
          <meshStandardMaterial color={c} roughness={1} transparent opacity={0.28} side={THREE.DoubleSide} />
        </mesh>
      );
    case "beard":
      return (
        <group>
          <mesh position={[0, -0.13, 0.045]} scale={[1.08, 0.92, 0.96]}>
            <sphereGeometry args={[0.336, 40, 24, -Math.PI / 2.2, Math.PI / 1.1, Math.PI * 0.52, Math.PI * 0.36]} />
            <Mat color={c} rough={0.9} />
          </mesh>
          {mustache}
        </group>
      );
    default:
      return null;
  }
}

/* ---------------- Hair ---------------- */

/** A shell over the top of the head; `reach` is how far down it comes (radians from the crown). */
function Shell({ color, reach, r = 0.425, tilt = 0.28 }: { color: string; reach: number; r?: number; tilt?: number }) {
  return (
    <mesh castShadow scale={[1.03, 1.02, 0.98]} rotation={[-tilt, 0, 0]}>
      <sphereGeometry args={[r, 56, 32, 0, Math.PI * 2, 0, reach]} />
      <Mat color={color} rough={0.7} />
    </mesh>
  );
}

/** Soft side volume above the ears, which makes clay hair read as hair rather than a cap. */
function Sides({ color, low = 0 }: { color: string; low?: number }) {
  return (
    <>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.34, 0.12 - low, -0.06]} scale={[0.5, 0.95, 1.05]} castShadow>
          <sphereGeometry args={[0.2, 24, 24]} />
          <Mat color={color} rough={0.7} />
        </mesh>
      ))}
    </>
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
      return covered ? null : <Shell color={c} reach={1.2} r={0.408} />;
    case "crop":
      return (
        <group>
          <Shell color={c} reach={1.22} />
          <Sides color={c} />
          {!covered && (
            // the swept-up front, like a soft pompadour
            <mesh position={[0.02, 0.3, 0.2]} rotation={[0.75, 0, -0.15]} scale={[1.9, 0.75, 1]} castShadow>
              <sphereGeometry args={[0.15, 28, 28]} />
              <Mat color={c} rough={0.7} />
            </mesh>
          )}
        </group>
      );
    case "sidepart":
      return (
        <group>
          <Shell color={c} reach={1.3} />
          <Sides color={c} />
          {!covered && (
            <>
              <mesh position={[0.1, 0.27, 0.24]} rotation={[0.6, 0.1, -0.55]} scale={[2.1, 0.7, 0.95]} castShadow>
                <sphereGeometry args={[0.15, 28, 28]} />
                <Mat color={c} rough={0.7} />
              </mesh>
              <mesh position={[-0.2, 0.31, 0.12]} rotation={[0.4, 0, 0.3]} scale={[1, 0.6, 1]}>
                <sphereGeometry args={[0.13, 20, 20]} />
                <Mat color={c} rough={0.7} />
              </mesh>
            </>
          )}
        </group>
      );
    case "long":
      return (
        <group>
          <Shell color={c} reach={1.55} tilt={0.12} />
          {/* hair falling behind and over the shoulders */}
          <mesh position={[0, -0.25, -0.17]} scale={[1.05, 1.5, 0.6]} castShadow>
            <sphereGeometry args={[0.38, 32, 32]} />
            <Mat color={c} rough={0.7} />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.36, -0.22, 0.04]} rotation={[0, 0, s * 0.12]} scale={[0.42, 1.45, 0.55]} castShadow>
              <sphereGeometry args={[0.2, 24, 24]} />
              <Mat color={c} rough={0.7} />
            </mesh>
          ))}
          {!covered && (
            <mesh position={[0.12, 0.29, 0.22]} rotation={[0.7, 0, -0.6]} scale={[2, 0.6, 0.9]}>
              <sphereGeometry args={[0.15, 24, 24]} />
              <Mat color={c} rough={0.7} />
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
                <sphereGeometry args={[0.09, 16, 16]} />
                <Mat color={c} rough={0.8} />
              </mesh>
            ))}
        </group>
      );
    case "bun":
      return (
        <group>
          <Shell color={c} reach={1.45} />
          <Sides color={c} low={0.04} />
          <mesh position={[0, 0.32, -0.3]} castShadow>
            <sphereGeometry args={[0.15, 28, 28]} />
            <Mat color={c} rough={0.7} />
          </mesh>
        </group>
      );
    case "ponytail":
      return (
        <group>
          <Shell color={c} reach={1.5} />
          <Sides color={c} low={0.04} />
          <mesh position={[0, -0.08, -0.43]} rotation={[0.35, 0, 0]} castShadow>
            <capsuleGeometry args={[0.085, 0.34, 10, 18]} />
            <Mat color={c} rough={0.7} />
          </mesh>
        </group>
      );
    case "braid":
      return (
        <group>
          <Shell color={c} reach={1.5} />
          <Sides color={c} low={0.04} />
          {[0, 1, 2, 3, 4].map((i) => (
            <mesh key={i} position={[0, 0.04 - i * 0.13, -0.43 - i * 0.025]} castShadow>
              <sphereGeometry args={[0.08 - i * 0.006, 18, 18]} />
              <Mat color={c} rough={0.7} />
            </mesh>
          ))}
        </group>
      );
  }
}

// Curl positions over the crown, precomputed on a golden-angle spiral.
const CURLS: [number, number, number][] = Array.from({ length: 26 }, (_, i) => {
  const t = i / 26;
  const phi = 0.15 + t * 1.1;
  const theta = i * 2.39996;
  const r = 0.41;
  return [r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi) + 0.04, r * Math.sin(phi) * Math.sin(theta) * 0.95 - 0.02];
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
      {(kind === "vest" || kind === "overalls" || kind === "apron") && (
        <group position={[0, 1.3, 0.1]}>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.075, 0, 0.07]} rotation={[0.55, 0, s * 0.55]}>
              <boxGeometry args={[0.12, 0.028, 0.1]} />
              <Mat color={shade(shirt, 0.04)} rough={0.8} />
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

/** Safety vest: two wide straps front and back with a reflective stripe, over the shirt. */
function Vest({ color }: { color: string }) {
  return (
    <group>
      {[-1, 1].map((s) => (
        <group key={s}>
          <RoundedBox args={[0.17, 0.62, 0.05]} radius={0.02} position={[s * 0.15, 0.96, 0.24]} rotation={[0.08, 0, 0]} castShadow>
            <Mat color={color} rough={0.6} />
          </RoundedBox>
          <mesh position={[s * 0.15, 0.96, 0.27]} rotation={[0.08, 0, 0]}>
            <boxGeometry args={[0.06, 0.6, 0.01]} />
            <meshStandardMaterial color="#F4D35E" roughness={0.3} metalness={0.2} />
          </mesh>
          <RoundedBox args={[0.17, 0.62, 0.05]} radius={0.02} position={[s * 0.15, 0.96, -0.24]} castShadow>
            <Mat color={color} rough={0.6} />
          </RoundedBox>
          <mesh position={[s * 0.16, 1.32, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1.6, 1]}>
            <torusGeometry args={[0.15, 0.04, 8, 20, Math.PI]} />
            <Mat color={color} rough={0.6} />
          </mesh>
        </group>
      ))}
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
