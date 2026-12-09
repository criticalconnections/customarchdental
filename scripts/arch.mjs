// Generates the illustrations and writes them into public/index.html:
//   <!--ARCH-->      hero sketchbook: one hand-drawn technical sketch per rotating specialty
//   <!--STORY-->     scroll-scrubbed workflow visual (scan → design → fabricate → deliver), top-down arch
//   <!--GRID-->      perspective grid behind the workflow headline (draws in with scroll)
//   <!--BLUEPRINT--> exploded full-arch elevation for the precision banner (draws in with scroll)
// Run: node scripts/arch.mjs            (rewrites public/index.html)
//      node scripts/arch.mjs --export DIR   (also writes standalone SVGs with inline styles, for design tools)
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { cubic, taperedPath } from "./lib/stroke.mjs";
import { heroStates, blueprint } from "./drawings.mjs";

const W = 560, H = 470;
const f = (n) => n.toFixed(1);
// Optional: line work traced from the lab's own design file (node scripts/mesh-sketch.mjs design.stl)
const designFile = new URL("./data/design.json", import.meta.url);
const design = existsSync(designFile) ? JSON.parse(readFileSync(designFile, "utf8")) : null;

// ---------------------------------------------------------------- shared frame
const gridDefs = `<pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="rgba(0,32,91,.12)"/></pattern>`;
const cornerAttrs = (inline) => inline ? `fill="none" stroke="rgba(0,32,91,.3)" stroke-width="1.25" stroke-linecap="round"` : "";
const corners = (inline = false) => `<g class="corner" transform="translate(22 22)"><path d="M0 14V0h14" ${cornerAttrs(inline)}/></g>
      <g class="corner" transform="translate(${W - 22} 22) scale(-1 1)"><path d="M0 14V0h14" ${cornerAttrs(inline)}/></g>
      <g class="corner" transform="translate(22 ${H - 22}) scale(1 -1)"><path d="M0 14V0h14" ${cornerAttrs(inline)}/></g>
      <g class="corner" transform="translate(${W - 22} ${H - 22}) scale(-1 -1)"><path d="M0 14V0h14" ${cornerAttrs(inline)}/></g>`;
const pill = (text, inline = false, x = 28, y = 42) => {
  const w = text.length * 7.1 + 30;
  return inline
    ? `<g transform="translate(${x} ${y})"><rect width="${f(w)}" height="24" rx="12" fill="#00205B"/><text x="14" y="16" font-family="Manrope, Inter, sans-serif" font-size="9" font-weight="600" letter-spacing="1.3" fill="#fff">${text}</text></g>`
    : `<g class="st-label" transform="translate(${x} ${y})"><rect width="${f(w)}" height="24" rx="12"/><text x="14" y="16">${text}</text></g>`;
};

// ---------------------------------------------------------------- hero sketchbook
const STATES = [
  ["arch", design ? "FULL ARCH · ONE PIECE" : "FULL ARCH · HYBRID · FRONTAL"],
  ["crown", "SINGLE CROWN · TOOTH 30"],
  ["denture", "COMPLETE DENTURE · LATERAL"],
  ["bridge", "IMPLANT BRIDGE · 3 UNITS"],
  ["guide", "SURGICAL GUIDE · SECTION"],
];
const heroSketches = heroStates("class", 11, design);
const hero = `<svg class="arch" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="arch-title arch-desc">
      <title id="arch-title">Case sketches</title>
      <desc id="arch-desc">Hand-drawn technical sketches that change with the headline: a one-piece full-arch prosthesis seen from the front, a single crown lifted off its prepared tooth, a complete upper denture in profile, a three-unit bridge on two implants, and a surgical guide in cross-section.</desc>
      <defs>
        ${gridDefs}
        <linearGradient id="scan" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3870b8" stop-opacity="0"/><stop offset="1" stop-color="#3870b8" stop-opacity=".14"/></linearGradient>
        <clipPath id="frame"><rect width="${W}" height="${H}"/></clipPath>
      </defs>
      <rect width="${W}" height="${H}" fill="url(#grid)"/>
      <g clip-path="url(#frame)"><g class="scanner" transform="translate(0 -70)"><rect class="scan-band" x="0" y="0" width="${W}" height="70"/><line class="scan-line" x1="0" y1="70" x2="${W}" y2="70"/></g></g>
      ${STATES.map(([k, label]) => `<g class="st st-${k}">\n        ${heroSketches[k]}\n        ${pill(label)}\n      </g>`).join("\n      ")}
      ${corners()}
    </svg>`;

// ---------------------------------------------------------------- story visual (top-down arch, scrubbed by scroll)
// Dental arch viewed from above: posterior at the bottom, anterior at the top.
const curve = cubic([92, 440], [92, 60], [468, 60], [468, 440]);
const samples = (n) => { const pts = []; for (let i = 0; i <= n; i++) pts.push(curve.at(curve.tAtLength((curve.total * i) / n))); return pts; };
const centre = samples(120);
const archD = taperedPath(centre, (t) => 3 + 11 * Math.pow(1 - Math.abs(2 * t - 1), 1.25));
const centreD = "M " + centre.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" L ");
const TEETH = 14, IMPLANTS = new Set([1, 4, 6, 7, 9, 12]);
const nodes = [];
for (let i = 0; i < TEETH; i++) {
  const t = curve.tAtLength(curve.total * (0.06 + 0.88 * (i / (TEETH - 1))));
  const { x, y } = curve.at(t); const [dx, dy] = curve.tangent(t);
  const len = Math.hypot(dx, dy);
  nodes.push({ x: +x.toFixed(1), y: +y.toFixed(1), angle: +((Math.atan2(dy, dx) * 180) / Math.PI).toFixed(1), nx: -dy / len, ny: dx / len, implant: IMPLANTS.has(i) });
}
const implantNodes = nodes.filter((n) => n.implant);
const molarL = nodes[1], molarR = nodes[12], anterior = curve.at(0.5);
const at = (n) => `transform="translate(${n.x} ${n.y})"`;
const toothRect = (n, cls, extra = "") => `<g transform="translate(${n.x} ${n.y}) rotate(${n.angle})"><rect class="${cls}" x="-13" y="-9" width="26" height="18" rx="7"${extra}/></g>`;
const guides = `<line class="guide" x1="${f(anterior.x)}" y1="40" x2="${f(anterior.x)}" y2="${H - 24}"/>
      <line class="guide" x1="${f(molarL.x)}" y1="${f(molarL.y)}" x2="${f(molarR.x)}" y2="${f(molarR.y)}"/>
      <text class="label" x="${f(anterior.x + 10)}" y="${H - 30}">MIDLINE</text>
      <text class="label" x="${f((molarL.x + molarR.x) / 2)}" y="${f(molarL.y - 12)}" text-anchor="middle">INTER-MOLAR WIDTH</text>`;

let seed = 7;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const points = [];
for (let i = 0; i < 90; i++) {
  const s = 0.03 + 0.94 * rnd();
  const t = curve.tAtLength(curve.total * s);
  const p = curve.at(t); const [dx, dy] = curve.tangent(t); const len = Math.hypot(dx, dy);
  const off = (rnd() - 0.5) * 22;
  points.push({ s, x: p.x + (-dy / len) * off, y: p.y + (dx / len) * off, r: 1 + rnd() * 1.3 });
}
points.sort((a, b) => a.s - b.s);
const cloud = points.map((p, i) => `<circle class="pt" cx="${f(p.x)}" cy="${f(p.y)}" r="${f(p.r)}" style="--i:${i}"/>`).join("");
const targets = implantNodes.map((n, i) => `<g ${at(n)}><g class="target" style="--i:${i}"><circle r="13"/><line x1="-17" y1="0" x2="-9" y2="0"/><line x1="9" y1="0" x2="17" y2="0"/><line x1="0" y1="-17" x2="0" y2="-9"/><line x1="0" y1="9" x2="0" y2="17"/></g></g>`).join("\n        ");
const storyTeeth = nodes.map((n, i) => toothRect(n, "tooth", ` pathLength="1" style="--i:${i}"`)).join("\n        ");
const hatchTeeth = nodes.map((n, i) => toothRect(n, "hatch", ` style="--i:${i}"`)).join("\n        ");
const checks = implantNodes.map((n, i) => `<g ${at(n)}><g class="check" style="--i:${i}"><circle r="11"/><path d="M-4.5 0.5l3 3 6-7"/></g></g>`).join("\n        ");

const story = `<svg class="story-svg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="story-title story-desc">
      <title id="story-title">Case progress: scan, design, fabricate, deliver</title>
      <desc id="story-desc">A top-down plan of the same arch moving through capture, digital design, milling and final verification as the page scrolls.</desc>
      <defs>
        ${gridDefs}
        <pattern id="hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="4" stroke="#3870b8" stroke-width="1" stroke-opacity=".55"/></pattern>
        <linearGradient id="scan2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3870b8" stop-opacity="0"/><stop offset="1" stop-color="#3870b8" stop-opacity=".16"/></linearGradient>
        <clipPath id="frame2"><rect width="${W}" height="${H}"/></clipPath>
      </defs>
      <path id="story-centre" d="${centreD}" fill="none" stroke="none"/>
      <rect width="${W}" height="${H}" fill="url(#grid)"/>
      ${guides}
      <g class="s-scan">
        <g clip-path="url(#frame2)"><g class="scanner2" transform="translate(0 -80)"><rect class="scan-band" x="0" y="0" width="${W}" height="80" fill="url(#scan2)"/><line class="scan-line" x1="0" y1="80" x2="${W}" y2="80"/></g></g>
        <g class="cloud">${cloud}</g>
        ${targets}
      </g>
      <g class="s-design">
        <path class="arch-stroke" d="${archD}"/>
        ${storyTeeth}
      </g>
      <g class="s-fab">
        <path class="arch-done" d="${archD}"/>
        ${hatchTeeth}
        <g class="mill"><circle class="mill-ring" r="10"/><circle class="mill-core" r="2.6"/><line x1="-14" y1="0" x2="-10" y2="0"/><line x1="10" y1="0" x2="14" y2="0"/><line x1="0" y1="-14" x2="0" y2="-10"/><line x1="0" y1="10" x2="0" y2="14"/></g>
      </g>
      <g class="s-verify">
        ${checks}
        <g transform="translate(28 34)"><g class="badge"><rect width="156" height="26" rx="13"/><circle cx="14" cy="13" r="3.5"/><text x="27" y="17">PASSIVE FIT VERIFIED</text></g></g>
      </g>
      ${corners()}
    </svg>`;

// ---------------------------------------------------------------- perspective grid (workflow backdrop)
const GW = 1440, GH = 640, VP = { x: 720, y: -260 };
const gridLines = [];
for (let i = 0; i <= 13; i++) { const y = 60 + 580 * Math.pow(i / 13, 1.9); gridLines.push({ d: `M 0 ${f(y)} H ${GW}`, i }); }
for (let j = -10; j <= 10; j++) {
  const xb = 720 + j * 150; // where the line meets the bottom edge
  const t0 = (60 - VP.y) / (GH - VP.y); const x0 = VP.x + (xb - VP.x) * t0;
  gridLines.push({ d: `M ${f(x0)} 60 L ${f(xb)} ${GH}`, i: 14 + Math.abs(j) });
}
const grid = `<svg class="pgrid" viewBox="0 0 ${GW} ${GH}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <radialGradient id="pgrid-fade" cx="50%" cy="38%" r="62%"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".55" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
        <mask id="pgrid-mask"><rect width="${GW}" height="${GH}" fill="url(#pgrid-fade)"/></mask>
      </defs>
      <g mask="url(#pgrid-mask)">
        ${gridLines.map((l) => `<path d="${l.d}" pathLength="1" style="--i:${l.i}"/>`).join("\n        ")}
      </g>
    </svg>`;

// ---------------------------------------------------------------- precision banner: exploded hybrid elevation
const bp = `<svg class="blueprint-svg" viewBox="0 0 ${W} ${H}" aria-hidden="true">
      ${blueprint("class", design)}
    </svg>`;

// ---------------------------------------------------------------- write
const file = new URL("../public/index.html", import.meta.url);
let html = readFileSync(file, "utf8");
const inject = (tag, svg) => {
  const re = new RegExp(`<!--${tag}-->[\\s\\S]*?<!--/${tag}-->`);
  if (!re.test(html)) throw new Error(`${tag} markers not found in public/index.html`);
  html = html.replace(re, `<!--${tag}-->\n    ${svg}\n    <!--/${tag}-->`);
};
inject("ARCH", hero);
inject("STORY", story);
inject("GRID", grid);
inject("BLUEPRINT", bp);
writeFileSync(file, html);
console.log(`index.html written (${design ? "design file: " + design.source : "synthetic drawings"}): ${STATES.length} hero sketches, ${nodes.length} story teeth, ${gridLines.length} grid lines, blueprint ${bp.length} chars`);

// Optional: standalone SVGs with inline styling (no site CSS needed)
const exp = process.argv.indexOf("--export");
if (exp > -1 && process.argv[exp + 1]) {
  const dir = process.argv[exp + 1];
  mkdirSync(dir, { recursive: true });
  const inlineSketches = heroStates("inline", 11, design);
  const paper = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">\n<defs>${gridDefs}</defs>\n<rect width="${W}" height="${H}" fill="#fff"/><rect width="${W}" height="${H}" fill="url(#grid)"/>\n${inner}\n${corners(true)}\n</svg>\n`;
  for (const [k, label] of STATES) writeFileSync(join(dir, `hero-${k}.svg`), paper(`${inlineSketches[k]}\n${pill(label, true)}`));
  writeFileSync(join(dir, "blueprint.svg"), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">\n${blueprint("inline", design)}\n</svg>\n`);
  console.log(`exported ${STATES.length + 1} standalone SVGs to ${dir}`);
}
