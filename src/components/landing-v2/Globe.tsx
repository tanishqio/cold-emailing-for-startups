"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import ThreeGlobe from "three-globe";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import countriesTopo from "world-atlas/countries-110m.json";
import landTopo from "world-atlas/land-110m.json";
import { ARCS, C, CITIES, type Arc } from "@/components/landing-v2/data";

// The hero globe (three-globe): a dark sphere, continents as white dots with dotted coastlines,
// orange arcs between Indian startup cities plus long arcs sweeping over the globe, a warm
// orange rim light at the top right and a blue one at the bottom left, and HTML label chips that
// fade in only while their city faces the camera. Loaded with next/dynamic, ssr: false.

const R = 100; // three-globe's globe radius

const topo = countriesTopo as unknown as Topology<{ countries: GeometryCollection }>;
// North Korea's polygon in this dataset makes the hex cell lookup (h3) throw, so it is left out
// (a few dots); Antarctica is never in view, so it is skipped to save work.
const SKIP = new Set(["408", "010"]);
const COUNTRIES = feature(topo, topo.objects.countries).features.filter((f) => !SKIP.has(String(f.id)));

// Coastlines: every outer ring of the land polygons (north of -60, so no Antarctica), as
// [lat, lng] points, with its length in degrees so the dots can be spaced evenly on every path.
type Coast = { points: [number, number][]; len: number };
const COASTS: Coast[] = (() => {
  const land = landTopo as unknown as Topology<{ land: GeometryCollection }>;
  const out: Coast[] = [];
  for (const f of feature(land, land.objects.land).features) {
    const g = f.geometry;
    const polys = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
    for (const poly of polys) {
      const ring = poly[0] as [number, number][];
      if (ring.length < 4 || ring.every(([, lat]) => lat < -60)) continue;
      let len = 0;
      for (let i = 1; i < ring.length; i++) len += Math.hypot(ring[i][0] - ring[i - 1][0], ring[i][1] - ring[i - 1][1]);
      if (len < 3) continue;
      out.push({ points: ring.map(([lng, lat]) => [lat, lng]), len });
    }
  }
  return out;
})();

const LABELLED = CITIES.filter((c) => c.label);

// Screen direction of the warm light (x right, y up): top right.
const WARM_DIR = new THREE.Vector2(0.55, 0.84).normalize();

type Props = { active: boolean; reduced: boolean; interactive: boolean };

export default function Globe({ active, reduced, interactive }: Props) {
  const labelRefs = useRef<(HTMLDivElement | null)[]>([]);

  return (
    <div className="relative h-full w-full">
      <Canvas
        frameloop={active ? (reduced ? "demand" : "always") : "never"}
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        camera={{ fov: 45, near: 1, far: 3000, position: [0, 0, 300] }}
        style={{ touchAction: interactive ? "none" : "pan-y" }}
      >
        <Scene active={active} reduced={reduced} interactive={interactive} labelRefs={labelRefs} />
      </Canvas>
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        {LABELLED.map((city, i) => (
          <div
            key={city.name}
            ref={(el) => {
              labelRefs.current[i] = el;
            }}
            className="lv2-mono absolute top-0 left-0 border border-white/15 bg-[#0A0A0A]/90 px-2 py-1 text-[10px] font-bold tracking-[0.08em] whitespace-nowrap text-white uppercase opacity-0 will-change-transform"
          >
            {city.name}
          </div>
        ))}
      </div>
    </div>
  );
}

const arc = (d: object) => d as Arc;

function Scene({
  active,
  reduced,
  interactive,
  labelRefs,
}: Props & { labelRefs: React.RefObject<(HTMLDivElement | null)[]> }) {
  const { camera, gl, invalidate } = useThree();
  const controlsRef = useRef<OrbitControls | null>(null);
  const warmLight = useRef<THREE.DirectionalLight>(null);
  const coolLight = useRef<THREE.DirectionalLight>(null);

  const globe = useMemo(() => {
    const g = new ThreeGlobe({ waitForGlobeReady: true, animateIn: false })
      .showAtmosphere(false)
      .hexPolygonsData(COUNTRIES)
      .hexPolygonResolution(3)
      .hexPolygonMargin(0.46)
      .hexPolygonUseDots(true)
      .hexPolygonColor(() => "rgba(255,255,255,0.88)")
      .pathsData(COASTS)
      .pathPoints("points")
      .pathPointLat((p) => (p as [number, number])[0])
      .pathPointLng((p) => (p as [number, number])[1])
      .pathPointAlt(0.006)
      .pathColor(() => "rgba(255,255,255,0.55)")
      .pathStroke(null)
      .pathDashLength((d) => 0.5 / (d as Coast).len)
      .pathDashGap((d) => 0.9 / (d as Coast).len)
      .pathDashAnimateTime(0)
      .pathTransitionDuration(0)
      .arcsData(ARCS)
      .arcStartLat((d) => arc(d).startLat)
      .arcStartLng((d) => arc(d).startLng)
      .arcEndLat((d) => arc(d).endLat)
      .arcEndLng((d) => arc(d).endLng)
      .arcAltitude((d) => arc(d).alt)
      .arcColor((d: object) =>
        arc(d).kind === "dotted"
          ? ["rgba(255,150,90,0.5)", "rgba(255,170,120,1)", "rgba(255,150,90,0.5)"]
          : ["rgba(255,90,31,0.12)", C.orange, "rgba(255,90,31,0.12)"],
      )
      .arcStroke((d) => (arc(d).kind === "city" ? 0.55 : arc(d).kind === "sweep" ? 0.5 : 0.75))
      .arcCurveResolution(96)
      .arcDashLength((d) => (arc(d).kind === "dotted" ? 0.01 : reduced ? 1 : arc(d).kind === "sweep" ? 0.42 : 0.55))
      .arcDashGap((d) => (arc(d).kind === "dotted" ? 0.014 : reduced ? 0 : arc(d).kind === "sweep" ? 0.9 : 1.6))
      .arcDashInitialGap((d) => (reduced ? 0 : arc(d).order))
      .arcDashAnimateTime((d) => (reduced ? 0 : arc(d).kind === "dotted" ? 60000 : arc(d).kind === "sweep" ? 5200 : 2600))
      .pointsData(CITIES)
      .pointLat((d) => (d as (typeof CITIES)[number]).lat)
      .pointLng((d) => (d as (typeof CITIES)[number]).lng)
      .pointColor(() => C.orange)
      .pointAltitude(0.012)
      .pointRadius(0.55)
      .pointsMerge(true)
      .ringsData(reduced ? [] : CITIES)
      .ringLat((d) => (d as (typeof CITIES)[number]).lat)
      .ringLng((d) => (d as (typeof CITIES)[number]).lng)
      .ringColor(() => (t: number) => `rgba(255,90,31,${Math.max(0, 1 - t)})`)
      .ringMaxRadius(2.4)
      .ringPropagationSpeed(1.6)
      .ringRepeatPeriod(1600);

    const material = g.globeMaterial() as THREE.MeshPhongMaterial;
    material.color = new THREE.Color(C.sphere);
    material.emissive = new THREE.Color("#03050c");
    material.emissiveIntensity = 0.6;
    material.shininess = 10;
    return g;
  }, [reduced]);

  // Label anchors on the surface, in world space (the globe is never moved; the camera orbits).
  const anchors = useMemo(
    () => LABELLED.map((c) => new THREE.Vector3(...(Object.values(globe.getCoords(c.lat, c.lng, 0.02)) as [number, number, number]))),
    [globe],
  );

  // Start the camera over India, then let OrbitControls take over (drag with damping, no zoom or pan).
  useEffect(() => {
    const start = globe.getCoords(14, 86, 2.15);
    camera.position.set(start.x, start.y - 40, start.z);
    camera.lookAt(0, 0, 0);
    const controls = new OrbitControls(camera, gl.domElement);
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.enableRotate = interactive;
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.rotateSpeed = 0.45;
    controls.autoRotate = !reduced;
    controls.autoRotateSpeed = 0.35;
    controls.minPolarAngle = Math.PI / 3.2;
    controls.maxPolarAngle = Math.PI - Math.PI / 3.2;
    controls.addEventListener("change", () => invalidate());
    controlsRef.current = controls;
    invalidate();
    return () => {
      controls.dispose();
      controlsRef.current = null;
    };
  }, [camera, gl, globe, interactive, reduced, invalidate]);

  // three-globe runs its own ticker for the arc dashes and rings: stop it while the hero is off-screen.
  useEffect(() => {
    if (active && !reduced) globe.resumeAnimation();
    else globe.pauseAnimation();
  }, [active, reduced, globe]);

  const v = useMemo(() => new THREE.Vector3(), []);
  const toCamera = useMemo(() => new THREE.Vector3(), []);
  const right = useMemo(() => new THREE.Vector3(), []);
  const up = useMemo(() => new THREE.Vector3(), []);

  useFrame((state) => {
    controlsRef.current?.update();
    const cam = state.camera;

    // Keep the lights fixed to the screen (the camera orbits): warm from the top right, blue from the bottom left.
    right.set(1, 0, 0).applyQuaternion(cam.quaternion);
    up.set(0, 1, 0).applyQuaternion(cam.quaternion);
    warmLight.current?.position.copy(cam.position).addScaledVector(right, 420 * WARM_DIR.x).addScaledVector(up, 420 * WARM_DIR.y);
    coolLight.current?.position.copy(cam.position).addScaledVector(right, -360).addScaledVector(up, -300);

    const { width, height } = state.size;
    const labels = labelRefs.current;
    anchors.forEach((anchor, i) => {
      const el = labels[i];
      if (!el) return;
      // Facing the camera: the surface normal points towards it.
      toCamera.copy(cam.position).sub(anchor).normalize();
      const facing = v.copy(anchor).normalize().dot(toCamera);
      const opacity = Math.min(1, Math.max(0, (facing - 0.25) / 0.25));
      v.copy(anchor).project(cam);
      const offset = LABELLED[i].label!;
      const x = ((v.x + 1) / 2) * width + offset.dx;
      const y = ((1 - v.y) / 2) * height + offset.dy;
      el.style.opacity = String(opacity);
      el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
    });
  });

  return (
    <>
      <ambientLight intensity={0.9} color="#ffffff" />
      <directionalLight ref={coolLight} intensity={0.45} color={C.blue} />
      <directionalLight ref={warmLight} intensity={0.6} color="#FF8A4C" />
      <primitive object={globe} />
      <RimLight />
      <Halo />
    </>
  );
}

const WARM = new THREE.Color("#FF7A36");
const PEACH = new THREE.Color(C.peach);
const COOL = new THREE.Color(C.blue);

// A thin bright edge on the sphere itself (fresnel), orange and peach at the top right, blue at the
// bottom left. Additive, so it only adds light.
function RimLight() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { warm: { value: WARM }, peach: { value: PEACH }, cool: { value: COOL }, dir: { value: WARM_DIR } },
        vertexShader: /* glsl */ `
          varying vec3 vN;
          varying vec3 vV;
          void main() {
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vN = normalize(normalMatrix * normal);
            vV = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 warm;
          uniform vec3 peach;
          uniform vec3 cool;
          uniform vec2 dir;
          varying vec3 vN;
          varying vec3 vV;
          void main() {
            float f = pow(1.0 - max(dot(vN, vV), 0.0), 3.2);
            float t = smoothstep(-0.35, 0.65, dot(normalize(vN.xy + 1e-5), dir));
            vec3 col = mix(cool, mix(warm, peach, f), t);
            gl_FragColor = vec4(col, clamp(f * mix(0.75, 1.35, t), 0.0, 1.0));
          }`,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    [],
  );
  useEffect(() => () => material.dispose(), [material]);

  return (
    <mesh material={material} renderOrder={2}>
      <sphereGeometry args={[R * 1.004, 96, 96]} />
    </mesh>
  );
}

// The glow around the globe: the inside of a bigger sphere, lit by how close each view ray passes to
// the globe's edge. Exact for any camera position, so it stays a clean ring while the camera orbits.
const HALO = 1.16;
function Halo() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { warm: { value: WARM }, peach: { value: PEACH }, cool: { value: COOL }, dir: { value: WARM_DIR } },
        vertexShader: /* glsl */ `
          varying vec3 vP;
          void main() {
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vP = mv.xyz;
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 warm;
          uniform vec3 peach;
          uniform vec3 cool;
          uniform vec2 dir;
          varying vec3 vP;
          void main() {
            vec3 c = (viewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
            vec3 r = normalize(vP);
            vec3 q = dot(c, r) * r - c;
            float x = length(q) / ${R.toFixed(1)};
            float g = clamp((${HALO.toFixed(2)} - x) / (${HALO.toFixed(2)} - 1.0), 0.0, 1.0);
            float t = smoothstep(-0.35, 0.65, dot(normalize(q.xy + 1e-5), dir));
            float glow = pow(g, mix(5.0, 2.4, t)) * mix(0.3, 1.0, t);
            vec3 col = mix(cool, mix(warm, peach, g * g), t);
            gl_FragColor = vec4(col, clamp(glow, 0.0, 1.0));
          }`,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    [],
  );
  useEffect(() => () => material.dispose(), [material]);

  return (
    <mesh material={material} renderOrder={1}>
      <sphereGeometry args={[R * HALO, 96, 96]} />
    </mesh>
  );
}
