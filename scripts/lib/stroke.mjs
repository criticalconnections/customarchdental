/**
 * Tapered (variable-width) stroke → filled SVG path.
 * Used for the logo arch and the hero arch so both share the same calligraphic feel.
 */

/** Centerline points → closed path whose width varies along the curve. */
export function taperedPath(points, widthAt, { clipBelowY = null, decimals = 1 } = {}) {
  const n = points.length;
  const outer = [], inner = [];
  for (let i = 0; i < n; i++) {
    const p = points[i];
    const a = points[Math.max(0, i - 1)], b = points[Math.min(n - 1, i + 1)];
    let tx = b.x - a.x, ty = b.y - a.y;
    const len = Math.hypot(tx, ty) || 1; tx /= len; ty /= len;
    const nx = -ty, ny = tx;
    const w = widthAt(i / (n - 1), p) / 2;
    outer.push({ x: p.x + nx * w, y: p.y + ny * w });
    inner.push({ x: p.x - nx * w, y: p.y - ny * w });
  }
  let o = outer, k = inner;
  if (clipBelowY != null) { o = clipPolyline(outer, clipBelowY); k = clipPolyline(inner, clipBelowY); }
  const f = (v) => +v.toFixed(decimals);
  const seg = (pts) => pts.map((p) => `${f(p.x)} ${f(p.y)}`).join(" L ");
  return `M ${seg(o)} L ${seg([...k].reverse())} Z`;
}

/** Keep the part of the polyline with y <= yMax, interpolating the crossing points. */
function clipPolyline(pts, yMax) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], prev = pts[i - 1];
    if (prev && (prev.y > yMax) !== (p.y > yMax)) {
      const t = (yMax - prev.y) / (p.y - prev.y);
      out.push({ x: prev.x + (p.x - prev.x) * t, y: yMax });
    }
    if (p.y <= yMax) out.push(p);
  }
  return out;
}

/** Sample a function x → {x,y} over [u0,u1] into `steps` points. */
export function sample(fn, u0, u1, steps) {
  const pts = [];
  for (let i = 0; i <= steps; i++) pts.push(fn(u0 + ((u1 - u0) * i) / steps));
  return pts;
}

/** Cubic Bézier helpers (arc-length parametrised sampling). */
export function cubic(p0, p1, p2, p3) {
  const at = (t) => {
    const u = 1 - t;
    return {
      x: u*u*u*p0[0] + 3*u*u*t*p1[0] + 3*u*t*t*p2[0] + t*t*t*p3[0],
      y: u*u*u*p0[1] + 3*u*u*t*p1[1] + 3*u*t*t*p2[1] + t*t*t*p3[1],
    };
  };
  const tangent = (t) => {
    const u = 1 - t;
    return [
      3*u*u*(p1[0]-p0[0]) + 6*u*t*(p2[0]-p1[0]) + 3*t*t*(p3[0]-p2[0]),
      3*u*u*(p1[1]-p0[1]) + 6*u*t*(p2[1]-p1[1]) + 3*t*t*(p3[1]-p2[1]),
    ];
  };
  const N = 2000, lens = [0];
  let prev = at(0);
  for (let i = 1; i <= N; i++) { const p = at(i / N); lens.push(lens[i-1] + Math.hypot(p.x-prev.x, p.y-prev.y)); prev = p; }
  const total = lens[N];
  const tAtLength = (s) => { let lo = 0, hi = N; while (lo < hi) { const m = (lo+hi) >> 1; lens[m] < s ? lo = m+1 : hi = m; } return lo / N; };
  return { at, tangent, total, tAtLength, d: `M ${p0.join(" ")} C ${p1.join(" ")}, ${p2.join(" ")}, ${p3.join(" ")}` };
}
