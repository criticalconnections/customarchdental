// Turn a design STL into sketch data for scripts/drawings.mjs:
//   node scripts/mesh-sketch.mjs path/to/design.stl [--out scripts/data/design.json] [--px 28]
// Writes line work for the frontal, occlusal and intaglio views (view millimetres), the screw-access channel
// positions, a plane section through the most posterior channel, and a few measurements taken off the mesh.
// The STL itself stays out of the repo; only this derived JSON is committed.
import { writeFileSync, mkdirSync } from "node:fs";
import { basename, dirname } from "node:path";
import { readSTL, extractLines, channels, section, simplify } from "./lib/mesh.mjs";

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--"));
if (!file) { console.error("usage: node scripts/mesh-sketch.mjs design.stl [--out scripts/data/design.json] [--px 28]"); process.exit(1); }
const opt = (name, dflt) => { const i = args.indexOf(name); return i > -1 ? args[i + 1] : dflt; };
const out = opt("--out", new URL("./data/design.json", import.meta.url).pathname);
const pxPerMm = Number(opt("--px", 28));

const t0 = Date.now();
const mesh = readSTL(file);
const size = mesh.max.map((x, k) => x - mesh.min[k]);
const r2 = (v) => +(+v).toFixed(2);
const views = {};
let occ;
for (const name of ["frontal", "occlusal", "intaglio"]) {
  const res = extractLines(mesh, name, { pxPerMm, valleyMm: 0.02, creaseDeg: 30 });
  views[name] = { w: r2(res.mm.w), h: r2(res.mm.h), u0: r2(res.mm.u0), v1: r2(res.mm.v1), lines: res.lines.map((l) => ({ kind: l.kind, pts: l.pts.map(([u, v]) => [r2(u), r2(v)]) })) };
  if (name === "occlusal") occ = res;
}
// channels: occlusal view has u = -y, v = -x (anterior at the top)
const ch = channels(occ.raster).slice(0, 8).map((c) => ({ x: r2(-c.mm[1]), y: r2(-c.mm[0]), areaMm2: c.areaMm2 }));
// section through the most posterior channel (largest x), plane normal along the arch towards its nearest neighbour
let sec = null;
if (ch.length >= 2) {
  const post = ch.reduce((a, b) => (b.x > a.x ? b : a));
  const nb = ch.filter((c) => c !== post).reduce((a, b) => (Math.hypot(b.x - post.x, b.y - post.y) < Math.hypot(a.x - post.x, a.y - post.y) ? b : a));
  const n = [nb.x - post.x, nb.y - post.y, 0];
  const s = section(mesh, [post.x, post.y, 0], n, { keepWithin: 14 });
  const flip = s.ey[2] < 0;
  const loops = s.loops.slice(0, 3).map((l) => simplify(l.map(([x, y]) => [x, flip ? -y : y]), 0.04).map(([x, y]) => [r2(x), r2(y)]));
  const all = loops.flat(); const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  sec = { loops, p0: [post.x, post.y, 0], n: n.map(r2), ex: s.ex.map(r2), ey: (flip ? s.ey.map((v) => -v) : s.ey).map(r2), x0: r2(Math.min(...xs)), x1: r2(Math.max(...xs)), y0: r2(Math.min(...ys)), y1: r2(Math.max(...ys)) };
}
const xs = ch.map((c) => c.x), ys = ch.map((c) => c.y);
const sorted = ch.slice().sort((a, b) => a.y - b.y);
const measures = {
  width: r2(size[1]), depth: r2(size[0]), height: r2(size[2]),
  apSpread: ch.length ? r2(Math.max(...xs) - Math.min(...xs)) : null,
  channelSpan: ch.length ? r2(Math.max(...ys) - Math.min(...ys)) : null,
  interChannel: sorted.slice(1).map((c, i) => r2(Math.hypot(c.x - sorted[i].x, c.y - sorted[i].y))),
};
const design = { source: basename(file), header: mesh.header.slice(0, 40).trim(), triangles: mesh.nTri, bbox: { min: mesh.min.map(r2), max: mesh.max.map(r2) }, size: size.map(r2), views, channels: ch, section: sec, measures };
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(design));
const count = (v) => `${v.lines.filter((l) => l.kind === "sil").length} sil / ${v.lines.filter((l) => l.kind === "crease").length} crease`;
console.log(`${basename(file)}: ${mesh.nTri} triangles, ${size.map(r2).join(" × ")} mm, ${((Date.now() - t0) / 1000).toFixed(1)}s`);
console.log(`frontal ${count(views.frontal)}, occlusal ${count(views.occlusal)}, intaglio ${count(views.intaglio)}`);
console.log(`channels: ${ch.map((c) => `(${c.x}, ${c.y}) ${c.areaMm2}mm²`).join("  ")}`);
console.log(`measures: ${JSON.stringify(measures)}`);
console.log(`section: ${sec ? sec.loops.map((l) => l.length).join("+") + " pts, " + r2(sec.x1 - sec.x0) + " × " + r2(sec.y1 - sec.y0) + " mm" : "none"}`);
console.log(`written ${out} (${(JSON.stringify(design).length / 1024).toFixed(0)} KB)`);
