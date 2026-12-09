/**
 * The sketches: five hero states (elevation / section views, one per specialty) and the
 * exploded full-arch hybrid for the precision banner. Each function returns SVG inner markup
 * for a 560 × 470 viewBox. Geometry is stylised, not anatomical.
 */
import { makeSketch, LIGHT, DARK } from "./lib/sketch.mjs";

// ------------------------------------------------------------------ shared parts
/** A single upper tooth outline (frontal), hanging from the gingiva at `top`. kind: incisor | canine | premolar | molar */
function toothPts(cx, top, w, h, kind) {
  const L = cx - w / 2, R = cx + w / 2, b = top + h;
  const edge = kind === "incisor" ? [[L + w * 0.18, b], [cx, b + 1], [R - w * 0.18, b]]
    : kind === "canine" ? [[L + w * 0.2, b - h * 0.08], [cx, b + 2], [R - w * 0.2, b - h * 0.08]]
    : kind === "premolar" ? [[L + w * 0.18, b], [L + w * 0.36, b - h * 0.12], [cx, b - h * 0.04], [R - w * 0.36, b - h * 0.12], [R - w * 0.18, b]]
    : [[L + w * 0.16, b], [L + w * 0.3, b - h * 0.14], [L + w * 0.5, b - h * 0.05], [R - w * 0.3, b - h * 0.14], [R - w * 0.16, b]];
  return [[L + w * 0.12, top], [L, top + h * 0.3], [L + w * 0.04, top + h * 0.72], ...edge, [R - w * 0.04, top + h * 0.72], [R, top + h * 0.3], [R - w * 0.12, top]];
}
/** Twelve upper teeth, centre outwards, with mild foreshortening towards the ends. */
const upperRow = (cx, top, scale = 1) => {
  const spec = [["incisor", 34, 54], ["incisor", 28, 50], ["canine", 30, 56], ["premolar", 27, 46], ["premolar", 26, 44], ["molar", 32, 38]];
  const teeth = [];
  for (const side of [-1, 1]) {
    let x = cx;
    spec.forEach(([kind, w, h], i) => { const k = Math.pow(0.97, i), W = w * k * scale, H = h * k * scale; const c = x + side * W / 2; teeth.push({ cx: c, w: W, h: H, kind, top }); x += side * (W - 1); });
  }
  return teeth;
};
/** Mirror a group vertically about y = axis (lower teeth point up). */
const flipY = (axis, inner) => `<g transform="translate(0 ${(2 * axis).toFixed(1)}) scale(1 -1)">${inner}</g>`;
/** Threaded implant fixture, apex down, platform at (cx, top), width w, length h; optional tilt in degrees about the platform. */
function fixture(sk, cx, top, w, h, tilt = 0) {
  const pts = []; const steps = 9;
  for (let i = 0; i <= steps; i++) { const y = top + (h * 0.78) * i / steps; pts.push([cx - w / 2 + (i % 2 ? 1.5 : -1.5), y]); }
  pts.push([cx - w * 0.28, top + h]); pts.push([cx + w * 0.28, top + h]);
  for (let i = steps; i >= 0; i--) { const y = top + (h * 0.78) * i / steps; pts.push([cx + w / 2 + (i % 2 ? -1.5 : 1.5), y]); }
  let g = `<g transform="rotate(${tilt} ${sk.f(cx)} ${sk.f(top)})">` + sk.outline(pts, { close: true, amp: 0.6, double: false });
  for (let i = 1; i < steps; i++) { const y = top + (h * 0.78) * i / steps; g += sk.line(cx - w / 2 + 2, y + 2, cx + w / 2 - 2, y - 1, "hatch", 0.3); }
  g += sk.outline([[cx - w * 0.3, top], [cx - w * 0.3, top - 10], [cx + w * 0.3, top - 10], [cx + w * 0.3, top]], { close: false, amp: 0.4, double: false });
  return g + `</g>`;
}
const gumLine = (sk, x1, x2, y) => { const pts = []; for (let x = x1; x <= x2; x += 10) pts.push([x, y + Math.sin(x / 9) * 1.6]); return sk.draw(sk.smooth(sk.wobble(pts, 0.8)), "ink2"); };
/** Drawing title, top right, opposite the state pill. */
const titleBlock = (sk, str) => sk.text(532, 58, str, { anchor: "end" });

// ------------------------------------------------------------------ hero states (560×470)
export function heroStates(mode, seedBase = 11, design = null) {
  const mk = (seed, prefix, iScale = 1) => makeSketch({ mode, palette: LIGHT, prefix, seed: seedBase + seed, iScale });
  const out = {};

  // A (from a design file) · the lab's own full-arch design, frontal elevation traced from the mesh
  if (design?.views?.frontal) { out.arch = designArch(mk(1, "ska", 0.5), design); }

  // A (synthetic) · Full-arch hybrid, frontal elevation, exploded off its multi-unit abutments
  if (!out.arch) { const sk = mk(1, "ska"); let g = "";
    const top = 262; const teeth = upperRow(280, top).sort((a, b) => a.cx - b.cx);
    const scallop = [[94, top - 34]]; teeth.forEach((t) => { scallop.push([t.cx - t.w / 2 + 2, top - 2]); scallop.push([t.cx, top + 9]); }); scallop.push([466, top - 34]);
    const band = [[88, top - 40], ...scallop.slice(1, -1), [472, top - 40], [470, top - 56], [280, top - 66], [90, top - 56]];
    g += sk.soft(band);
    g += sk.hatch(band, { angle: -35, spacing: 7 });
    g += sk.outline([[90, top - 56], [280, top - 66], [470, top - 56]], { amp: 0.9 });
    g += sk.outline(scallop, { amp: 0.8, double: false });
    teeth.forEach((t) => { g += sk.outline(toothPts(t.cx, t.top, t.w, t.h, t.kind), { amp: 0.9 }); });
    [-120, -42, 42, 120].forEach((dx) => { const x = 280 + dx; g += sk.outline([[x - 9, 140], [x - 7, 164], [x + 7, 164], [x + 9, 140]], { close: true, amp: 0.4, double: false }); g += sk.shape(`M ${x} 168 L ${x} ${top - 60}`, "construction"); });
    g += sk.dim(160, 112, 400, 112, "A-P SPREAD · 4 MULTI-UNITS", { side: -1 });
    g += sk.callout(118, 292, 60, 330, "SCREW-RETAINED");
    g += sk.callout(468, 232, 522, 330, "ZIRCONIA · LAYERED PINK", { anchor: "end" });
    g += titleBlock(sk, "FRONTAL ELEVATION · 1:1");
    out.arch = g; }

  // B · Single crown lifted off a prepared lower molar, neighbours ghosted
  { const sk = mk(2, "skb"); let g = "";
    const gy = 356; // gingival line
    g += gumLine(sk, 120, 440, gy);
    g += sk.hatch([[120, gy], [440, gy], [440, 440], [120, 440]], { angle: 30, spacing: 9 });
    // neighbouring teeth as construction outlines (lower teeth stand up from the gum)
    g += flipY(gy, sk.shape(sk.smooth(toothPts(184, gy, 46, 60, "molar"), true), "construction") + sk.shape(sk.smooth(toothPts(314, gy, 36, 54, "premolar"), true), "construction"));
    // prep: shoulder + taper
    g += sk.outline([[234, 300], [250, 296], [266, 300], [268, 318], [270, gy]], { amp: 0.6 });
    g += sk.outline([[230, gy], [232, 318], [234, 300]], { amp: 0.6, double: false });
    g += sk.hatch([[234, 300], [266, 300], [270, gy], [230, gy]], { angle: 70, spacing: 5 });
    g += sk.shape(`M 236 ${gy + 2} C 232 ${gy + 30}, 226 ${gy + 46}, 238 ${gy + 58} M 264 ${gy + 2} C 268 ${gy + 30}, 274 ${gy + 46}, 262 ${gy + 58}`, "construction");
    // crown, exploded 70px above
    const ct = 170;
    const crown = [[214, ct + 62], [212, ct + 40], [220, ct + 16], [236, ct + 2], [250, ct + 8], [262, ct + 1], [280, ct + 14], [288, ct + 38], [286, ct + 62], [276, ct + 84], [250, ct + 90], [224, ct + 84]];
    g += sk.outline(crown, { close: true, amp: 1 });
    g += sk.draw(sk.smooth(sk.wobble([[224, ct + 40], [240, ct + 30], [250, ct + 36], [262, ct + 29], [276, ct + 40]], 0.6)), "ink2");
    g += sk.shape(`M 232 ${ct + 90} L 232 300 M 268 ${ct + 90} L 268 300`, "construction");
    g += sk.callout(268, 318, 350, 300, "0.6 MM CHAMFER MARGIN");
    g += sk.callout(250, ct + 88, 350, 262, "INTERNAL FIT 30 µm");
    g += sk.dim(180, ct + 2, 180, ct + 90, "9.4", { side: 1, anchor: "end", off: 8 });
    g += titleBlock(sk, "SECTION · TOOTH 30 · 2:1");
    out.crown = g; }

  // C · Complete upper denture, lateral (side) view
  { const sk = mk(3, "skc"); let g = "";
    const flange = [[150, 318], [142, 280], [152, 236], [190, 214], [260, 206], [330, 210], [400, 222], [432, 246], [436, 290], [426, 318]];
    const base = [...flange, [380, 330], [300, 336], [220, 332], [172, 326]];
    g += sk.soft(base);
    g += sk.hatch(base, { angle: -30, spacing: 8 });
    g += sk.outline(flange, { amp: 1.1 });
    g += sk.shape(`M 170 300 C 230 262, 330 258, 426 300`, "construction");
    g += sk.shape(`M 420 250 C 416 272, 418 300, 424 318`, "construction");
    const side = [[160, 318, 26, 44], [192, 322, 24, 40], [222, 326, 24, 36], [252, 328, 28, 34], [286, 330, 30, 32], [322, 330, 34, 30], [362, 328, 36, 28], [402, 324, 30, 24]];
    side.forEach(([x, y, w, h], i) => { const kind = i < 1 ? "canine" : i < 4 ? "premolar" : "molar"; g += sk.outline(toothPts(x, y - 2, w, h, kind), { amp: 0.6 }); });
    g += sk.callout(300, 207, 300, 160, "FLANGE · PRINTED OR MILLED BASE", { anchor: "middle" });
    g += sk.callout(426, 300, 500, 392, "POSTERIOR PALATAL SEAL", { anchor: "end" });
    g += sk.dim(120, 206, 120, 372, "VERTICAL 23 MM", { side: 1, anchor: "end", off: 8 });
    g += titleBlock(sk, "LATERAL VIEW · MAXILLARY");
    out.denture = g; }

  // D · Three-unit screw-retained bridge on two fixtures (lower jaw, so the units stand up)
  { const sk = mk(4, "skd"); let g = "";
    const gy = 318;
    g += gumLine(sk, 110, 450, gy);
    g += sk.hatch([[110, gy], [450, gy], [450, 440], [110, 440]], { angle: 30, spacing: 9 });
    const fx = [216, 344];
    fx.forEach((x) => { g += fixture(sk, x, gy + 6, 22, 96); g += sk.outline([[x - 10, gy - 22], [x - 8, gy + 4], [x + 8, gy + 4], [x + 10, gy - 22]], { close: true, amp: 0.4, double: false }); g += sk.shape(`M ${x} 120 L ${x} ${gy - 26}`, "construction"); });
    const bt = 176, mid = bt + 33;
    g += flipY(mid, sk.outline(toothPts(216, bt, 52, 66, "molar"), { close: true, amp: 1 }) + sk.outline(toothPts(280, bt + 4, 48, 58, "premolar"), { close: true, amp: 1 }) + sk.outline(toothPts(344, bt, 52, 66, "molar"), { close: true, amp: 1 }));
    [[240, 258], [302, 320]].forEach(([a, b]) => { g += sk.outline([[a, bt + 22], [b, bt + 22]], { double: false, amp: 0.4 }); g += sk.outline([[a, bt + 50], [b, bt + 50]], { double: false, amp: 0.4 }); });
    fx.forEach((x) => { g += sk.shape(`M ${x - 5} ${bt + 14} a 5 4 0 1 0 10 0 a 5 4 0 1 0 -10 0`, "accent"); });
    g += sk.callout(280, bt + 62, 280, 276, "PONTIC · 2 MM TISSUE CLEARANCE", { anchor: "middle" });
    g += sk.dim(216, 140, 344, 140, "12.8 MM CENTRE TO CENTRE", { side: -1 });
    g += sk.callout(356, 372, 520, 290, "4.3 × 11.5 FIXTURE", { anchor: "end" });
    g += titleBlock(sk, "ELEVATION · 3 UNITS · 2 FIXTURES");
    out.bridge = g; }

  // E · Surgical guide, cross-section through a planned site
  { const sk = mk(5, "ske"); let g = "";
    const bone = [[120, 440], [126, 352], [150, 318], [200, 296], [262, 288], [320, 292], [372, 312], [398, 346], [406, 440]];
    g += sk.hatch(bone, { angle: 40, spacing: 7 }); g += sk.hatch(bone, { angle: -40, spacing: 14 });
    g += sk.outline(bone.slice(1, -1), { amp: 1.2 });
    const gum = bone.slice(1, -1).map(([x, y]) => [x, y - 12]);
    g += sk.soft([...gum, ...bone.slice(1, -1).reverse()]);
    g += sk.outline(gum, { amp: 0.9, double: false });
    const shellTop = gum.map(([x, y]) => [x, y - 14]);
    const shell = [[gum[0][0] - 2, gum[0][1]], ...shellTop, [gum[gum.length - 1][0] + 2, gum[gum.length - 1][1]]];
    g += sk.outline(shell, { amp: 0.8 });
    g += sk.hatch([...shell, ...gum.slice().reverse()], { angle: 90, spacing: 5 });
    const sx = 292, sy = 262;
    g += `<g transform="rotate(17 ${sx} ${sy})">` + sk.outline([[sx - 13, sy - 38], [sx + 13, sy - 38], [sx + 13, sy + 16], [sx - 13, sy + 16]], { close: true, amp: 0.4 }) + sk.shape(`M ${sx} ${sy - 70} L ${sx} ${sy + 120}`, "construction") + sk.shape(sk.toD([[sx - 9, sy + 34], [sx - 9, sy + 112], [sx - 4, sy + 124], [sx + 4, sy + 124], [sx + 9, sy + 112], [sx + 9, sy + 34]], true), "construction") + `</g>`;
    g += sk.shape(`M ${sx} ${sy - 70} L ${sx} ${sy + 20}`, "construction");
    g += sk.shape(`M ${sx} ${sy - 50} A 50 50 0 0 1 ${sx + 15} ${sy - 48}`, "accent");
    g += sk.text(sx + 22, sy - 54, "17°");
    g += sk.callout(sx - 28, sy - 20, 124, 196, "Ø4.2 SLEEVE · DEPTH STOP");
    g += sk.callout(302, 372, 546, 418, "PLANNED FIXTURE", { anchor: "end" });
    g += sk.dim(440, 262, 440, 392, "Ø4.3 × 11.5 MM", { side: -1, anchor: "start", off: 8 });
    out.guide = `<g transform="translate(-26 0)">${g}</g>` + titleBlock(sk, "CROSS-SECTION · SITE 30 · 2:1"); }

  return out;
}

// ------------------------------------------------------------------ exploded hybrid (banner, dark)
export function blueprint(mode, design = null) {
  if (design?.views?.occlusal) return designBlueprint(makeSketch({ mode, palette: DARK, prefix: "skbp", seed: 41, iScale: 0.28 }), design);
  const sk = makeSketch({ mode, palette: DARK, prefix: "skbp", seed: 41 });
  let g = "";
  const cx = 330;
  // prosthesis at the top
  const top = 86; const teeth = upperRow(cx, top, 0.7).sort((a, b) => a.cx - b.cx);
  const scallop = [[cx - 146, top - 24]]; teeth.forEach((t) => { scallop.push([t.cx - t.w / 2 + 2, top - 2]); scallop.push([t.cx, top + 6]); }); scallop.push([cx + 146, top - 24]);
  g += sk.hatch([[cx - 150, top - 28], ...scallop.slice(1, -1), [cx + 150, top - 28], [cx + 148, top - 42], [cx, top - 50], [cx - 148, top - 42]], { angle: -35, spacing: 6 });
  g += sk.outline([[cx - 148, top - 42], [cx, top - 50], [cx + 148, top - 42]], { amp: 0.8 });
  g += sk.outline(scallop, { amp: 0.7, double: false });
  teeth.forEach((t) => { g += sk.outline(toothPts(t.cx, t.top, t.w, t.h, t.kind), { amp: 0.8, double: false }); });
  // titanium bar
  const by = 206;
  g += sk.outline([[cx - 150, by], [cx + 150, by], [cx + 154, by + 8], [cx + 150, by + 16], [cx - 150, by + 16], [cx - 154, by + 8]], { close: true, amp: 0.5 });
  [-110, -38, 38, 110].forEach((dx) => { g += sk.shape(`M ${cx + dx - 5} ${by + 8} a 5 5 0 1 0 10 0 a 5 5 0 1 0 -10 0`, "accent"); });
  // multi-units and fixtures (distal ones tilted) into bone
  const bone = 318;
  g += gumLine(sk, 180, 490, bone);
  g += sk.hatch([[190, bone], [480, bone], [480, 440], [190, 440]], { angle: 30, spacing: 9 });
  [[-110, -17], [-38, 0], [38, 0], [110, 17]].forEach(([dx, tilt]) => {
    const x = cx + dx;
    g += sk.outline([[x - 8, 248], [x - 6, 270], [x + 6, 270], [x + 8, 248]], { close: true, amp: 0.4, double: false });
    g += fixture(sk, x, bone + 2, 20, 92, tilt);
    g += sk.shape(`M ${x} ${by + 20} L ${x} 246`, "construction");
    g += sk.shape(`M ${x} ${top - 60} L ${x} ${by - 4}`, "construction");
  });
  g += sk.dim(cx - 110, 412, cx + 110, 412, "A-P SPREAD 22.4 MM", { side: 1 });
  g += sk.dim(cx - 150, 188, cx + 150, 188, "BAR 52.0 MM · CP TI GRADE 4", { side: -1 });
  g += sk.shape(`M ${cx + 110} ${bone - 2} A 44 44 0 0 1 ${cx + 110 + 13} ${bone + 40}`, "accent");
  g += sk.text(cx + 136, bone + 30, "17°");
  g += sk.callout(cx - 118, 258, 90, 290, "MULTI-UNIT · 3 MM COLLAR");
  g += `<g transform="translate(26 40)">` + sk.text(0, 0, "CASE 2431 · MAXILLA") + sk.text(0, 16, "SCAN 12 µm · 5-AXIS MILL") + sk.text(0, 32, "TOLERANCE ±20 µm") + `</g>`;
  g += sk.text(26, 450, "EXPLODED ELEVATION · NOT TO SCALE");
  return g;
}

// ------------------------------------------------------------------ drawings traced from a design file (scripts/data/design.json)
const extent = (view) => { let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity; for (const l of view.lines) for (const [u, v] of l.pts) { if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; } return { u0, u1, v0, v1 }; };
/** Ink the traced line work: silhouettes in ink (optionally double-passed), creases fainter. */
const drawView = (sk, view, P, { silAmp = 0.35, creaseAmp = 0.3, double = true } = {}) => {
  let g = "";
  for (const l of view.lines) if (l.kind === "sil") g += sk.stroke(l.pts.map(P), { role: "ink", amp: silAmp, double });
  for (const l of view.lines) if (l.kind === "crease") g += sk.stroke(l.pts.map(P), { role: "ink2", amp: creaseAmp });
  return g;
};
const mm = (v) => `${Number(v).toFixed(1)} MM`;

/** Hero state: frontal elevation of the design, with its real width and height. */
export function designArch(sk, design) {
  const fv = design.views.frontal, e = extent(fv), S = 6.5;
  const cx = 280, cy = 248, ox = cx - ((e.u1 - e.u0) * S) / 2, oy = cy - ((e.v1 - e.v0) * S) / 2;
  const P = ([u, v]) => [ox + (u - e.u0) * S, oy + (e.v1 - v) * S];
  const [xl, yt] = P([e.u0, e.v1]), [xr, yb] = P([e.u1, e.v0]);
  let g = drawView(sk, fv, P);
  const xm = (xl + xr) / 2;
  g += sk.shape(`M ${sk.f(xm)} ${sk.f(yt - 18)} L ${sk.f(xm)} ${sk.f(yb + 12)}`, "construction");
  g += sk.dim(xl, yb + 24, xr, yb + 24, `ARCH WIDTH ${mm(design.measures.width)}`, { side: 1 });
  g += sk.dim(xr + 18, yt, xr + 18, yb, mm(design.measures.height), { side: -1, anchor: "start", off: 8 });
  const n = design.channels.length;
  if (n) {
    const post = design.channels.reduce((a, b) => (b.x > a.x ? b : a)); // frontal u = model y
    const [px] = P([post.y, 0]);
    g += sk.callout(px, yb - 8, 522, 400, `${n} SCREW-ACCESS CHANNELS BELOW`, { anchor: "end" });
  }
  g += sk.callout(xm - 10, yt + 3, 58, 150, "ONE PIECE · 14 TEETH");
  g += titleBlock(sk, "FRONTAL ELEVATION · DESIGN FILE");
  return g;
}

/** Precision banner: occlusal plan of the design with the channels, real dimensions, and a section through a channel. */
export function designBlueprint(sk, design) {
  const ov = design.views.occlusal, e = extent(ov), S = 5.4;
  const boxW = (e.u1 - e.u0) * S, boxH = (e.v1 - e.v0) * S;
  const ox = 46 + (340 - boxW) / 2, oy = 96 + (254 - boxH) / 2;
  const P = ([u, v]) => [ox + (u - e.u0) * S, oy + (e.v1 - v) * S]; // occlusal view: u = -y, v = -x
  let g = drawView(sk, ov, P, { double: false });
  const C = design.channels.map((c) => ({ ...c, px: P([-c.y, -c.x]) }));
  for (const { px: [x, y] } of C) {
    g += sk.shape(`M ${sk.f(x - 7)} ${sk.f(y)} a 7 7 0 1 0 14 0 a 7 7 0 1 0 -14 0`, "accent");
    g += sk.shape(`M ${sk.f(x - 11)} ${sk.f(y)} L ${sk.f(x + 11)} ${sk.f(y)} M ${sk.f(x)} ${sk.f(y - 11)} L ${sk.f(x)} ${sk.f(y + 11)}`, "construction");
  }
  const sec = design.section;
  const [xl, yt] = P([e.u0, e.v1]), [xr, yb] = P([e.u1, e.v0]);
  if (sec && C.length) {
    // cutting line A–A through the most posterior channel, along the section plane
    const post = C.reduce((a, b) => (b.x > a.x ? b : a)); const [x, y] = post.px; const L = 9;
    const dx = -sec.ex[1] * S, dy = sec.ex[0] * S;
    g += sk.shape(`M ${sk.f(x - dx * L)} ${sk.f(y - dy * L)} L ${sk.f(x + dx * L)} ${sk.f(y + dy * L)}`, "construction");
    g += sk.text(x - dx * (L + 2.4), y - dy * (L + 2.4) + 3, "A", { anchor: "middle" });
    g += sk.text(x + dx * (L + 2.4), y + dy * (L + 2.4) + 3, "A", { anchor: "middle" });
  }
  g += sk.dim(xl, yb + 16, xr, yb + 16, `ARCH WIDTH ${mm(design.measures.width)}`, { side: 1 });
  if (C.length > 1) {
    const ya = Math.min(...C.map((c) => c.px[1])), yp = Math.max(...C.map((c) => c.px[1])), xd = xr + 14;
    for (const { px: [x, y] } of C) if (y === ya || y === yp) g += sk.shape(`M ${sk.f(x + 12)} ${sk.f(y)} L ${sk.f(xd)} ${sk.f(y)}`, "construction");
    g += sk.dim(xd, ya, xd, yp, `A-P SPREAD ${mm(design.measures.apSpread)}`, { side: -1, anchor: "start", off: 8 });
  }
  if (sec) {
    // section inset, bottom right: exact cut face, hatched
    const ix = 394, iy = 304, iw = 112, ih = 116; const sw = sec.x1 - sec.x0, sh = sec.y1 - sec.y0; const Ss = Math.min(iw / sw, ih / sh);
    const Q = ([x, y]) => [ix + (iw - sw * Ss) / 2 + (x - sec.x0) * Ss, iy + (ih - sh * Ss) / 2 + (sec.y1 - y) * Ss];
    const loop = sec.loops[0].map(Q);
    g += sk.shape(sk.toD(loop, true), "soft");
    g += sk.hatch(loop, { angle: 45, spacing: 5 });
    g += sk.stroke(loop, { role: "ink", amp: 0.3, close: true });
    g += sk.text(ix + iw / 2, iy - 10, "SECTION A-A", { anchor: "middle" });
    g += sk.text(ix + iw / 2, iy + ih + 16, "SCREW CHANNEL", { anchor: "middle" });
  }
  g += `<g transform="translate(26 40)">` + sk.text(0, 0, `MANDIBLE · ${C.length} CHANNELS`) + sk.text(0, 16, `DESIGN FILE · ${design.triangles.toLocaleString("en-US")} FACETS`) + sk.text(0, 32, `${mm(design.measures.width)} × ${mm(design.measures.depth)} × ${mm(design.measures.height)}`) + `</g>`;
  g += sk.text(26, 450, "OCCLUSAL PLAN · SECTION A-A · FROM THE DESIGN FILE");
  return g;
}
