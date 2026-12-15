// ---------------------------------------------------------------------------
// 2-D geometric optics engine for the prism spectrometer (works in the
// horizontal X-Z plane; "x" = world X, "y" here = world Z)
// ---------------------------------------------------------------------------

export type Vec2 = [number, number];

export const DEG = Math.PI / 180;
export const RAD = 180 / Math.PI;

export const sub = (a: Vec2, b: Vec2): Vec2 => [a[0] - b[0], a[1] - b[1]];
export const add = (a: Vec2, b: Vec2): Vec2 => [a[0] + b[0], a[1] + b[1]];
export const mul = (a: Vec2, s: number): Vec2 => [a[0] * s, a[1] * s];
export const dot = (a: Vec2, b: Vec2) => a[0] * b[0] + a[1] * b[1];
export const len = (a: Vec2) => Math.hypot(a[0], a[1]);
export const norm = (a: Vec2): Vec2 => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l];
};
export const rot = (a: Vec2, angDeg: number): Vec2 => {
  const c = Math.cos(angDeg * DEG);
  const s = Math.sin(angDeg * DEG);
  return [a[0] * c - a[1] * s, a[0] * s + a[1] * c];
};
export const angleOf = (a: Vec2) => Math.atan2(a[1], a[0]) * RAD;
export const dirFromAngle = (deg: number): Vec2 => [
  Math.cos(deg * DEG),
  Math.sin(deg * DEG),
];

/** wrap to (-180, 180] */
export const wrap180 = (d: number) => {
  let a = ((d + 180) % 360 + 360) % 360 - 180;
  if (a === -180) a = 180;
  return a;
};
export const wrap360 = (d: number) => ((d % 360) + 360) % 360;

// Signed travel about the direct beam. Leave 25? for the two objective housings.
export const TELESCOPE_LIMIT = 155;
export const clampTelescope = (angle: number) =>
  Math.max(-TELESCOPE_LIMIT, Math.min(TELESCOPE_LIMIT, angle));

// ---------------------------------------------------------------------------
// Prism geometry
// ---------------------------------------------------------------------------

/**
 * Isosceles prism cross section.  Apex (refracting) angle `A`, side length `L`,
 * centroid at the origin, apex pointing along +Y(local) then rotated by
 * `tableDeg` (the prism-table rotation) about the centre of the table.
 */
export function prismPolygon(A: number, L: number, tableDeg: number): Vec2[] {
  const half = (A / 2) * DEG;
  const d = (2 / 3) * L * Math.cos(half);
  const pts: Vec2[] = [
    [0, d],
    [-L * Math.sin(half), d - L * Math.cos(half)],
    [L * Math.sin(half), d - L * Math.cos(half)],
  ];
  return pts.map((p) => rot(p, tableDeg));
}

type Hit = { t: number; p: Vec2; n: Vec2 };

function intersectPolygon(o: Vec2, dir: Vec2, poly: Vec2[]): Hit | null {
  let best: Hit | null = null;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const e = sub(b, a);
    const denom = dir[0] * -e[1] + dir[1] * e[0]; // cross(dir, e) * -1 style
    const cross = dir[0] * e[1] - dir[1] * e[0];
    if (Math.abs(cross) < 1e-9) continue;
    const diff = sub(a, o);
    const t = (diff[0] * e[1] - diff[1] * e[0]) / cross;
    const u = (diff[0] * dir[1] - diff[1] * dir[0]) / cross;
    if (t > 1e-4 && u >= -1e-6 && u <= 1 + 1e-6) {
      if (!best || t < best.t) {
        // outward normal of an edge of a CCW/CW polygon: pick the one that
        // points away from the polygon centroid
        let n: Vec2 = norm([e[1], -e[0]]);
        const centroid: Vec2 = [
          (poly[0][0] + poly[1][0] + poly[2][0]) / 3,
          (poly[0][1] + poly[1][1] + poly[2][1]) / 3,
        ];
        const mid: Vec2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        if (dot(n, sub(mid, centroid)) < 0) n = mul(n, -1);
        best = { t, p: add(o, mul(dir, t)), n };
      }
    }
    void denom;
  }
  return best;
}

function refract(d: Vec2, n: Vec2, eta: number): Vec2 | null {
  const c = -dot(n, d);
  const k = 1 - eta * eta * (1 - c * c);
  if (k < 0) return null; // total internal reflection
  return norm(add(mul(d, eta), mul(n, eta * c - Math.sqrt(k))));
}

const reflect = (d: Vec2, n: Vec2): Vec2 => sub(d, mul(n, 2 * dot(d, n)));

/** Sample a parallel incident ray inside each illuminated apex face. */
export function faceReflections(poly: Vec2[], halfWidth: number) {
  const apex = poly[0];
  const incoming: Vec2 = [1, 0];
  return [1, 2].flatMap((face) => {
    const y = poly[face][1];
    const low = Math.max(-halfWidth, Math.min(apex[1], y));
    const high = Math.min(halfWidth, Math.max(apex[1], y));
    if (high - low < 1e-6) return [];
    const offset = (low + high) / 2;
    // The polygon is counterclockwise. Face 2 runs back toward the apex.
    const edge = sub(poly[face], apex);
    const normal = norm(mul([edge[1], -edge[0]], face === 1 ? 1 : -1));
    if (dot(normal, incoming) >= 0) return [];
    const point = add(apex, mul(edge, (offset - apex[1]) / edge[1]));
    const dir = reflect(incoming, normal);
    return [{ face, point, dir, angle: angleOf(dir) }];
  });
}

export type TraceResult = {
  points: Vec2[];
  dir: Vec2;
  /** true when the ray never escaped (trapped by TIR) */
  trapped: boolean;
  tir: boolean;
  entered: boolean;
  /** angle of incidence / emergence at the two refracting faces (deg) */
  i1: number;
  i2: number;
  deviation: number;
};

/**
 * Trace a ray through a convex glass polygon.
 */
export function traceRay(
  origin: Vec2,
  dir0: Vec2,
  poly: Vec2[] | null,
  nPrism: number,
  nMedium: number,
  farLength = 60,
): TraceResult {
  const points: Vec2[] = [origin];
  let p = origin;
  let d = norm(dir0);
  let inside = false;
  let tir = false;
  let entered = false;
  let i1 = 0;
  let i2 = 0;

  if (poly) {
    for (let bounce = 0; bounce < 8; bounce++) {
      const hit = intersectPolygon(p, d, poly);
      if (!hit) break;
      points.push(hit.p);
      let n = hit.n;
      if (dot(n, d) > 0) n = mul(n, -1); // face the incoming ray
      const n1 = inside ? nPrism : nMedium;
      const n2 = inside ? nMedium : nPrism;
      const inc = Math.acos(Math.min(1, Math.abs(dot(n, d)))) * RAD;
      const refr = refract(d, n, n1 / n2);
      if (!refr) {
        tir = true;
        d = reflect(d, n);
      } else {
        if (!inside) {
          i1 = inc;
          entered = true;
        } else {
          i2 = Math.asin(Math.min(1, (nPrism / nMedium) * Math.sin(inc * DEG))) * RAD;
          i2 = inc;
        }
        d = refr;
        inside = !inside;
      }
      p = hit.p;
      if (!inside && entered) break; // emerged
    }
  }

  const trapped = inside;
  points.push(add(p, mul(d, farLength)));
  const deviation = wrap180(angleOf(d) - angleOf(norm(dir0)));
  return { points, dir: d, trapped, tir, entered, i1, i2, deviation };
}

// ---------------------------------------------------------------------------
// Dispersion
// ---------------------------------------------------------------------------

/** Cauchy style dispersion around the sodium-D line. */
export function indexAt(nD: number, lambdaNm: number, dispersion = 1) {
  const um = lambdaNm / 1000;
  const B = 0.0125 * dispersion * ((nD - 1) / 0.517);
  return nD + B * (1 / (um * um) - 1 / (0.5893 * 0.5893));
}

export type Line = { nm: number; name: string; intensity: number };

export const SOURCES: Record<string, { label: string; lines: Line[] }> = {
  sodium: {
    label: 'Sodium lamp (Na)',
    lines: [{ nm: 589.3, name: 'D', intensity: 1 }],
  },
  mercury: {
    label: 'Mercury lamp (Hg)',
    lines: [
      { nm: 404.7, name: 'violet', intensity: 0.55 },
      { nm: 435.8, name: 'blue', intensity: 0.9 },
      { nm: 491.6, name: 'blue-green', intensity: 0.4 },
      { nm: 546.1, name: 'green', intensity: 1 },
      { nm: 577.0, name: 'yellow-1', intensity: 0.8 },
      { nm: 579.1, name: 'yellow-2', intensity: 0.8 },
      { nm: 623.4, name: 'red', intensity: 0.5 },
    ],
  },
  hydrogen: {
    label: 'Hydrogen lamp (H)',
    lines: [
      { nm: 410.2, name: 'Hδ', intensity: 0.35 },
      { nm: 434.0, name: 'Hγ', intensity: 0.5 },
      { nm: 486.1, name: 'Hβ', intensity: 0.8 },
      { nm: 656.3, name: 'Hα', intensity: 1 },
    ],
  },
  white: {
    label: 'White light',
    lines: [
      { nm: 400, name: '', intensity: 0.6 },
      { nm: 430, name: '', intensity: 0.8 },
      { nm: 460, name: '', intensity: 0.9 },
      { nm: 490, name: '', intensity: 1 },
      { nm: 520, name: '', intensity: 1 },
      { nm: 550, name: '', intensity: 1 },
      { nm: 580, name: '', intensity: 1 },
      { nm: 610, name: '', intensity: 0.95 },
      { nm: 640, name: '', intensity: 0.8 },
      { nm: 680, name: '', intensity: 0.6 },
    ],
  },
};

/** Approximate visible-wavelength -> sRGB. */
export function wavelengthToRGB(nm: number): [number, number, number] {
  let r = 0,
    g = 0,
    b = 0;
  if (nm >= 380 && nm < 440) {
    r = -(nm - 440) / 60;
    b = 1;
  } else if (nm < 490) {
    g = (nm - 440) / 50;
    b = 1;
  } else if (nm < 510) {
    g = 1;
    b = -(nm - 510) / 20;
  } else if (nm < 580) {
    r = (nm - 510) / 70;
    g = 1;
  } else if (nm < 645) {
    r = 1;
    g = -(nm - 645) / 65;
  } else if (nm <= 780) {
    r = 1;
  }
  let f = 1;
  if (nm < 420) f = 0.3 + (0.7 * (nm - 380)) / 40;
  else if (nm > 700) f = 0.3 + (0.7 * (780 - nm)) / 80;
  const gamma = (v: number) => Math.pow(Math.max(0, v) * f, 0.8);
  return [gamma(r), gamma(g), gamma(b)];
}

export const rgbCss = (nm: number, boost = 1) => {
  const [r, g, b] = wavelengthToRGB(nm);
  const c = (v: number) => Math.round(Math.min(255, v * 255 * boost));
  return `rgb(${c(r)},${c(g)},${c(b)})`;
};

// ---------------------------------------------------------------------------
// Handy analytic results
// ---------------------------------------------------------------------------

/** Deviation produced by a prism for a given angle of incidence. */
export function deviationFor(A: number, i: number, nRel: number) {
  const r1 = Math.asin(Math.sin(i * DEG) / nRel) * RAD;
  const r2 = A - r1;
  const s = nRel * Math.sin(r2 * DEG);
  if (Math.abs(s) > 1) return null;
  const e = Math.asin(s) * RAD;
  return i + e - A;
}

export const minDeviation = (A: number, nRel: number) =>
  2 * Math.asin(nRel * Math.sin((A / 2) * DEG)) * RAD - A;

export const indexFromMinDev = (A: number, Dm: number) =>
  Math.sin(((A + Dm) / 2) * DEG) / Math.sin((A / 2) * DEG);

/** Vernier readout: 30 vernier divisions, main scale in half degrees. */
export function vernierReading(angleDeg: number) {
  const minutes = Math.round(wrap360(angleDeg) * 60) % (360 * 60);
  const msd = Math.floor(minutes / 30) / 2;
  const vsd = minutes % 30;
  const total = msd + vsd / 60;
  return {
    msd,
    vsd,
    total,
    text: `${msd.toFixed(1)}° + ${vsd}′ = ${Math.floor(total)}° ${Math.round(
      (total - Math.floor(total)) * 60,
    )}′`,
  };
}
