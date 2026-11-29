"use client";

// Assembles the worker: legs, torso and clothing, arms posed by a small rig, head with face,
// hair and headwear, plus the profession tool. Idle motion is a slow breath and a tiny sway,
// and is switched off when the person prefers reduced motion.

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import type * as THREE from "three";
import type { AvatarConfig, Pose } from "@/lib/avatar/types";
import { Gear } from "@/components/avatar/gear";
import { Hair, Head, Headwear, Legs, Mat, Torso, shade } from "@/components/avatar/parts";

type ArmRig = { shoulder: [number, number, number]; elbow: [number, number, number] };

// Rotations in radians. "R" is the character's right arm (viewer's left, at -x); it holds the tool.
const POSES: Record<Pose, { R: ArmRig; L: ArmRig; showTool: boolean }> = {
  idle: { R: { shoulder: [0, 0, -0.14], elbow: [-0.15, 0, 0] }, L: { shoulder: [0, 0, 0.14], elbow: [-0.15, 0, 0] }, showTool: true },
  hold: { R: { shoulder: [-0.55, 0, -0.18], elbow: [-1.0, 0, 0] }, L: { shoulder: [0, 0, 0.14], elbow: [-0.2, 0, 0] }, showTool: true },
  wave: { R: { shoulder: [0, 0, -0.14], elbow: [-0.15, 0, 0] }, L: { shoulder: [0, 0, 2.55], elbow: [0, 0, 0.55] }, showTool: true },
  thumbs: { R: { shoulder: [0, 0, -0.14], elbow: [-0.15, 0, 0] }, L: { shoulder: [-0.7, 0, 0.25], elbow: [-1.25, 0, 0] }, showTool: true },
  crossed: { R: { shoulder: [-0.5, 0, 0.32], elbow: [-1.7, 0, 0] }, L: { shoulder: [-0.5, 0, -0.32], elbow: [-1.7, 0, 0] }, showTool: false },
  hips: { R: { shoulder: [0, 0, -0.62], elbow: [0, 0, 1.45] }, L: { shoulder: [0, 0, 0.62], elbow: [0, 0, -1.45] }, showTool: false },
};

function Arm({
  side,
  rig,
  sleeve,
  hand,
  children,
  waving,
}: {
  side: 1 | -1;
  rig: ArmRig;
  sleeve: string;
  hand: string;
  children?: React.ReactNode;
  waving?: boolean;
}) {
  const elbow = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!waving || !elbow.current) return;
    elbow.current.rotation.z = rig.elbow[2] + Math.sin(clock.elapsedTime * 6) * 0.35;
  });
  return (
    <group position={[side * 0.37, 1.18, 0]} rotation={rig.shoulder}>
      <mesh castShadow position={[0, -0.14, 0]}>
        <capsuleGeometry args={[0.092, 0.16, 8, 16]} />
        <Mat color={sleeve} rough={0.8} />
      </mesh>
      <group ref={elbow} position={[0, -0.3, 0]} rotation={rig.elbow}>
        <mesh castShadow position={[0, -0.12, 0]}>
          <capsuleGeometry args={[0.078, 0.14, 8, 16]} />
          <Mat color={hand === sleeve ? sleeve : shade(sleeve, 0)} rough={0.8} />
        </mesh>
        <group position={[0, -0.3, 0]}>
          <mesh castShadow scale={[1, 1.05, 0.9]}>
            <sphereGeometry args={[0.1, 20, 20]} />
            <Mat color={hand} rough={0.65} />
          </mesh>
          {children}
        </group>
      </group>
    </group>
  );
}

export function AvatarModel({ a, motion = true }: { a: AvatarConfig; motion?: boolean }) {
  const body = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const pose = POSES[a.pose] ?? POSES.idle;
  const gloves = a.accessories.includes("gloves");
  const hand = gloves ? (a.profession === "electrician" ? "#E0A11B" : "#8A8F94") : a.skin;
  const sleeve = a.outfit.kind === "overalls" ? a.outfit.accent : a.outfit.kind === "vest" ? a.outfit.primary : a.outfit.primary;
  const tool = pose.showTool && a.equipment !== "none";
  const toolRot = useMemo<[number, number, number]>(() => (a.pose === "hold" ? [-1.1, 0, 0] : [-0.2, 0, 0]), [a.pose]);

  useFrame(({ clock }) => {
    if (!motion) return;
    const t = clock.elapsedTime;
    if (body.current) body.current.position.y = Math.sin(t * 1.6) * 0.008;
    if (head.current) {
      head.current.rotation.z = Math.sin(t * 0.9) * 0.025;
      head.current.rotation.y = Math.sin(t * 0.6) * 0.06;
    }
  });

  return (
    <group ref={body}>
      <Legs a={a} />
      <Torso a={a} />
      <Arm side={-1} rig={pose.R} sleeve={sleeve} hand={hand}>
        {tool && (
          <group position={[0, -0.02, 0.05]} rotation={toolRot}>
            <Gear kind={a.equipment} accent={a.outfit.accent} />
          </group>
        )}
        {a.accessories.includes("watch") && (
          <mesh position={[0, 0.12, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.08, 0.022, 8, 20]} />
            <meshStandardMaterial color="#2A2C30" roughness={0.4} metalness={0.3} />
          </mesh>
        )}
      </Arm>
      <Arm side={1} rig={pose.L} sleeve={sleeve} hand={hand} waving={motion && a.pose === "wave"} />
      {/* neck */}
      <mesh position={[0, 1.33, 0]}>
        <cylinderGeometry args={[0.1, 0.11, 0.14, 20]} />
        <Mat color={shade(a.skin, -0.04)} rough={0.7} />
      </mesh>
      <group ref={head} position={[0, 1.72, 0]}>
        <Head a={a} />
        <Hair a={a} />
        <Headwear a={a} />
        {a.accessories.includes("pencil") && (
          <mesh position={[0.36, 0.08, 0.02]} rotation={[0, 0.2, 1.2]}>
            <cylinderGeometry args={[0.014, 0.014, 0.22, 6]} />
            <meshStandardMaterial color="#E0A11B" roughness={0.5} />
          </mesh>
        )}
        {a.accessories.includes("earmuffs") && (
          <group>
            <mesh rotation={[0, Math.PI / 2, 0]} position={[0, 0.06, 0]}>
              <torusGeometry args={[0.44, 0.025, 8, 32, Math.PI]} />
              <meshStandardMaterial color="#2A2C30" roughness={0.4} />
            </mesh>
            {[-1, 1].map((s) => (
              <mesh key={s} position={[s * 0.43, -0.02, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.1, 0.1, 0.08, 24]} />
                <meshStandardMaterial color="#C2471F" roughness={0.45} />
              </mesh>
            ))}
          </group>
        )}
      </group>
    </group>
  );
}
