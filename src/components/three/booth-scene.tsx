"use client";

import { Float, RoundedBox } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { samplePhoto } from "@/lib/render/sample-photos";

type Variant = "splash" | "hero";

/* ---------- textures drawn on 2D canvases (no image downloads) ---------- */
function polaroidTexture(i: number) {
  const c = document.createElement("canvas");
  c.width = 420;
  c.height = 500;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fbfaf7";
  ctx.fillRect(0, 0, c.width, c.height);
  const p = samplePhoto(i, 480, 480);
  if (p) ctx.drawImage(p.image, 0, 0, 480, 480, 24, 24, 372, 372);
  ctx.strokeStyle = "rgba(18,18,18,0.55)";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(40, 450);
  for (let x = 40; x < 260; x += 18) ctx.quadraticCurveTo(x + 9, 438 + (x % 36 ? 10 : -6), x + 18, 450);
  ctx.stroke();
  ctx.fillStyle = "#d42a24";
  ctx.beginPath();
  ctx.arc(370, 448, 9, 0, Math.PI * 2);
  ctx.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function stripTexture(seed: number, bg: string, fg: string) {
  const c = document.createElement("canvas");
  c.width = 300;
  c.height = 1000;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);
  for (let k = 0; k < 4; k++) {
    const p = samplePhoto(seed + k, 400, 300);
    if (p) ctx.drawImage(p.image, 20, 20 + k * 210, 260, 195);
  }
  ctx.fillStyle = fg;
  ctx.font = "800 30px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("P O T O B O T", 150, 935);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const easeOut = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

/* ---------- pieces ---------- */
function IntroScale({ delay, children, intro }: { delay: number; children: React.ReactNode; intro: boolean }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const s = intro ? easeOut((clock.elapsedTime - delay) / 0.9) : 1;
    ref.current.scale.setScalar(Math.max(0.0001, s));
  });
  return <group ref={ref}>{children}</group>;
}

function Polaroid({ index, position, rotation, scale = 1 }: { index: number; position: [number, number, number]; rotation: [number, number, number]; scale?: number }) {
  const tex = useMemo(() => polaroidTexture(index), [index]);
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <Float speed={1.1 + (index % 3) * 0.25} rotationIntensity={0.5} floatIntensity={0.9}>
      <mesh position={position} rotation={rotation} scale={scale}>
        <planeGeometry args={[1.05, 1.25]} />
        <meshStandardMaterial map={tex} roughness={0.7} side={THREE.DoubleSide} />
      </mesh>
    </Float>
  );
}

function Strip({ seed, bg, fg, position, rotation, scale = 1 }: { seed: number; bg: string; fg: string; position: [number, number, number]; rotation: [number, number, number]; scale?: number }) {
  const tex = useMemo(() => stripTexture(seed, bg, fg), [seed, bg, fg]);
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <Float speed={0.9} rotationIntensity={0.35} floatIntensity={0.7}>
      <mesh position={position} rotation={rotation} scale={scale}>
        <planeGeometry args={[0.62, 2.05]} />
        <meshStandardMaterial map={tex} roughness={0.75} side={THREE.DoubleSide} />
      </mesh>
    </Float>
  );
}

function CameraBot({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  const group = useRef<THREE.Group>(null);
  const flash = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(({ pointer, clock }) => {
    const g = group.current;
    if (!g) return;
    g.rotation.y = THREE.MathUtils.lerp(g.rotation.y, pointer.x * 0.55 - 0.15, 0.06);
    g.rotation.x = THREE.MathUtils.lerp(g.rotation.x, -pointer.y * 0.3 + 0.05, 0.06);
    if (flash.current) {
      const t = clock.elapsedTime % 4;
      flash.current.emissiveIntensity = t < 0.12 ? 3 : 0.7;
    }
  });
  const body = <meshStandardMaterial color="#151517" roughness={0.38} metalness={0.15} />;
  return (
    <Float speed={1.4} rotationIntensity={0.25} floatIntensity={0.6}>
      <group ref={group} position={position} scale={scale}>
        <RoundedBox args={[2.4, 1.8, 1.1]} radius={0.32} smoothness={5}>
          {body}
        </RoundedBox>
        <RoundedBox args={[0.72, 0.34, 0.8]} radius={0.1} position={[-0.6, 0.98, 0]}>
          {body}
        </RoundedBox>
        <mesh position={[0, 1.2, 0]}>
          <cylinderGeometry args={[0.035, 0.035, 0.5, 12]} />
          {body}
        </mesh>
        <mesh position={[0, 1.5, 0]}>
          <sphereGeometry args={[0.13, 24, 24]} />
          <meshStandardMaterial color="#ff3b30" emissive="#ff2a1f" emissiveIntensity={0.9} />
        </mesh>
        <mesh position={[0, -0.02, 0.6]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.66, 0.7, 0.3, 48]} />
          <meshStandardMaterial color="#f4f2ed" roughness={0.45} />
        </mesh>
        <mesh position={[0, -0.02, 0.77]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.47, 0.47, 0.06, 48]} />
          <meshPhysicalMaterial color="#0b0b10" roughness={0.08} metalness={0.5} clearcoat={1} clearcoatRoughness={0.05} />
        </mesh>
        <mesh position={[0, -0.02, 0.8]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.22, 0.22, 0.02, 36]} />
          <meshStandardMaterial color="#2b2b5c" roughness={0.2} metalness={0.4} />
        </mesh>
        <mesh position={[-0.17, 0.13, 0.83]}>
          <sphereGeometry args={[0.07, 16, 16]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
        <RoundedBox args={[0.38, 0.2, 0.06]} radius={0.04} position={[0.8, 0.56, 0.55]}>
          <meshStandardMaterial ref={flash} color="#ff4b3e" emissive="#ff3b30" emissiveIntensity={0.7} />
        </RoundedBox>
        <mesh position={[0, -0.74, 0.56]} rotation={[0, 0, Math.PI]}>
          <torusGeometry args={[0.2, 0.035, 12, 32, Math.PI]} />
          <meshBasicMaterial color="#f4f2ed" />
        </mesh>
      </group>
    </Float>
  );
}

function Rig({ intro, onIntroDone }: { intro: boolean; onIntroDone?: () => void }) {
  const done = useRef(false);
  useFrame(({ camera, clock, pointer }) => {
    const t = clock.elapsedTime;
    const z = intro ? THREE.MathUtils.lerp(13, 7, easeOut(t / 1.9)) : 7;
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, pointer.x * 0.45, 0.04);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, pointer.y * 0.3, 0.04);
    camera.position.z = z;
    camera.lookAt(0, 0, 0);
    if (intro && !done.current && t > 2.3) {
      done.current = true;
      onIntroDone?.();
    }
  });
  return null;
}

function Layout({ variant, intro }: { variant: Variant; intro: boolean }) {
  const { viewport } = useThree();
  const w = viewport.width;
  const h = viewport.height;
  const narrow = viewport.aspect < 0.9;
  // positions scale with the visible area so nothing is cut off on small screens
  const spread = Math.min(1.1, w / 8);
  const vSpread = Math.min(1, h / 5.4);
  const botPos: [number, number, number] = [0, variant === "splash" ? (narrow ? 0.8 : 0.45) * vSpread : 0, 0];
  const botScale = Math.min(1, w / 5.2, h / 4.2);
  const cardScale = Math.min(1, w / 7);
  const cx = 0;

  return (
    <>
      <IntroScale delay={0.15} intro={intro}>
        <CameraBot position={botPos} scale={botScale} />
      </IntroScale>
      <IntroScale delay={0.35} intro={intro}>
        <Polaroid index={0} position={[cx - 3.1 * spread, 1.25 * vSpread, -1.2]} rotation={[0.05, 0.35, 0.18]} scale={cardScale} />
      </IntroScale>
      <IntroScale delay={0.5} intro={intro}>
        <Polaroid index={3} position={[cx + 3.0 * spread, -1.15 * vSpread, -0.6]} rotation={[-0.08, -0.4, -0.14]} scale={cardScale} />
      </IntroScale>
      <IntroScale delay={0.6} intro={intro}>
        <Strip seed={1} bg="#ffffff" fg="#121212" position={[cx + 2.55 * spread, 1.35 * vSpread, -2]} rotation={[0.1, -0.5, 0.2]} scale={cardScale * 0.95} />
      </IntroScale>
      <IntroScale delay={0.72} intro={intro}>
        <Strip seed={4} bg="#d42a24" fg="#ffffff" position={[cx - 2.6 * spread, -1.5 * vSpread, -1.6]} rotation={[-0.1, 0.55, -0.22]} scale={cardScale * 0.95} />
      </IntroScale>
      {!narrow && (
        <>
          <IntroScale delay={0.85} intro={intro}>
            <Polaroid index={5} position={[cx - 0.9, -2.2, -3]} rotation={[0.2, 0.1, 0.3]} scale={0.8} />
          </IntroScale>
          <IntroScale delay={0.95} intro={intro}>
            <Polaroid index={6} position={[cx + 1.2, 2.3, -3.4]} rotation={[-0.15, -0.2, -0.25]} scale={0.8} />
          </IntroScale>
        </>
      )}
    </>
  );
}

export default function BoothScene({
  variant,
  onIntroDone,
  className,
}: {
  variant: Variant;
  onIntroDone?: () => void;
  className?: string;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const el = wrap.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: "80px" });
    io.observe(el);
    const onVis = () => setVisible(document.visibilityState === "visible" && el.getBoundingClientRect().bottom > 0);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  return (
    <div ref={wrap} className={className} aria-hidden="true">
      <Canvas
        dpr={[1, 1.75]}
        frameloop={visible ? "always" : "never"}
        camera={{ position: [0, 0, variant === "splash" ? 13 : 7], fov: 42 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      >
        <ambientLight intensity={1.1} />
        <directionalLight position={[3, 4, 5]} intensity={2.1} />
        <directionalLight position={[-4, -2, 2]} intensity={0.6} color="#b9aeff" />
        <pointLight position={[0, 0.5, 3]} intensity={6} distance={7} color="#ffb4a8" />
        <Layout variant={variant} intro={variant === "splash"} />
        <Rig intro={variant === "splash"} onIntroDone={onIntroDone} />
      </Canvas>
    </div>
  );
}
