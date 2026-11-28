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

const TARGET = new THREE.Vector3(0, 1.08, 0);
const DIST = 6.4;
const ANGLES: Record<Angle, number> = { front: 0, three: Math.PI / 4.2, side: Math.PI / 2, back: Math.PI };

function CameraRig({ angle, controls }: { angle: Angle; controls: MutableRefObject<OrbitControlsImpl | null> }) {
  const { camera } = useThree();
  const goal = useRef(new THREE.Vector3());
  const moving = useRef(true);
  useEffect(() => {
    const a = ANGLES[angle];
    goal.current.set(Math.sin(a) * DIST, 1.55, Math.cos(a) * DIST);
    moving.current = true;
  }, [angle]);
  useFrame(() => {
    if (!moving.current) return;
    camera.position.lerp(goal.current, 0.14);
    camera.lookAt(TARGET);
    controls.current?.target.copy(TARGET);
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
}: {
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
      camera={{ fov: 26, position: [0, 1.55, DIST], near: 0.1, far: 50 }}
      gl={{ antialias: true, alpha: true, preserveDrawingBuffer: Boolean(capture) }}
      frameloop={motion ? "always" : "demand"}
      onCreated={({ gl, scene, camera }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        camera.lookAt(TARGET);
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
      <hemisphereLight args={["#FFF6E5", "#2B2E24", 0.75]} />
      <directionalLight
        position={[3.5, 6, 4.5]}
        intensity={2.3}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-2}
        shadow-camera-right={2}
        shadow-camera-top={3}
        shadow-camera-bottom={-1}
      />
      <directionalLight position={[-4, 2.5, 2]} intensity={0.55} color="#DDE8FF" />
      {/* rim light in the signal colour so the figure separates from the dark grid */}
      <directionalLight position={[0, 3, -5]} intensity={1.4} color="#E6FF7A" />
      <AvatarModel a={avatar} motion={motion} />
      <ContactShadows position={[0, 0, 0]} opacity={0.5} scale={4} blur={2.4} far={2} color="#000000" />
      <CameraRig angle={angle} controls={controls} />
      {interactive && (
        <OrbitControls
          ref={controls}
          target={TARGET}
          enablePan={false}
          minDistance={4}
          maxDistance={9}
          minPolarAngle={Math.PI / 4}
          maxPolarAngle={Math.PI / 1.85}
        />
      )}
    </Canvas>
  );
}
