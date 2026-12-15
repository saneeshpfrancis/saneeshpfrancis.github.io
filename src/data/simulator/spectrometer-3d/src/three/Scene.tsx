import { useCallback, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useThree, type ThreeEvent } from '@react-three/fiber';
import { ContactShadows, Line, OrbitControls } from '@react-three/drei';
import {
  AXIS_Y,
  Bench,
  Collimator,
  PrismTable,
  PRISM_HEIGHT,
  TABLE_TOP,
  Telescope,
  VernierArm,
  MainScale,
} from './Apparatus';
import { PRISM_SIDE, type SimResult, type SimState } from '../lib/sim';
import { prismPolygon, wavelengthToRGB, clampTelescope, wrap180, wrap360 } from '../lib/optics';

type Setter = <K extends keyof SimState>(k: K, v: SimState[K]) => void;

/* ------------------------------------------------------------------ */
/* prism                                                               */
/* ------------------------------------------------------------------ */

function Prism({
  apex,
  angle,
  n,
  hover,
  onGrab,
}: {
  apex: number;
  angle: number;
  n: number;
  hover: boolean;
  onGrab: (e: ThreeEvent<PointerEvent>) => void;
}) {
  const geom = useMemo(() => {
    const p = prismPolygon(apex, PRISM_SIDE, 0);
    const shape = new THREE.Shape();
    shape.moveTo(p[0][0], -p[0][1]);
    shape.lineTo(p[1][0], -p[1][1]);
    shape.lineTo(p[2][0], -p[2][1]);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: PRISM_HEIGHT, bevelEnabled: false });
    g.rotateX(-Math.PI / 2);
    return g;
  }, [apex]);

  return (
    <group
      rotation={[0, -angle * (Math.PI / 180), 0]}
      position={[0, TABLE_TOP, 0]}
      onPointerDown={onGrab}
      onPointerOver={() => (document.body.style.cursor = 'grab')}
      onPointerOut={() => (document.body.style.cursor = 'auto')}
    >
      <mesh geometry={geom} castShadow>
        <meshPhysicalMaterial
          transmission={0.98}
          thickness={2.6}
          ior={Math.max(1.05, n)}
          roughness={0.03}
          metalness={0}
          clearcoat={1}
          color={hover ? '#e6fbff' : '#ffffff'}
          attenuationColor="#dff3ff"
          attenuationDistance={12}
          transparent
          opacity={0.95}
        />
      </mesh>
      <lineSegments>
        <edgesGeometry args={[geom]} />
        <lineBasicMaterial color="#bfefff" transparent opacity={0.85} />
      </lineSegments>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* light rays                                                          */
/* ------------------------------------------------------------------ */

function Rays({ sim, lampOn }: { sim: SimResult; lampOn: boolean }) {
  if (!lampOn) return null;
  return (
    <group>
      {sim.reflections.map(({ face, path }) => (
        <Line key={face} points={path.map(([x, z]) => new THREE.Vector3(x, AXIS_Y, z))}
          color="#ff5454" lineWidth={2.2} toneMapped={false} />
      ))}
      {sim.groups.map((g, gi) => {
        const [r, gr, b] = wavelengthToRGB(g.nm);
        const col = new THREE.Color(r, gr, b);
        return g.paths.map((path, pi) => {
          if (path.length < 2) return null;
          const pts = path.map((p) => new THREE.Vector3(p[0], AXIS_Y, p[1]));
          const op = (pi === 0 ? 0.95 : 0.4) * (0.35 + 0.65 * g.intensity);
          return (
            <group key={`${gi}-${pi}`}>
              <Line
                points={pts}
                color={col}
                lineWidth={pi === 0 ? 2.2 : 1.2}
                transparent
                opacity={op}
                toneMapped={false}
              />
              <Line
                points={pts}
                color={col}
                lineWidth={pi === 0 ? 9 : 5}
                transparent
                opacity={0.09}
                toneMapped={false}
              />
            </group>
          );
        });
      })}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* lamp behind the slit                                                */
/* ------------------------------------------------------------------ */

function Lamp({ on, source }: { on: boolean; source: string }) {
  const color =
    source === 'sodium' ? '#ffcc55' : source === 'mercury' ? '#dff0ff' : source === 'hydrogen' ? '#ff9db0' : '#ffffff';
  return (
    <group position={[-24, AXIS_Y, 0]}>
      <mesh>
        <boxGeometry args={[3.2, 5.4, 4.2]} />
        <meshStandardMaterial color="#26282b" metalness={0.4} roughness={0.6} />
      </mesh>
      <mesh position={[1.75, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <circleGeometry args={[1.1, 32]} />
        <meshBasicMaterial color={on ? color : '#2a2a2a'} toneMapped={false} />
      </mesh>
      {on && <pointLight position={[2.5, 0, 0]} color={color} intensity={30} distance={22} />}
      <mesh position={[0, -4.4, 0]}>
        <cylinderGeometry args={[0.4, 1.4, 3.6, 16]} />
        <meshStandardMaterial color="#333" metalness={0.5} roughness={0.5} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* scene                                                               */
/* ------------------------------------------------------------------ */

function SceneContents({
  state,
  set,
  sim,
  hover,
  setHover,
}: {
  state: SimState;
  set: Setter;
  sim: SimResult;
  hover: string | null;
  setHover: (s: string | null) => void;
}) {
  const { camera, gl } = useThree();
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ mode: 'telescope' | 'table'; startAngle: number; startValue: number } | null>(null);

  const pointerAngle = useCallback(
    (ev: PointerEvent, planeY: number) => {
      const rect = gl.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((ev.clientX - rect.left) / rect.width) * 2 - 1,
        -((ev.clientY - rect.top) / rect.height) * 2 + 1,
      );
      const ray = new THREE.Raycaster();
      ray.setFromCamera(ndc, camera);
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeY);
      const hit = new THREE.Vector3();
      if (!ray.ray.intersectPlane(plane, hit)) return null;
      return Math.atan2(hit.z, hit.x) * (180 / Math.PI);
    },
    [camera, gl],
  );

  const begin = (mode: 'telescope' | 'table') => (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const planeY = mode === 'telescope' ? AXIS_Y : TABLE_TOP;
    const a = pointerAngle(e.nativeEvent, planeY);
    if (a === null) return;
    drag.current = {
      mode,
      startAngle: a,
      startValue: mode === 'telescope' ? state.telescope : state.table,
    };
    setDragging(true);
    document.body.style.cursor = 'grabbing';

    const move = (ev: PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      const cur = pointerAngle(ev, planeY);
      if (cur === null) return;
      const delta = cur - d.startAngle;
      if (d.mode === 'telescope') {
        // Wrap only the pointer delta so crossing the angle seam cannot bypass a stop.
        d.startValue = clampTelescope(d.startValue + wrap180(delta));
        d.startAngle = cur;
        set('telescope', d.startValue);
      } else set('table', wrap360(d.startValue + delta));
    };
    const up = () => {
      drag.current = null;
      setDragging(false);
      document.body.style.cursor = 'auto';
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  return (
    <>
      <hemisphereLight args={['#ffffff', '#4a4a52', 1.1]} />
      <directionalLight position={[18, 30, 14]} intensity={2.2} castShadow shadow-mapSize={[1024, 1024]}>
        <orthographicCamera attach="shadow-camera" args={[-30, 30, 30, -30, 1, 90]} />
      </directionalLight>
      <directionalLight position={[-22, 16, -18]} intensity={0.7} color="#bcd4ff" />
      <pointLight position={[0, 18, 0]} intensity={40} distance={60} />

      {/* laboratory bench */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -8.35, 0]} receiveShadow>
        <circleGeometry args={[70, 64]} />
        <meshStandardMaterial color="#4c4a4d" roughness={0.9} metalness={0.05} />
      </mesh>
      <ContactShadows position={[0, -8.3, 0]} opacity={0.55} scale={70} blur={2.4} far={14} />

      <Bench />
      <group rotation={[0, -state.vernier * Math.PI / 180, 0]}>
        <VernierArm />
      </group>

      <group rotation={[0, -state.telescope * Math.PI / 180, 0]}>
        <MainScale />
      </group>
      <group
        rotation={[0, -state.telescope * (Math.PI / 180), 0]}
        onPointerOver={() => setHover('telescope')}
        onPointerOut={() => setHover(null)}
      >
        <Telescope focus={state.teleFocus} highlight={hover === 'telescope'} onGrab={begin('telescope')} />
      </group>

      {/* collimator: fixed, at 180° */}
      <group rotation={[0, Math.PI, 0]} onPointerOver={() => setHover('collimator')} onPointerOut={() => setHover(null)}>
        <Collimator focus={state.collFocus} highlight={hover === 'collimator'} />
      </group>

      <PrismTable angle={state.table} onGrab={begin('table')} highlight={hover === 'prism'} />

      {state.prismOn && (
        <group onPointerOver={() => setHover('prism')} onPointerOut={() => setHover(null)}>
          <Prism
            apex={state.apex}
            angle={state.table}
            n={state.nPrism / state.nMedium}
            hover={hover === 'prism'}
            onGrab={begin('table')}
          />
        </group>
      )}

      <Lamp on={state.lampOn} source={state.source} />

      {state.showRays && <Rays sim={sim} lampOn={state.lampOn} />}

      <OrbitControls
        enabled={!dragging}
        enablePan
        minDistance={18}
        maxDistance={95}
        maxPolarAngle={Math.PI / 2 - 0.03}
        target={[0, 0, 0]}
        makeDefault
      />
    </>
  );
}

export default function SpectrometerCanvas(props: {
  state: SimState;
  set: Setter;
  sim: SimResult;
}) {
  const [hover, setHover] = useState<string | null>(null);
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [-16, 26, 34], fov: 42 }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
    >
      <color attach="background" args={['#22242a']} />
      <fog attach="fog" args={['#22242a', 70, 150]} />
      <SceneContents {...props} hover={hover} setHover={setHover} />
    </Canvas>
  );
}
