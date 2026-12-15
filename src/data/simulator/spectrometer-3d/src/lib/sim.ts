import {
  type Vec2,
  type TraceResult,
  DEG,
  RAD,
  angleOf,
  add,
  mul,
  faceReflections,
  indexAt,
  prismPolygon,
  rot,
  SOURCES,
  traceRay,
  wrap180,
} from './optics';

export type SimState = {
  telescope: number; // deg, position of telescope on the graduated circle
  vernier: number; // deg, carries the prism table
  table: number; // deg, prism-table rotation
  collFocus: number; // 0..1
  teleFocus: number; // 0..1
  slit: number; // 0.05 .. 1 (mm)
  prismOn: boolean;
  nPrism: number;
  nMedium: number;
  apex: number; // refracting angle (deg)
  dispersion: number;
  source: keyof typeof SOURCES;
  lampOn: boolean;
  showRays: boolean;
  showBeamCone: boolean;
};

export const PRISM_SIDE = 5.4;
export const BEAM_START = 21;
export const BEAM_HALF = 0.8;
export const FOV = 4.2; // telescope field of view (deg)

export type RayGroup = {
  nm: number;
  n: number;
  intensity: number;
  paths: Vec2[][]; // polylines (centre first)
  emergent: number | null; // direction angle of emerging ray, deg
  ok: boolean;
  tir: boolean;
};

export type SimResult = {
  reflections: { face: number; angle: number; path: Vec2[] }[];
  separation: number | null;
  groups: RayGroup[];
  poly: Vec2[] | null;
  /** deviation of the reference (mid) line, deg (positive number) */
  deviation: number | null;
  incidence: number | null;
  tirAll: boolean;
  refNm: number;
};

const IN_DIR: Vec2 = [1, 0];
const CLIP_R = 20.5;

/** keep the drawn polyline inside a circle of radius R around the axis */
function clipToCircle(pts: Vec2[], R: number): Vec2[] {
  const out: Vec2[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = out[out.length - 1];
    const b = pts[i];
    if (Math.hypot(b[0], b[1]) <= R) {
      out.push(b);
      continue;
    }
    // solve |a + t(b-a)| = R  for the first t in (0,1]
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const A = dx * dx + dy * dy;
    const B = 2 * (a[0] * dx + a[1] * dy);
    const C = a[0] * a[0] + a[1] * a[1] - R * R;
    const disc = B * B - 4 * A * C;
    if (disc < 0 || A === 0) break;
    const t = (-B + Math.sqrt(disc)) / (2 * A);
    const tc = Math.max(0, Math.min(1, t));
    out.push([a[0] + dx * tc, a[1] + dy * tc]);
    break;
  }
  return out;
}

export function computeSim(s: SimState): SimResult {
  const poly = s.prismOn ? prismPolygon(s.apex, PRISM_SIDE, s.table) : null;
  const reflections = poly && s.lampOn && s.nPrism !== s.nMedium
    ? faceReflections(poly, BEAM_HALF).map(({ face, angle, point, dir }) => ({
        face, angle,
        path: clipToCircle([[-BEAM_START, point[1]], point, add(point, mul(dir, 70))], CLIP_R),
      }))
    : [];
  const separation = reflections.length === 2
    ? Math.abs(wrap180(reflections[0].angle - reflections[1].angle))
    : null;
  // At the vertex there is no unique surface normal for the central ray.
  // Show only the two face reflections in the aligned measurement position.
  const atApex = poly !== null && Math.abs(wrap180(s.table - 90)) < 1e-7;
  const lines = SOURCES[s.source].lines;
  const div = (1 - s.collFocus) * 3.2; // beam divergence when badly focused

  const groups: RayGroup[] = lines.map((l) => {
    const n = indexAt(s.nPrism, l.nm, s.dispersion);
    const offsets = s.showBeamCone ? [0, -BEAM_HALF, BEAM_HALF] : [0];
    const paths: Vec2[][] = [];
    let emergent: number | null = null;
    let ok = false;
    let tir = false;
    if (atApex) return { nm: l.nm, n, intensity: l.intensity, paths, emergent, ok, tir };
    offsets.forEach((off, idx) => {
      const origin: Vec2 = [-BEAM_START, off];
      const dir = rot(IN_DIR, (off / BEAM_HALF) * div);
      const r: TraceResult = traceRay(origin, dir, poly, n, s.nMedium, 70);
      paths.push(clipToCircle(r.points, CLIP_R));
      if (idx === 0) {
        ok = !r.trapped;
        tir = r.tir;
        emergent = r.trapped ? null : angleOf(r.dir);
      }
    });
    return { nm: l.nm, n, intensity: l.intensity, paths, emergent, ok, tir };
  });

  const mid = groups[Math.floor(groups.length / 2)];
  const deviation =
    !poly || mid.emergent === null ? null : Math.abs(wrap180(mid.emergent));

  // angle of incidence on the first face for the reference ray
  let incidence: number | null = null;
  if (poly && !atApex) {
    const r = traceRay([-BEAM_START, 0], IN_DIR, poly, mid.n, s.nMedium, 55);
    if (r.entered) incidence = r.i1;
  }

  return {
    reflections,
    separation,
    groups,
    poly,
    deviation,
    incidence,
    tirAll: !atApex && groups.every((g) => !g.ok || g.tir),
    refNm: mid.nm,
  };
}

/** brute-force search of the table angle that gives minimum deviation */
export function findMinDeviationAngle(s: SimState) {
  const lines = SOURCES[s.source].lines;
  const nm = lines[Math.floor(lines.length / 2)].nm;
  const n = indexAt(s.nPrism, nm, s.dispersion);
  let best = { angle: s.table, dev: Infinity };
  const test = (t: number) => {
    const poly = prismPolygon(s.apex, PRISM_SIDE, t);
    const r = traceRay([-BEAM_START, 0], IN_DIR, poly, n, s.nMedium, 55);
    if (!r.entered || r.trapped || r.tir) return;
    const d = Math.abs(wrap180(angleOf(r.dir)));
    if (d > 0.5 && d < best.dev) best = { angle: t, dev: d };
  };
  for (let t = -180; t < 180; t += 0.5) test(t);
  const a0 = best.angle;
  for (let t = a0 - 1; t <= a0 + 1; t += 0.02) test(t);
  return best;
}

/** angular position (on the circle) at which the telescope must sit */
export const telescopeAngleFor = (emergentDeg: number) => emergentDeg;

/** spectral line positions inside the eyepiece field, -1 .. 1 */
export function eyepieceLines(sim: SimResult, telescope: number) {
  const reflected = sim.reflections.map(({ angle, face }) => ({
    face, x: wrap180(angle - telescope) / (FOV / 2),
  }));
  const transmitted = sim.groups
    .filter((g) => g.ok && g.emergent !== null)
    .map((g) => ({
      nm: g.nm,
      intensity: g.intensity,
      x: wrap180(g.emergent! - telescope) / (FOV / 2),
    }));
  return [...reflected, ...transmitted].filter((l) => Math.abs(l.x) < 1.6);
}

export const toRad = (d: number) => d * DEG;
export const toDeg = (r: number) => r * RAD;
