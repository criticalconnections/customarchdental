/**
 * Tiny "technical sketch" renderer for SVG: hand-drawn wobble, Catmull-Rom smoothing,
 * hatching, construction lines, dimensions and labels.
 *
 * mode "class": elements carry role classes (sk-ink, sk-hatch, …) styled by the site's CSS;
 *               strokes that should draw themselves in also carry sk-draw, pathLength="1"
 *               and a stagger index in --i.
 * mode "inline": presentation attributes are inlined (standalone files, e.g. for the design canvas).
 */
export function makeSketch({ mode = "class", palette = LIGHT, prefix = "sk", seed = 1, iScale = 1 } = {}) {
  let n = 0, clipN = 0, s = seed >>> 0 || 1;
  const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  const f = (v) => (+v).toFixed(1);
  const ROLES = {
    ink:          { fill: "none", stroke: palette.ink, "stroke-width": 1.4, "stroke-linecap": "round", "stroke-linejoin": "round" },
    ink2:         { fill: "none", stroke: palette.ink, "stroke-width": 0.9, "stroke-linecap": "round", "stroke-linejoin": "round", opacity: 0.55 },
    hatch:        { fill: "none", stroke: palette.ink, "stroke-width": 0.7, "stroke-linecap": "round", opacity: palette.hatchOpacity ?? 0.4 },
    construction: { fill: "none", stroke: palette.accent, "stroke-width": 0.8, "stroke-dasharray": "3 4", opacity: 0.9 },
    dimline:      { fill: "none", stroke: palette.accent, "stroke-width": 0.8, opacity: 0.9 },
    accent:       { fill: "none", stroke: palette.accent, "stroke-width": 1.3, "stroke-linecap": "round", "stroke-linejoin": "round" },
    soft:         { fill: palette.soft, stroke: "none", opacity: 0.9 },
    dot:          { fill: palette.accent, stroke: "none" },
    label:        { fill: palette.label, "font-family": "Manrope, Inter, sans-serif", "font-size": 9, "font-weight": 600, "letter-spacing": 1.4 },
  };
  const cls = (role, extraClass) => [extraClass, `sk-${role}`, prefix !== "sk" ? `${prefix}-${role}` : null].filter(Boolean).join(" ");
  const attrs = (role, extra = {}, extraClass) => {
    const out = [];
    if (mode === "class") out.push(`class="${cls(role, extraClass)}"`);
    else for (const [k, v] of Object.entries(ROLES[role] || {})) out.push(`${k}="${v}"`);
    for (const [k, v] of Object.entries(extra)) if (v !== undefined && v !== null) out.push(`${k}="${v}"`);
    return out.join(" ");
  };
  /** Stroke element that draws itself in (pathLength=1 + stagger index). */
  const draw = (d, role = "ink", extra = {}) => `<path d="${d}" pathLength="1" ${attrs(role, { style: mode === "class" ? `--i:${Math.round(n++ * iScale)}` : undefined, ...extra }, "sk-draw")}/>`;
  const shape = (d, role, extra = {}) => `<path d="${d}" ${attrs(role, extra)}/>`;

  /** Hand-drawn wobble: low-frequency displacement along a polyline. */
  const wobble = (pts, amp = 1.2) => {
    const p1 = rnd() * 6.28, p2 = rnd() * 6.28, k1 = 0.08 + rnd() * 0.06, k2 = 0.21 + rnd() * 0.1;
    return pts.map(([x, y], i) => [x + amp * (Math.sin(i * k1 + p1) * 0.7 + Math.sin(i * k2 + p2) * 0.3), y + amp * (Math.cos(i * k1 + p2) * 0.7 + Math.cos(i * k2 + p1) * 0.3)]);
  };
  const toD = (pts, close = false) => "M " + pts.map(([x, y]) => `${f(x)} ${f(y)}`).join(" L ") + (close ? " Z" : "");
  /** Catmull-Rom → cubic Bézier path through the points. */
  const smooth = (pts, close = false, tension = 0.5) => {
    const P = close ? [pts[pts.length - 1], ...pts, pts[0], pts[1]] : [pts[0], ...pts, pts[pts.length - 1]];
    let d = `M ${f(P[1][0])} ${f(P[1][1])}`;
    for (let i = 1; i < P.length - 2; i++) {
      const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]];
      const c1 = [p1[0] + (p2[0] - p0[0]) * tension / 3, p1[1] + (p2[1] - p0[1]) * tension / 3];
      const c2 = [p2[0] - (p3[0] - p1[0]) * tension / 3, p2[1] - (p3[1] - p1[1]) * tension / 3];
      d += ` C ${f(c1[0])} ${f(c1[1])}, ${f(c2[0])} ${f(c2[1])}, ${f(p2[0])} ${f(p2[1])}`;
    }
    return d + (close ? " Z" : "");
  };
  /** Resample a polyline so the wobble has enough points to look organic. */
  const densify = (pts, step = 6, close = false) => {
    const src = close ? [...pts, pts[0]] : pts; const out = [];
    for (let i = 0; i < src.length - 1; i++) {
      const [a, b] = [src[i], src[i + 1]]; const len = Math.hypot(b[0] - a[0], b[1] - a[1]); const k = Math.max(1, Math.round(len / step));
      for (let j = 0; j < k; j++) out.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]);
    }
    if (!close) out.push(src[src.length - 1]);
    return out;
  };
  /** Sketched outline: smoothed through wobbled, densified points; optional second, fainter pass. */
  const outline = (pts, { role = "ink", close = false, amp = 1.1, double = true } = {}) => {
    let out = draw(smooth(wobble(densify(pts, 7, close), amp), close), role);
    if (double) out += draw(smooth(wobble(densify(pts, 9, close), amp * 1.6), close), "ink2");
    return out;
  };
  /** Polyline from measured points (no smoothing): a light wobble keeps the hand, the geometry stays true. */
  const stroke = (pts, { role = "ink", amp = 0.35, double = false, close = false } = {}) => {
    let out = draw(toD(wobble(pts, amp), close), role);
    if (double) out += draw(toD(wobble(pts, amp * 1.8), close), "ink2");
    return out;
  };
  const line = (x1, y1, x2, y2, role = "ink", amp = 0.8) => draw(toD(wobble(densify([[x1, y1], [x2, y2]], 8), amp)), role);
  /** Parallel hatching clipped to a polygon. */
  const hatch = (poly, { angle = 45, spacing = 6, role = "hatch" } = {}) => {
    const id = `${prefix}-c${clipN++}`;
    const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const R = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2 + 4;
    const a = (angle * Math.PI) / 180, dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx;
    let lines = "";
    for (let t = -R; t <= R; t += spacing) {
      const mx = cx + nx * t, my = cy + ny * t;
      lines += `M ${f(mx - dx * R)} ${f(my - dy * R)} L ${f(mx + dx * R)} ${f(my + dy * R)} `;
    }
    return `<clipPath id="${id}"><path d="${toD(poly, true)}"/></clipPath><g clip-path="url(#${id})">${shape(lines.trim(), role)}</g>`;
  };
  const text = (x, y, str, { anchor = "start", role = "label" } = {}) => `<text x="${f(x)}" y="${f(y)}" text-anchor="${anchor}" ${attrs(role)}>${str}</text>`;
  /** Dimension line with end ticks and a label beside it. */
  const dim = (x1, y1, x2, y2, label, { side = 1, anchor = "middle", off = 12 } = {}) => {
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
    const tick = (x, y) => `M ${f(x + nx * 5)} ${f(y + ny * 5)} L ${f(x - nx * 5)} ${f(y - ny * 5)}`;
    return shape(`M ${f(x1)} ${f(y1)} L ${f(x2)} ${f(y2)} ${tick(x1, y1)} ${tick(x2, y2)}`, "dimline") + text(mx + nx * off * side, my + ny * off * side + 3, label, { anchor });
  };
  /** Leader line from a feature to a labelled dot. */
  const callout = (x, y, tx, ty, label, { anchor = "start" } = {}) => shape(`M ${f(x)} ${f(y)} L ${f(tx)} ${f(ty)}`, "dimline") + `<circle cx="${f(tx)}" cy="${f(ty)}" r="2.2" ${attrs("dot")}/>` + text(tx + (anchor === "end" ? -7 : anchor === "middle" ? 0 : 7), ty + (anchor === "middle" ? -8 : 3), label, { anchor });
  const soft = (pts) => shape(smooth(densify(pts, 8, true), true), "soft");
  return { f, rnd, draw, shape, wobble, toD, smooth, densify, outline, stroke, line, hatch, text, dim, callout, soft, attrs, palette, mode };
}

export const LIGHT = { ink: "#00205B", accent: "#3870B8", soft: "#e6eef9", label: "rgba(0,32,91,.55)", hatchOpacity: 0.4 };
export const DARK = { ink: "rgba(255,255,255,.82)", accent: "#7FA8E0", soft: "rgba(127,168,224,.14)", label: "rgba(255,255,255,.72)", hatchOpacity: 0.32 };
