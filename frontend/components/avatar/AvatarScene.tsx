"use client";

// The WebGL scene: lights, soft contact shadow, camera presets for each viewing angle, and drag to
// orbit. Loaded only in the browser (see AvatarStage) so pages render instantly without it.

import { ContactShadows, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { AvatarModel } from "@/components/avatar/AvatarModel";
import type { Angle, AvatarConfig } from "@/lib/avatar/types";

// Two framings: a head-and-shoulders portrait (the character's "photo") and the full figure.
export type Framing = "portrait" | "full";
const FRAMES: Record<Framing, { target: THREE.Vector3; dist: number; height: number }> = {
  portrait: { target: new THREE.Vector3(0, 1.58, 0), dist: 3.7, height: 1.66 },
  full: { target: new THREE.Vector3(0, 1.08, 0), dist: 6.4, height: 1.55 },
};
const ANGLES: Record<Angle, number> = { front: 0, three: Math.PI / 4.2, side: Math.PI / 2, back: Math.PI };

function CameraRig({ angle, framing, controls }: { angle: Angle; framing: Framing; controls: MutableRefObject<OrbitControlsImpl | null> }) {
  const { camera } = useThree();
  const goal = useRef(new THREE.Vector3());
  const look = useRef(FRAMES[framing].target.clone());
  const moving = useRef(true);
  useEffect(() => {
    const a = ANGLES[angle];
    const f = FRAMES[framing];
    goal.current.set(Math.sin(a) * f.dist, f.height, Math.cos(a) * f.dist);
    moving.current = true;
  }, [angle, framing]);
  useFrame(() => {
    if (!moving.current) return;
    camera.position.lerp(goal.current, 0.14);
    look.current.lerp(FRAMES[framing].target, 0.14);
    camera.lookAt(look.current);
    controls.current?.target.copy(look.current);
    if (camera.position.distanceTo(goal.current) < 0.01) moving.current = false;
  });
  return null;
}

export default function AvatarScene({
  avatar,
  angle = "front",
  interactive = false,
  motion = true,
  onReady,
  capture,
  framing = "portrait",
}: {
  framing?: Framing;
  avatar: AvatarConfig;
  angle?: Angle;
  interactive?: boolean;
  motion?: boolean;
  onReady?: () => void;
  /** Gives the parent a function that returns a small PNG of the current view. */
  capture?: MutableRefObject<(() => string | null) | null>;
}) {
  const controls = useRef<OrbitControlsImpl | null>(null);
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ fov: 26, position: [0, FRAMES[framing].height, FRAMES[framing].dist], near: 0.1, far: 50 }}
      gl={{ antialias: true, alpha: true, preserveDrawingBuffer: Boolean(capture) }}
      frameloop={motion ? "always" : "demand"}
      onCreated={({ gl, scene, camera }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.12;
        camera.lookAt(FRAMES[framing].target);
        if (capture)
          capture.current = () => {
            gl.render(scene, camera);
            const src = gl.domElement;
            // Downscale to a small square for the avatar list.
            const out = document.createElement("canvas");
            const size = 224;
            out.width = size;
            out.height = size;
            const ctx = out.getContext("2d");
            if (!ctx) return null;
            const s = Math.min(src.width, src.height);
            ctx.drawImage(src, (src.width - s) / 2, (src.height - s) / 2 - s * 0.04, s, s, 0, 0, size, size);
            return out.toDataURL("image/png");
          };
        onReady?.();
      }}
    >
      {/* Soft photo-studio light for a matte clay look: big warm key, cool fill, gentle rim */}
      <hemisphereLight args={["#FFF8EE", "#B9AFA4", 1.05]} />
      <directionalLight
        position={[2.5, 4.5, 5]}
        intensity={1.9}
        color="#FFF1E0"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-2}
        shadow-camera-right={2}
        shadow-camera-top={3}
        shadow-camera-bottom={-1}
      />
      <directionalLight position={[-4, 2.5, 3]} intensity={0.7} color="#E8EEFF" />
      <directionalLight position={[0, 3.5, -4]} intensity={0.9} color="#FFFFFF" />
      <AvatarModel a={avatar} motion={motion} />
      {framing === "full" && <ContactShadows position={[0, 0, 0]} opacity={0.35} scale={4} blur={2.6} far={2} color="#3B2F25" />}
      <CameraRig angle={angle} framing={framing} controls={controls} />
      {interactive && (
        <OrbitControls
          ref={controls}
          target={FRAMES[framing].target}
          enablePan={false}
          minDistance={framing === "portrait" ? 2.6 : 4}
          maxDistance={framing === "portrait" ? 5 : 9}
          minPolarAngle={Math.PI / 4}
          maxPolarAngle={Math.PI / 1.85}
        />
      )}
    </Canvas>
  );
}
