"use client";

// Profession tools, held in the right hand. Each is modelled pointing up the hand's local +y axis
// with the grip at the origin, so any pose can hold any tool.

import { RoundedBox } from "@react-three/drei";
import type { Equipment } from "@/lib/avatar/types";

const STEEL = { color: "#9EA3A8", metalness: 0.75, roughness: 0.3 };
const DARK_STEEL = { color: "#5D6166", metalness: 0.7, roughness: 0.35 };
const WOOD = { color: "#A8743F", roughness: 0.7 };

export function Gear({ kind, accent }: { kind: Equipment; accent: string }) {
  switch (kind) {
    case "pipewrench":
      return (
        <group>
          <RoundedBox args={[0.07, 0.42, 0.05]} radius={0.02} position={[0, 0.12, 0]} castShadow>
            <meshStandardMaterial color="#B5302A" roughness={0.45} />
          </RoundedBox>
          <mesh position={[0, 0.38, 0]} castShadow>
            <boxGeometry args={[0.1, 0.12, 0.07]} />
            <meshStandardMaterial {...STEEL} />
          </mesh>
          <mesh position={[0.06, 0.45, 0]}>
            <boxGeometry args={[0.12, 0.04, 0.06]} />
            <meshStandardMaterial {...DARK_STEEL} />
          </mesh>
        </group>
      );
    case "spanner":
      return (
        <group>
          <RoundedBox args={[0.06, 0.4, 0.025]} radius={0.01} position={[0, 0.12, 0]} castShadow>
            <meshStandardMaterial {...STEEL} />
          </RoundedBox>
          <mesh position={[0, 0.35, 0]}>
            <torusGeometry args={[0.055, 0.022, 10, 20, Math.PI * 1.55]} />
            <meshStandardMaterial {...STEEL} />
          </mesh>
          <mesh position={[0, -0.1, 0]}>
            <torusGeometry args={[0.045, 0.02, 10, 20]} />
            <meshStandardMaterial {...STEEL} />
          </mesh>
        </group>
      );
    case "screwdriver":
    case "tester":
      return (
        <group>
          <mesh castShadow>
            <capsuleGeometry args={[0.04, 0.16, 8, 16]} />
            {kind === "tester" ? (
              <meshPhysicalMaterial color="#F2C94C" roughness={0.15} transmission={0.4} thickness={0.1} />
            ) : (
              <meshStandardMaterial color={accent} roughness={0.4} />
            )}
          </mesh>
          <mesh position={[0, 0.25, 0]}>
            <cylinderGeometry args={[0.012, 0.012, 0.26, 12]} />
            <meshStandardMaterial {...STEEL} />
          </mesh>
          {kind === "tester" && (
            <mesh position={[0, 0.02, 0.03]}>
              <sphereGeometry args={[0.014, 8, 8]} />
              <meshBasicMaterial color="#FF6B3D" />
            </mesh>
          )}
        </group>
      );
    case "hammer":
      return (
        <group>
          <mesh position={[0, 0.12, 0]} castShadow>
            <cylinderGeometry args={[0.025, 0.03, 0.46, 12]} />
            <meshStandardMaterial {...WOOD} />
          </mesh>
          <RoundedBox args={[0.24, 0.08, 0.08]} radius={0.015} position={[0.03, 0.37, 0]} castShadow>
            <meshStandardMaterial {...DARK_STEEL} />
          </RoundedBox>
        </group>
      );
    case "saw":
      return (
        <group>
          <RoundedBox args={[0.1, 0.13, 0.04]} radius={0.03} position={[0, 0, 0]} castShadow>
            <meshStandardMaterial {...WOOD} />
          </RoundedBox>
          <mesh position={[0.02, 0.3, 0]} rotation={[0, 0, -0.06]}>
            <boxGeometry args={[0.13, 0.46, 0.008]} />
            <meshStandardMaterial {...STEEL} />
          </mesh>
        </group>
      );
    case "roller":
      return (
        <group>
          <mesh castShadow>
            <capsuleGeometry args={[0.035, 0.14, 8, 12]} />
            <meshStandardMaterial color="#2A2C30" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.2, 0]}>
            <cylinderGeometry args={[0.01, 0.01, 0.22, 8]} />
            <meshStandardMaterial {...STEEL} />
          </mesh>
          <mesh position={[0.08, 0.31, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.01, 0.01, 0.16, 8]} />
            <meshStandardMaterial {...STEEL} />
          </mesh>
          <mesh position={[0.17, 0.31, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.06, 0.06, 0.24, 24]} />
            <meshStandardMaterial color={accent} roughness={0.95} />
          </mesh>
        </group>
      );
    case "brush":
      return (
        <group>
          <mesh position={[0, 0.05, 0]} castShadow>
            <cylinderGeometry args={[0.022, 0.028, 0.26, 12]} />
            <meshStandardMaterial {...WOOD} />
          </mesh>
          <mesh position={[0, 0.22, 0]}>
            <boxGeometry args={[0.1, 0.06, 0.03]} />
            <meshStandardMaterial {...STEEL} />
          </mesh>
          <RoundedBox args={[0.1, 0.1, 0.035]} radius={0.01} position={[0, 0.3, 0]}>
            <meshStandardMaterial color={accent} roughness={0.9} />
          </RoundedBox>
        </group>
      );
    case "multimeter":
      return (
        <group position={[0, 0.1, 0.03]}>
          <RoundedBox args={[0.17, 0.26, 0.05]} radius={0.025} castShadow>
            <meshStandardMaterial color="#E0A11B" roughness={0.45} />
          </RoundedBox>
          <mesh position={[0, 0.05, 0.027]}>
            <planeGeometry args={[0.12, 0.07]} />
            <meshStandardMaterial color="#C9D6A3" emissive="#55633a" emissiveIntensity={0.25} roughness={0.3} />
          </mesh>
          <mesh position={[0, -0.06, 0.03]}>
            <cylinderGeometry args={[0.035, 0.035, 0.015, 20]} />
            <meshStandardMaterial color="#2A2C30" roughness={0.4} />
          </mesh>
        </group>
      );
    case "trowel":
      return (
        <group>
          <mesh castShadow>
            <capsuleGeometry args={[0.035, 0.1, 8, 12]} />
            <meshStandardMaterial {...WOOD} />
          </mesh>
          <mesh position={[0, 0.12, 0]}>
            <cylinderGeometry args={[0.01, 0.01, 0.08, 8]} />
            <meshStandardMaterial {...STEEL} />
          </mesh>
          <mesh position={[0, 0.27, 0]} rotation={[Math.PI / 2, 0, Math.PI / 4]} scale={[1, 1, 0.08]}>
            <coneGeometry args={[0.12, 0.26, 4]} />
            <meshStandardMaterial {...STEEL} />
          </mesh>
        </group>
      );
    case "shovel":
      return (
        <group position={[0, -0.25, 0]}>
          <mesh position={[0, 0.25, 0]} castShadow>
            <cylinderGeometry args={[0.025, 0.025, 1.1, 12]} />
            <meshStandardMaterial {...WOOD} />
          </mesh>
          <mesh position={[0, -0.38, 0.02]} rotation={[0.15, 0, 0]} castShadow>
            <boxGeometry args={[0.24, 0.3, 0.02]} />
            <meshStandardMaterial {...DARK_STEEL} />
          </mesh>
        </group>
      );
    default:
      return null;
  }
}
