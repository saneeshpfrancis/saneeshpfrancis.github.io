import { useMemo } from 'react';
import * as THREE from 'three';
import { makeScaleTexture, makeTableTexture, makeVernierTexture } from './textures';

export const AXIS_Y = 4.0; // height of the optical axis
export const TABLE_TOP = 2.4; // top surface of the prism table
export const PRISM_HEIGHT = 2.8;
export const SCALE_R = 10;

const chrome = { color: '#d5dade', metalness: 1, roughness: 0.24 } as const;
const darkChrome = { color: '#9aa0a6', metalness: 1, roughness: 0.35 } as const;
const teal = { color: '#7cc9be', metalness: 0.25, roughness: 0.4 } as const;
const blackMat = { color: '#1c1d1f', metalness: 0.5, roughness: 0.38 } as const;
const greyMat = { color: '#3a3c3f', metalness: 0.6, roughness: 0.45 } as const;

/* ------------------------------------------------------------------ */
/* small reusable bits                                                 */
/* ------------------------------------------------------------------ */

export function Knob({
  r = 0.75,
  h = 0.55,
  teeth = 26,
  color = '#c8ced3',
}: {
  r?: number;
  h?: number;
  teeth?: number;
  color?: string;
}) {
  const positions = useMemo(
    () =>
      Array.from({ length: teeth }, (_, i) => {
        const a = (i / teeth) * Math.PI * 2;
        return [Math.cos(a) * r, 0, Math.sin(a) * r] as [number, number, number];
      }),
    [teeth, r],
  );
  return (
    <group>
      <mesh castShadow>
        <cylinderGeometry args={[r, r, h, 40]} />
        <meshStandardMaterial color={color} metalness={1} roughness={0.3} />
      </mesh>
      {positions.map((p, i) => (
        <mesh key={i} position={p} rotation={[0, -(i / teeth) * Math.PI * 2, 0]}>
          <boxGeometry args={[0.09, h, 0.11]} />
          <meshStandardMaterial color={color} metalness={1} roughness={0.45} />
        </mesh>
      ))}
    </group>
  );
}

function Screw({
  length = 1.6,
  head = 0.55,
  rotation = [0, 0, 0] as [number, number, number],
  position = [0, 0, 0] as [number, number, number],
}) {
  return (
    <group position={position} rotation={rotation}>
      <mesh>
        <cylinderGeometry args={[0.14, 0.14, length, 12]} />
        <meshStandardMaterial {...chrome} />
      </mesh>
      <mesh position={[0, length / 2, 0]}>
        <sphereGeometry args={[head, 20, 14]} />
        <meshStandardMaterial {...chrome} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* base + circular scale                                               */
/* ------------------------------------------------------------------ */

function BaseCasting() {
  const shape = useMemo(() => {
    const s = new THREE.Shape();
    const w = 12.5;
    const d = 8.2;
    const r = 5.2;
    s.moveTo(-w + r, -d);
    s.lineTo(w - r, -d);
    s.quadraticCurveTo(w, -d, w, -d + r);
    s.lineTo(w, d - r);
    s.quadraticCurveTo(w, d, w - r, d);
    s.lineTo(-w + r, d);
    s.quadraticCurveTo(-w, d, -w, d - r);
    s.lineTo(-w, -d + r);
    s.quadraticCurveTo(-w, -d, -w + r, -d);
    return s;
  }, []);

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -6.4, 0]} castShadow receiveShadow>
        <extrudeGeometry
          args={[shape, { depth: 2.4, bevelEnabled: true, bevelSize: 0.5, bevelThickness: 0.5, bevelSegments: 4, curveSegments: 24 }]}
        />
        <meshStandardMaterial {...teal} />
      </mesh>
      {/* central drum */}
      <mesh position={[0, -2.6, 0]} castShadow>
        <cylinderGeometry args={[8.2, 8.8, 4.6, 64]} />
        <meshStandardMaterial {...teal} />
      </mesh>
      {/* name plate */}
      <mesh position={[0, -5.2, 8.35]} rotation={[0.1, 0, 0]}>
        <boxGeometry args={[5, 1.6, 0.2]} />
        <meshStandardMaterial color="#b9c0c4" metalness={1} roughness={0.35} />
      </mesh>
      {/* levelling feet */}
      {[0, 1, 2].map((i) => {
        const a = (i * 2 * Math.PI) / 3 + Math.PI / 2;
        return (
          <mesh key={i} position={[Math.cos(a) * 8.5, -7.6, Math.sin(a) * 6]}>
            <cylinderGeometry args={[1.15, 1.35, 1.4, 28]} />
            <meshStandardMaterial color="#28292b" metalness={0.4} roughness={0.6} />
          </mesh>
        );
      })}
      {/* base clamp / fine screws on the casting */}
      <Screw position={[-9.6, -4.4, 3.4]} rotation={[0, 0, Math.PI / 2]} length={2.2} head={0.6} />
      <Screw position={[9.6, -4.4, -3.4]} rotation={[0, 0, -Math.PI / 2]} length={2.2} head={0.6} />
    </group>
  );
}

export function MainScale() {
  const tex = useMemo(() => makeScaleTexture(SCALE_R), []);
  return (
    <group>
      <mesh position={[0, -1.05, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[SCALE_R, SCALE_R, 1.5, 96]} />
        <meshStandardMaterial color="#303133" metalness={0.55} roughness={0.5} />
      </mesh>
      <mesh position={[0, -0.29, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[SCALE_R * 0.6, SCALE_R, 128]} />
        <meshStandardMaterial map={tex} metalness={0.5} roughness={0.45} transparent />
      </mesh>
      <mesh position={[0, -0.3, 0]}>
        <cylinderGeometry args={[SCALE_R * 0.62, SCALE_R * 0.62, 0.06, 64]} />
        <meshStandardMaterial color="#333537" metalness={0.6} roughness={0.5} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* prism table                                                         */
/* ------------------------------------------------------------------ */

export function PrismTable({
  angle,
  onGrab,
  highlight,
}: {
  angle: number;
  onGrab: (e: any) => void;
  highlight: boolean;
}) {
  const tex = useMemo(() => makeTableTexture(), []);
  return (
    <group>
      {/* spindle */}
      <mesh position={[0, 0.4, 0]}>
        <cylinderGeometry args={[1.7, 2.1, 1.6, 32]} />
        <meshStandardMaterial {...greyMat} />
      </mesh>
      <group
        rotation={[0, -angle * (Math.PI / 180), 0]}
        onPointerDown={onGrab}
        onPointerOver={() => (document.body.style.cursor = 'grab')}
        onPointerOut={() => (document.body.style.cursor = 'auto')}
      >
        {/* levelling screws under the table */}
        {[0, 1, 2].map((i) => {
          const a = (i * 2 * Math.PI) / 3 + 0.6;
          return (
            <mesh key={i} position={[Math.cos(a) * 3.3, 1.35, Math.sin(a) * 3.3]}>
              <cylinderGeometry args={[0.34, 0.34, 1.1, 18]} />
              <meshStandardMaterial {...darkChrome} />
            </mesh>
          );
        })}
        <mesh position={[0, 1.85, 0]} castShadow>
          <cylinderGeometry args={[5, 5, 0.55, 72]} />
          <meshStandardMaterial color="#6e7479" metalness={0.85} roughness={0.4} />
        </mesh>
        <mesh position={[0, TABLE_TOP - 0.25, 0]} receiveShadow>
          <cylinderGeometry args={[5, 5, 0.5, 72]} />
          <meshStandardMaterial
            map={tex}
            metalness={0.8}
            roughness={0.45}
            emissive={highlight ? '#2b6f66' : '#000000'}
          />
        </mesh>
        {/* The pressure pad sits inside the rear edge for every apex angle. */}
        <group position={[0, TABLE_TOP, -4.2]}>
          <mesh position={[0, (PRISM_HEIGHT + 0.4) / 2, 0]}>
            <cylinderGeometry args={[0.22, 0.22, PRISM_HEIGHT + 0.4, 24]} />
            <meshStandardMaterial {...darkChrome} />
          </mesh>
          <mesh position={[0, PRISM_HEIGHT + 0.4, 1.6]}>
            <boxGeometry args={[0.48, 0.32, 3.6]} />
            <meshStandardMaterial {...darkChrome} />
          </mesh>
          <mesh position={[0, PRISM_HEIGHT + 0.12, 3.2]}>
            <cylinderGeometry args={[0.22, 0.32, 0.24, 24]} />
            <meshStandardMaterial {...blackMat} />
          </mesh>
          <mesh position={[0, PRISM_HEIGHT + 0.66, 3.2]}>
            <cylinderGeometry args={[0.26, 0.26, 0.2, 24]} />
            <meshStandardMaterial {...chrome} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* telescope + collimator                                              */
/* ------------------------------------------------------------------ */

function Pillar() {
  return (
    <group>
      <mesh position={[13, -1.1, 0]}>
        <boxGeometry args={[5.4, 1.5, 3.2]} />
        <meshStandardMaterial {...teal} />
      </mesh>
      <mesh position={[13, 0.9, 0]}>
        <cylinderGeometry args={[0.95, 1.35, 3.2, 28]} />
        <meshStandardMaterial {...blackMat} />
      </mesh>
      <mesh position={[13, 2.9, 0]}>
        <cylinderGeometry args={[0.85, 0.85, 1.4, 24]} />
        <meshStandardMaterial {...darkChrome} />
      </mesh>
      {/* yoke that carries the tube */}
      <mesh position={[13, AXIS_Y, 0]}>
        <boxGeometry args={[2.6, 2.2, 3.0]} />
        <meshStandardMaterial {...blackMat} />
      </mesh>
      <mesh position={[13, AXIS_Y + 1.5, 0]} rotation={[0, 0, 0]}>
        <cylinderGeometry args={[0.5, 0.5, 1.0, 18]} />
        <meshStandardMaterial {...chrome} />
      </mesh>
      {/* levelling screw on the yoke */}
      <Screw position={[13, AXIS_Y - 1.9, 1.9]} rotation={[Math.PI / 2, 0, 0]} length={1.4} head={0.42} />
    </group>
  );
}

export function Collimator({ focus, highlight }: { focus: number; highlight: boolean }) {
  // focus 0..1 -> draw-tube extension
  const ext = 0.9 - focus * 1.5;
  return (
    <group>
      <Pillar />
      {/* main tube (points inward toward the prism table) */}
      <mesh position={[10.0, AXIS_Y, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.95, 0.95, 8.4, 36]} />
        <meshStandardMaterial {...blackMat} />
      </mesh>
      {/* objective lens cell nearest the prism */}
      <mesh position={[6.4, AXIS_Y, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[1.15, 1.15, 1.2, 36]} />
        <meshStandardMaterial {...darkChrome} />
      </mesh>
      <mesh position={[5.85, AXIS_Y, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[1.0, 1.0, 0.12, 36]} />
        <meshPhysicalMaterial
          color="#bfe6ff"
          transmission={0.9}
          thickness={0.4}
          roughness={0.05}
          ior={1.5}
          transparent
        />
      </mesh>
      {/* sliding draw tube carrying the slit */}
      <group position={[ext, 0, 0]}>
        <mesh position={[16.4, AXIS_Y, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.8, 0.8, 5.4, 32]} />
          <meshStandardMaterial color="#b6bcc2" metalness={1} roughness={0.3} />
        </mesh>
        {/* slit head */}
        <mesh position={[19.4, AXIS_Y, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[1.0, 1.0, 1.2, 32]} />
          <meshStandardMaterial {...darkChrome} />
        </mesh>
        <mesh position={[20.05, AXIS_Y, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.98, 0.98, 0.12, 32]} />
          <meshStandardMaterial color="#111" />
        </mesh>
        <mesh position={[20.13, AXIS_Y, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[0.12, 1.2]} />
          <meshBasicMaterial color="#fff8e0" toneMapped={false} />
        </mesh>
        <group position={[18.2, AXIS_Y, 0]} rotation={[0, 0, Math.PI / 2]}>
          <Knob r={1.05} h={0.7} color={highlight ? '#ffe9a8' : '#c8ced3'} />
        </group>
      </group>
      {/* focusing rack knob on the barrel */}
      <group position={[11.2, AXIS_Y - 1.25, 1.2]} rotation={[Math.PI / 2, 0, 0]}>
        <Knob r={0.85} h={0.6} color={highlight ? '#ffe9a8' : '#cdd3d8'} />
      </group>
      <mesh position={[13.4, AXIS_Y, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[1.1, 1.1, 1.4, 32]} />
        <meshStandardMaterial color="#5a5f64" metalness={0.9} roughness={0.4} />
      </mesh>
    </group>
  );
}

export function Telescope({
  focus,
  highlight,
  onGrab,
}: {
  focus: number;
  highlight: boolean;
  onGrab: (e: any) => void;
}) {
  const ext = 0.6 - focus * 1.2;
  return (
    <group
      onPointerDown={onGrab}
      onPointerOver={() => (document.body.style.cursor = 'grab')}
      onPointerOut={() => (document.body.style.cursor = 'auto')}
    >
      <Pillar />
      <mesh position={[10.1, AXIS_Y, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[1.0, 1.0, 8.6, 36]} />
        <meshStandardMaterial {...blackMat} />
      </mesh>
      {/* objective end (faces the prism) */}
      <mesh position={[6.3, AXIS_Y, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[1.2, 1.2, 1.4, 36]} />
        <meshStandardMaterial {...darkChrome} />
      </mesh>
      <mesh position={[5.65, AXIS_Y, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[1.05, 1.05, 0.12, 36]} />
        <meshPhysicalMaterial
          color="#cfe9ff"
          transmission={0.92}
          thickness={0.4}
          roughness={0.05}
          ior={1.5}
          transparent
        />
      </mesh>
      {/* eyepiece draw tube */}
      <group position={[ext, 0, 0]}>
        <mesh position={[15.8, AXIS_Y, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.72, 0.72, 4.2, 32]} />
          <meshStandardMaterial color="#b9bfc5" metalness={1} roughness={0.28} />
        </mesh>
        <mesh position={[18.3, AXIS_Y, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.9, 0.9, 1.6, 32]} />
          <meshStandardMaterial {...blackMat} />
        </mesh>
        <mesh position={[19.15, AXIS_Y, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.62, 0.62, 0.16, 32]} />
          <meshStandardMaterial color="#0b0b0c" />
        </mesh>
        <group position={[16.8, AXIS_Y, 0]} rotation={[0, 0, Math.PI / 2]}>
          <Knob r={0.95} h={0.8} color={highlight ? '#ffe9a8' : '#cdd3d8'} />
        </group>
      </group>
      <group position={[11.0, AXIS_Y - 1.25, -1.2]} rotation={[Math.PI / 2, 0, 0]}>
        <Knob r={0.85} h={0.6} color={highlight ? '#ffe9a8' : '#cdd3d8'} />
      </group>
      <mesh position={[13.4, AXIS_Y, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[1.12, 1.12, 1.4, 32]} />
        <meshStandardMaterial color="#5a5f64" metalness={0.9} roughness={0.4} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* vernier arm that carries the two reading windows                    */
/* ------------------------------------------------------------------ */

export function VernierArm() {
  const tex1 = useMemo(() => makeVernierTexture('Vernier I'), []);
  const tex2 = useMemo(() => makeVernierTexture('Vernier II'), []);
  return (
    <group>
      {[tex1, tex2].map((map, i) => (
        <mesh key={i} position={[0, -0.28, 0]} rotation={[-Math.PI / 2, 0, i * Math.PI - Math.PI / 2]}>
          <ringGeometry args={[6, 8, 80, 1, -2 * Math.PI / 180, 18.5 * Math.PI / 180]} />
          <meshBasicMaterial map={map} />
        </mesh>
      ))}
      {/* the arm ring itself */}
      <mesh position={[0, -0.62, 0]}>
        <cylinderGeometry args={[6.05, 6.05, 0.55, 64]} />
        <meshStandardMaterial color="#44474a" metalness={0.7} roughness={0.45} />
      </mesh>
    </group>
  );
}

export function Bench() {
  return <BaseCasting />;
}
