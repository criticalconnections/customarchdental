/**
 * Mesh → sketch lines. Reads an STL, renders a view into depth/normal buffers (software, no GPU),
 * extracts silhouettes, occluding contours and creases in image space, thins and traces them into
 * polylines, and can cut exact plane sections. Output is in view millimetres, ready for the sketch renderer.
 */
import { readFileSync } from "node:fs";

// ------------------------------------------------------------------ STL
export function readSTL(file) {
  const buf = readFileSync(file);
  const head = buf.subarray(0, 80).toString("latin1");
  const looksAscii = head.trimStart().startsWith("solid") && /facet\s+normal/.test(buf.subarray(0, 4000).toString("latin1"));
  let pos;
  if (!looksAscii) {
    const n = buf.readUInt32LE(80); pos = new Float32Array(n * 9);
    for (let i = 0, o = 84; i < n; i++, o += 50) for (let k = 0; k < 9; k++) pos[i * 9 + k] = buf.readFloatLE(o + 12 + k * 4);
  } else {
    const re = /vertex\s+([-\d.eE+]+)\s+([-\d.eE+]+)\s+([-\d.eE+]+)/g, v = []; let m; const txt = buf.toString("latin1");
    while ((m = re.exec(txt))) v.push(+m[1], +m[2], +m[3]);
    pos = Float32Array.from(v);
  }
  return weld(pos, head.replace(/\0+$/, ""));
}
/** Merge coincident vertices so we get shared-vertex normals (smooth shading) and edge adjacency. */
function weld(pos, header) {
  const nTri = pos.length / 9, q = 1e3; const map = new Map(); const verts = []; const idx = new Uint32Array(nTri * 3);
  for (let i = 0; i < nTri * 3; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    const key = `${Math.round(x * q)},${Math.round(y * q)},${Math.round(z * q)}`;
    let id = map.get(key); if (id === undefined) { id = verts.length / 3; map.set(key, id); verts.push(x, y, z); }
    idx[i] = id;
  }
  const V = Float32Array.from(verts), nV = V.length / 3, N = new Float32Array(nV * 3), FN = new Float32Array(nTri * 3);
  for (let t = 0; t < nTri; t++) {
    const a = idx[t * 3] * 3, b = idx[t * 3 + 1] * 3, c = idx[t * 3 + 2] * 3;
    const ax = V[b] - V[a], ay = V[b + 1] - V[a + 1], az = V[b + 2] - V[a + 2], bx = V[c] - V[a], by = V[c + 1] - V[a + 1], bz = V[c + 2] - V[a + 2];
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; // area-weighted
    FN[t * 3] = nx; FN[t * 3 + 1] = ny; FN[t * 3 + 2] = nz;
    for (const v of [a, b, c]) { N[v] += nx; N[v + 1] += ny; N[v + 2] += nz; }
  }
  for (let v = 0; v < nV; v++) { const l = Math.hypot(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]) || 1; N[v * 3] /= l; N[v * 3 + 1] /= l; N[v * 3 + 2] /= l; }
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let v = 0; v < nV; v++) for (let k = 0; k < 3; k++) { const x = V[v * 3 + k]; if (x < min[k]) min[k] = x; if (x > max[k]) max[k] = x; }
  return { V, N, FN, idx, nTri, nV, min, max, header };
}

// ------------------------------------------------------------------ views
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
/** A view is an orthographic camera: `right` and `up` in model space; the viewer sits on up × right. */
export function makeView(right, up) { right = norm(right); up = norm(up); const fwd = norm(cross(up, right)); return { right, up, fwd }; }
export const VIEWS = {
  // exocad convention: Z up, anterior towards -X for this design; the viewer is on the fwd side
  frontal:  makeView([0, 1, 0], [0, 0, 1]),     // facial elevation, viewer at -X
  occlusal: makeView([0, -1, 0], [-1, 0, 0]),   // plan from above (+Z), anterior at the top
  intaglio: makeView([0, 1, 0], [-1, 0, 0]),    // plan from below (-Z), anterior at the top
  lateral:  makeView([-1, 0, 0], [0, 0, 1]),    // viewer at -Y… the patient's side
};
const dot3 = (a, x, y, z) => a[0] * x + a[1] * y + a[2] * z;

/** Rasterise depth (mm towards viewer) and interpolated normals (view space) for a view. */
export function raster(mesh, view, { pxPerMm = 30, pad = 2 } = {}) {
  const { V, N, idx, nTri } = mesh; const { right, up, fwd } = view;
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (let v = 0; v < mesh.nV; v++) { const u = dot3(right, V[v * 3], V[v * 3 + 1], V[v * 3 + 2]), w = dot3(up, V[v * 3], V[v * 3 + 1], V[v * 3 + 2]); if (u < u0) u0 = u; if (u > u1) u1 = u; if (w < v0) v0 = w; if (w > v1) v1 = w; }
  u0 -= pad; u1 += pad; v0 -= pad; v1 += pad;
  const W = Math.ceil((u1 - u0) * pxPerMm), H = Math.ceil((v1 - v0) * pxPerMm);
  const depth = new Float32Array(W * H).fill(-Infinity), nrm = new Float32Array(W * H * 3);
  const P = new Float32Array(mesh.nV * 3), NV = new Float32Array(mesh.nV * 3);
  for (let v = 0; v < mesh.nV; v++) {
    const x = V[v * 3], y = V[v * 3 + 1], z = V[v * 3 + 2];
    P[v * 3] = (dot3(right, x, y, z) - u0) * pxPerMm; P[v * 3 + 1] = (v1 - dot3(up, x, y, z)) * pxPerMm; P[v * 3 + 2] = dot3(fwd, x, y, z);
    NV[v * 3] = dot3(right, N[v * 3], N[v * 3 + 1], N[v * 3 + 2]); NV[v * 3 + 1] = dot3(up, N[v * 3], N[v * 3 + 1], N[v * 3 + 2]); NV[v * 3 + 2] = dot3(fwd, N[v * 3], N[v * 3 + 1], N[v * 3 + 2]);
  }
  for (let t = 0; t < nTri; t++) {
    const ia = idx[t * 3], ib = idx[t * 3 + 1], ic = idx[t * 3 + 2];
    const ax = P[ia * 3], ay = P[ia * 3 + 1], bx = P[ib * 3], by = P[ib * 3 + 1], cx = P[ic * 3], cy = P[ic * 3 + 1];
    const det = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(det) < 1e-12) continue;
    const xmin = Math.max(0, Math.floor(Math.min(ax, bx, cx))), xmax = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx)));
    const ymin = Math.max(0, Math.floor(Math.min(ay, by, cy))), ymax = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy)));
    for (let y = ymin; y <= ymax; y++) for (let x = xmin; x <= xmax; x++) {
      const px = x + 0.5, py = y + 0.5;
      const l0 = ((bx - px) * (cy - py) - (cx - px) * (by - py)) / det, l1 = ((cx - px) * (ay - py) - (ax - px) * (cy - py)) / det, l2 = 1 - l0 - l1;
      if (l0 < -1e-4 || l1 < -1e-4 || l2 < -1e-4) continue;
      const d = l0 * P[ia * 3 + 2] + l1 * P[ib * 3 + 2] + l2 * P[ic * 3 + 2]; const k = y * W + x;
      if (d > depth[k]) { depth[k] = d; for (let c = 0; c < 3; c++) nrm[k * 3 + c] = l0 * NV[ia * 3 + c] + l1 * NV[ib * 3 + c] + l2 * NV[ic * 3 + c]; }
    }
  }
  return { W, H, depth, nrm, pxPerMm, u0, v1, view, toMm: (x, y) => [u0 + x / pxPerMm, v1 - y / pxPerMm] };
}

// ------------------------------------------------------------------ line extraction (image space)
/** Separable box blur (run twice ≈ Gaussian) that ignores background pixels. */
function blurDepth(depth, W, H, radius = 1) {
  const pass = (src, dx, dy) => { const out = new Float32Array(W * H).fill(-Infinity); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = y * W + x; if (src[k] === -Infinity) continue; let s = 0, n = 0; for (let i = -radius; i <= radius; i++) { const xx = x + i * dx, yy = y + i * dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const v = src[yy * W + xx]; if (v !== -Infinity) { s += v; n++; } } out[k] = s / n; } return out; };
  let d = pass(depth, 1, 0); d = pass(d, 0, 1); d = pass(d, 1, 0); d = pass(d, 0, 1); return d;
}
/**
 * Marks edge pixels: kind 1 = silhouette / occluding contour (depth step towards the viewer),
 * kind 2 = valley crease (concave curvature of the depth map, or a sharp normal change over a short baseline).
 */
export function edgePixels(r, { depthStep = 0.35, creaseDeg = 30, baselinePx = 3, valleyMm = 0.02, grazing = 0.08 } = {}) {
  const { W, H, depth, nrm } = r; const out = new Uint8Array(W * H); const cosT = Math.cos((creaseDeg * Math.PI) / 180);
  const sm = blurDepth(depth, W, H, 1); const s = baselinePx;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const k = y * W + x; const d = depth[k]; if (d === -Infinity) continue;
    let sil = false;
    for (const nb of [k - 1, k + 1, k - W, k + W]) { const dn = depth[nb]; if (dn === -Infinity || d - dn > depthStep) { sil = true; break; } }
    if (sil) { out[k] = 1; continue; }
    if (nrm[k * 3 + 2] <= grazing || x < s || y < s || x >= W - s || y >= H - s) continue;
    // concave valley: neighbours along both axes are nearer than the centre
    const L = [sm[k - s], sm[k + s], sm[k - s * W], sm[k + s * W]]; if (L.some((v) => v === -Infinity)) continue;
    const lap = (L[0] + L[1] + L[2] + L[3]) / 4 - sm[k];
    let crease = lap > valleyMm;
    if (!crease) { // sharp normal change across the baseline
      const a = (k - s) * 3, b = (k + s) * 3, c = (k - s * W) * 3, e = (k + s * W) * 3;
      const cx = nrm[a] * nrm[b] + nrm[a + 1] * nrm[b + 1] + nrm[a + 2] * nrm[b + 2], cy = nrm[c] * nrm[e] + nrm[c + 1] * nrm[e + 1] + nrm[c + 2] * nrm[e + 2];
      crease = cx < cosT || cy < cosT;
    }
    if (crease) out[k] = 2;
  }
  return out;
}
/** Zhang–Suen thinning of a binary mask. */
export function thin(mask, W, H) {
  const m = Uint8Array.from(mask, (v) => (v ? 1 : 0)); let changed = true; const del = [];
  const at = (x, y) => m[y * W + x];
  while (changed) {
    changed = false;
    for (let pass = 0; pass < 2; pass++) {
      del.length = 0;
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
        if (!at(x, y)) continue;
        const p2 = at(x, y - 1), p3 = at(x + 1, y - 1), p4 = at(x + 1, y), p5 = at(x + 1, y + 1), p6 = at(x, y + 1), p7 = at(x - 1, y + 1), p8 = at(x - 1, y), p9 = at(x - 1, y - 1);
        const B = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9; if (B < 2 || B > 6) continue;
        const seq = [p2, p3, p4, p5, p6, p7, p8, p9, p2]; let A = 0; for (let i = 0; i < 8; i++) if (seq[i] === 0 && seq[i + 1] === 1) A++; if (A !== 1) continue;
        if (pass === 0 ? p2 * p4 * p6 || p4 * p6 * p8 : p2 * p4 * p8 || p2 * p6 * p8) continue;
        del.push(y * W + x);
      }
      if (del.length) { changed = true; for (const k of del) m[k] = 0; }
    }
  }
  return m;
}
/** Trace a thinned mask into pixel chains, following the current heading through junctions. */
export function trace(m, W, H) {
  const seen = new Uint8Array(W * H); const chains = [];
  const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const unseenNbrs = (k) => { const x = k % W, y = (k - x) / W, out = []; for (const [dx, dy] of N8) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const kk = yy * W + xx; if (m[kk] && !seen[kk]) out.push([kk, dx, dy]); } return out; };
  const degree = (k) => { const x = k % W, y = (k - x) / W; let d = 0; for (const [dx, dy] of N8) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; if (m[yy * W + xx]) d++; } return d; };
  const walk = (start) => {
    const chain = [start]; seen[start] = 1; let cur = start, hx = 0, hy = 0;
    for (;;) {
      const nb = unseenNbrs(cur); if (!nb.length) break;
      // prefer the neighbour that continues the heading; break ties towards 4-neighbours
      nb.sort((a, b) => (b[1] * hx + b[2] * hy) - (a[1] * hx + a[2] * hy) || (Math.abs(a[1]) + Math.abs(a[2])) - (Math.abs(b[1]) + Math.abs(b[2])));
      const [nk, dx, dy] = nb[0]; hx = hx * 0.5 + dx; hy = hy * 0.5 + dy; const l = Math.hypot(hx, hy) || 1; hx /= l; hy /= l;
      seen[nk] = 1; chain.push(nk); cur = nk;
    }
    return chain;
  };
  for (let k = 0; k < W * H; k++) if (m[k] && !seen[k] && degree(k) === 1) chains.push(walk(k));
  for (let k = 0; k < W * H; k++) if (m[k] && !seen[k]) chains.push(walk(k));
  // junction pixels got consumed by one branch; let other branches start from them
  for (let k = 0; k < W * H; k++) if (m[k] && seen[k] && degree(k) > 2) { for (const [nk] of unseenNbrs(k)) { const c = walk(nk); c.unshift(k); chains.push(c); } }
  return chains.map((c) => c.map((k) => [k % W, Math.floor(k / W)]));
}
/** Join chains whose endpoints nearly touch (heals the splits left by thinning). */
export function joinChains(chains, gap = 3) {
  let list = chains.map((c) => c.slice()); let joined = true;
  const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2; const g2 = gap * gap;
  while (joined) {
    joined = false;
    const cell = new Map(); const key = (p) => `${Math.floor(p[0] / gap)},${Math.floor(p[1] / gap)}`;
    list.forEach((c, i) => { for (const [p, end] of [[c[0], 0], [c[c.length - 1], 1]]) { const k = key(p); if (!cell.has(k)) cell.set(k, []); cell.get(k).push([i, end]); } });
    const dead = new Uint8Array(list.length);
    for (let i = 0; i < list.length && !joined; i++) {
      if (dead[i]) continue;
      for (const end of [0, 1]) {
        const p = end ? list[i][list[i].length - 1] : list[i][0]; let best = null, bd = g2 + 1e-9;
        const cx = Math.floor(p[0] / gap), cy = Math.floor(p[1] / gap);
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const [j, jend] of cell.get(`${cx + dx},${cy + dy}`) || []) {
          if (j === i || dead[j]) continue; const q = jend ? list[j][list[j].length - 1] : list[j][0]; const d = d2(p, q); if (d < bd) { bd = d; best = [j, jend]; }
        }
        if (best) {
          const [j, jend] = best; let a = list[i], b = list[j];
          if (!end) a = a.slice().reverse(); // a now ends at the join
          if (jend) b = b.slice().reverse(); // b now starts at the join
          list[i] = a.concat(b); dead[j] = 1; joined = true; break;
        }
      }
    }
    list = list.filter((_, i) => !dead[i]);
  }
  return list;
}
/** Ramer–Douglas–Peucker simplification. */
export function simplify(pts, tol = 1) {
  if (pts.length < 3) return pts;
  const d2 = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1]; const l = dx * dx + dy * dy || 1e-9; let t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l; t = Math.max(0, Math.min(1, t)); const x = a[0] + t * dx - p[0], y = a[1] + t * dy - p[1]; return x * x + y * y; };
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1; const stack = [[0, pts.length - 1]];
  while (stack.length) { const [a, b] = stack.pop(); let best = -1, bd = tol * tol; for (let i = a + 1; i < b; i++) { const d = d2(pts[i], pts[a], pts[b]); if (d > bd) { bd = d; best = i; } } if (best > 0) { keep[best] = 1; stack.push([a, best], [best, b]); } }
  return pts.filter((_, i) => keep[i]);
}
/** Full pipeline for one view: lines in view millimetres, v up. */
export function extractLines(mesh, viewName, opts = {}) {
  const view = VIEWS[viewName] || viewName; const r = raster(mesh, view, opts);
  const kinds = edgePixels(r, opts);
  const out = [];
  for (const [kind, name, minLen, tol, gap] of [[1, "sil", opts.minSil ?? 5, opts.tolSil ?? 1.0, opts.gapSil ?? 4], [2, "crease", opts.minCrease ?? 16, opts.tolCrease ?? 1.3, opts.gapCrease ?? 5]]) {
    const mask = kinds.map((k) => (k === kind ? 1 : 0)); const m = thin(mask, r.W, r.H);
    for (const chain of joinChains(trace(m, r.W, r.H), gap)) {
      if (chain.length < minLen) continue;
      out.push({ kind: name, pts: simplify(chain, tol).map(([x, y]) => r.toMm(x + 0.5, y + 0.5).map((v) => +v.toFixed(3))) });
    }
  }
  const mm = { w: r.W / r.pxPerMm, h: r.H / r.pxPerMm, u0: r.u0, v1: r.v1 };
  return { view: viewName, mm, lines: out, raster: r };
}
/** Deep pits in a view (screw-access channels seen from above): small regions lower than the surface on every side. */
export function pits(r, { radiusMm = 2.2, minDepthMm = 2, minAreaMm2 = 0.6, maxAreaMm2 = 20 } = {}) {
  const { W, H, depth, pxPerMm } = r; const rad = Math.round(radiusMm * pxPerMm);
  const rayMax = (x, y, dx, dy) => { let m = -Infinity; for (let i = 1; i <= rad; i++) { const xx = x + i * dx, yy = y + i * dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) return -Infinity; const v = depth[yy * W + xx]; if (v === -Infinity) return -Infinity; if (v > m) m = v; } return m; };
  const mask = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = y * W + x; if (depth[k] === -Infinity) continue;
    const rim = Math.min(rayMax(x, y, 1, 0), rayMax(x, y, -1, 0), rayMax(x, y, 0, 1), rayMax(x, y, 0, -1), rayMax(x, y, 1, 1), rayMax(x, y, -1, -1), rayMax(x, y, 1, -1), rayMax(x, y, -1, 1));
    if (rim - depth[k] > minDepthMm) mask[k] = 1;
  }
  const lab = new Int32Array(W * H).fill(-1); const res = []; let id = 0; const stack = [];
  for (let k0 = 0; k0 < W * H; k0++) {
    if (!mask[k0] || lab[k0] !== -1) continue; stack.length = 0; stack.push(k0); lab[k0] = id; let n = 0, sx = 0, sy = 0, dmin = Infinity;
    while (stack.length) { const k = stack.pop(); const x = k % W, y = (k - x) / W; n++; sx += x; sy += y; if (depth[k] < dmin) dmin = depth[k]; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const kk = yy * W + xx; if (mask[kk] && lab[kk] === -1) { lab[kk] = id; stack.push(kk); } } }
    const area = n / (pxPerMm * pxPerMm); if (area >= minAreaMm2 && area <= maxAreaMm2) res.push({ areaMm2: +area.toFixed(2), mm: r.toMm(sx / n + 0.5, sy / n + 0.5).map((v) => +v.toFixed(2)), floorDepth: +dmin.toFixed(2) });
    id++;
  }
  return res.sort((a, b) => b.areaMm2 - a.areaMm2);
}
/**
 * Screw-access channels seen along the view direction: enclosed through-holes plus any small region that is
 * lower than the surface on every side (an angled channel shows its wall rather than daylight). Centroids in view mm.
 */
export function channels(r, { radiusMm = 2.4, minDepthMm = 1.8, minAreaMm2 = 0.6, maxAreaMm2 = 25 } = {}) {
  const { W, H, depth, pxPerMm } = r; const rad = Math.round(radiusMm * pxPerMm);
  // 1. background components; those not touching the border are holes
  const lab = new Int32Array(W * H).fill(-1); const border = []; const stack = []; let id = 0;
  for (let k0 = 0; k0 < W * H; k0++) {
    if (depth[k0] !== -Infinity || lab[k0] !== -1) continue; stack.length = 0; stack.push(k0); lab[k0] = id; let touches = false;
    while (stack.length) { const k = stack.pop(); const x = k % W, y = (k - x) / W; if (x === 0 || y === 0 || x === W - 1 || y === H - 1) touches = true; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const kk = yy * W + xx; if (depth[kk] === -Infinity && lab[kk] === -1) { lab[kk] = id; stack.push(kk); } } }
    border[id++] = touches;
  }
  const isHole = (k) => depth[k] === -Infinity && !border[lab[k]];
  // 2. pit test with rays that pass over hole pixels but stop at the outside
  const rayMax = (x, y, dx, dy) => { let m = -Infinity; for (let i = 1; i <= rad; i++) { const xx = x + i * dx, yy = y + i * dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) return -Infinity; const k = yy * W + xx; const v = depth[k]; if (v === -Infinity) { if (isHole(k)) continue; return -Infinity; } if (v > m) m = v; } return m; };
  const mask = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = y * W + x;
    if (isHole(k)) { mask[k] = 1; continue; }
    if (depth[k] === -Infinity) continue;
    const rim = Math.min(rayMax(x, y, 1, 0), rayMax(x, y, -1, 0), rayMax(x, y, 0, 1), rayMax(x, y, 0, -1), rayMax(x, y, 1, 1), rayMax(x, y, -1, -1), rayMax(x, y, 1, -1), rayMax(x, y, -1, 1));
    if (rim - depth[k] > minDepthMm) mask[k] = 1;
  }
  // 3. components of the mask
  const lab2 = new Int32Array(W * H).fill(-1); const res = []; let id2 = 0;
  for (let k0 = 0; k0 < W * H; k0++) {
    if (!mask[k0] || lab2[k0] !== -1) continue; stack.length = 0; stack.push(k0); lab2[k0] = id2; let n = 0, sx = 0, sy = 0;
    while (stack.length) { const k = stack.pop(); const x = k % W, y = (k - x) / W; n++; sx += x; sy += y; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const kk = yy * W + xx; if (mask[kk] && lab2[kk] === -1) { lab2[kk] = id2; stack.push(kk); } } }
    const area = n / (pxPerMm * pxPerMm); if (area >= minAreaMm2 && area <= maxAreaMm2) res.push({ areaMm2: +area.toFixed(2), mm: r.toMm(sx / n + 0.5, sy / n + 0.5).map((v) => +v.toFixed(2)) });
    id2++;
  }
  return res.sort((a, b) => b.areaMm2 - a.areaMm2);
}

// ------------------------------------------------------------------ plane section
/** Intersect the mesh with the plane through p0 with normal n; returns closed loops in the plane's 2D frame (mm). */
export function section(mesh, p0, n, { xAxis, keepWithin = Infinity } = {}) {
  n = norm(n); const ex = norm(xAxis ? xAxis : Math.abs(n[2]) < 0.9 ? cross(n, [0, 0, 1]) : cross(n, [1, 0, 0])); const ey = cross(n, ex);
  const { V, idx, nTri } = mesh; const segs = [];
  const sd = (i) => (V[i * 3] - p0[0]) * n[0] + (V[i * 3 + 1] - p0[1]) * n[1] + (V[i * 3 + 2] - p0[2]) * n[2];
  const lerp = (a, b, da, db) => { const t = da / (da - db); return [V[a * 3] + (V[b * 3] - V[a * 3]) * t, V[a * 3 + 1] + (V[b * 3 + 1] - V[a * 3 + 1]) * t, V[a * 3 + 2] + (V[b * 3 + 2] - V[a * 3 + 2]) * t]; };
  const to2 = (p) => [(p[0] - p0[0]) * ex[0] + (p[1] - p0[1]) * ex[1] + (p[2] - p0[2]) * ex[2], (p[0] - p0[0]) * ey[0] + (p[1] - p0[1]) * ey[1] + (p[2] - p0[2]) * ey[2]];
  for (let t = 0; t < nTri; t++) {
    const a = idx[t * 3], b = idx[t * 3 + 1], c = idx[t * 3 + 2]; const da = sd(a), db = sd(b), dc = sd(c); const pts = [];
    if ((da > 0) !== (db > 0)) pts.push(lerp(a, b, da, db)); if ((db > 0) !== (dc > 0)) pts.push(lerp(b, c, db, dc)); if ((dc > 0) !== (da > 0)) pts.push(lerp(c, a, dc, da));
    if (pts.length === 2) segs.push([to2(pts[0]), to2(pts[1])]);
  }
  // chain segments into loops
  const q = 1e2; const key = (p) => `${Math.round(p[0] * q)},${Math.round(p[1] * q)}`; const ends = new Map(); const used = new Uint8Array(segs.length);
  segs.forEach((s, i) => { for (const p of s) { const k = key(p); if (!ends.has(k)) ends.set(k, []); ends.get(k).push(i); } });
  const loops = [];
  for (let i = 0; i < segs.length; i++) {
    if (used[i]) continue; used[i] = 1; const loop = [segs[i][0], segs[i][1]];
    for (;;) { const last = loop[loop.length - 1]; const cand = (ends.get(key(last)) || []).find((j) => !used[j]); if (cand === undefined) break; used[cand] = 1; const s = segs[cand]; loop.push(key(s[0]) === key(last) ? s[1] : s[0]); if (key(loop[loop.length - 1]) === key(loop[0])) break; }
    if (loop.length > 3) loops.push(loop);
  }
  const near = loops.filter((l) => { const cx = l.reduce((t, p) => t + p[0], 0) / l.length; return Math.abs(cx) <= keepWithin; });
  near.sort((a, b) => b.length - a.length);
  return { loops: near, ex, ey };
}
