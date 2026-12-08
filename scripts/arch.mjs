// Generates the arch visuals and writes them into public/index.html:
//   <!--ARCH-->      hero case-plan panel, with one state group per rotating specialty
//   <!--STORY-->     scroll-scrubbed workflow visual (scan → design → fabricate → deliver)
//   <!--GRID-->      perspective grid behind the workflow headline (draws in with scroll)
//   <!--BLUEPRINT--> dimensioned technical drawing for the statement banner
// All share the tapered stroke of the logo's "A". Run: node scripts/arch.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { cubic, taperedPath } from "./lib/stroke.mjs";

const W = 560, H = 470;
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
const f = (n) => n.toFixed(1);
const implantNodes = nodes.filter((n) => n.implant);
const molarL = nodes[1], molarR = nodes[12], anterior = curve.at(0.5);
const at = (n) => `transform="translate(${n.x} ${n.y})"`;
const toothRect = (n, cls, extra = "") => `<g transform="translate(${n.x} ${n.y}) rotate(${n.angle})"><rect class="${cls}" x="-13" y="-9" width="26" height="18" rx="7"${extra}/></g>`;

const corners = `<g class="corner" transform="translate(22 22)"><path d="M0 14V0h14"/></g>
      <g class="corner" transform="translate(${W - 22} 22) scale(-1 1)"><path d="M0 14V0h14"/></g>
      <g class="corner" transform="translate(22 ${H - 22}) scale(1 -1)"><path d="M0 14V0h14"/></g>
      <g class="corner" transform="translate(${W - 22} ${H - 22}) scale(-1 -1)"><path d="M0 14V0h14"/></g>`;
const guides = `<line class="guide" x1="${f(anterior.x)}" y1="40" x2="${f(anterior.x)}" y2="${H - 24}"/>
      <line class="guide" x1="${f(molarL.x)}" y1="${f(molarL.y)}" x2="${f(molarR.x)}" y2="${f(molarR.y)}"/>
      <text class="label" x="${f(anterior.x + 10)}" y="${H - 30}">MIDLINE</text>
      <text class="label" x="${f((molarL.x + molarR.x) / 2)}" y="${f(molarL.y - 12)}" text-anchor="middle">INTER-MOLAR WIDTH</text>`;
const gridDefs = `<pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="rgba(0,32,91,.12)"/></pattern>`;
const pill = (text, x = 28, y = 42) => { const w = text.length * 7.1 + 30; return `<g class="st-label" transform="translate(${x} ${y})"><rect width="${f(w)}" height="24" rx="12"/><text x="14" y="16">${text}</text></g>`; };

// ---------------------------------------------------------------- hero panel
const heroTeeth = nodes.map((n, i) => toothRect(n, "tooth", ` style="--i:${i}"`)).join("\n        ");
const heroImplants = implantNodes.map((n, i) => `<g ${at(n)}><g class="implant" style="--i:${i}"><circle class="ring" r="13"/><circle class="core" r="5.5"/><circle class="dot" r="1.8"/></g></g>`).join("\n        ");

// State: single crown on tooth index 10 (upper right premolar region)
const crownIdx = 10, cn = nodes[crownIdx];
const crownCallout = { x: cn.x - cn.nx * 44, y: cn.y - cn.ny * 44 };
const stCrown = `<g class="st st-crown">
        ${toothRect(cn, "hl")}
        <line class="lead" x1="${f(cn.x - cn.nx * 14)}" y1="${f(cn.y - cn.ny * 14)}" x2="${f(crownCallout.x)}" y2="${f(crownCallout.y)}"/>
        <circle class="lead-dot" cx="${f(crownCallout.x)}" cy="${f(crownCallout.y)}" r="2.2"/>
        <text class="label" x="${f(crownCallout.x)}" y="${f(crownCallout.y - 9)}" text-anchor="middle">#3 · 0.6 MM MARGIN</text>
        ${pill("SINGLE UNIT · FULL-CONTOUR ZIRCONIA")}
      </g>`;

// State: 3-unit screw-retained bridge on the anterior (indices 6,7,8), implants at 6 and 8
const bridgeIdx = [6, 7, 8];
const bLeft = nodes[6], bRight = nodes[8];
const stBridge = `<g class="st st-bridge">
        ${bridgeIdx.map((i) => toothRect(nodes[i], "hl")).join("\n        ")}
        ${[bLeft, bRight].map((n) => `<g ${at(n)}><circle class="ring" r="13"/><circle class="core" r="5.5"/></g>`).join("\n        ")}
        <path class="bracket" d="M ${f(bLeft.x - 4)} ${f(bLeft.y - 30)} v -14 H ${f(bRight.x + 4)} v 14"/>
        <text class="label" x="${f((bLeft.x + bRight.x) / 2)}" y="${f(bLeft.y - 52)}" text-anchor="middle">3 UNITS · 2 IMPLANTS</text>
        ${pill("IMPLANT BRIDGE · SCREW-RETAINED")}
      </g>`;

// State: complete denture — a soft base following the arch under the teeth
const baseD = taperedPath(centre, (t) => 22 + 18 * Math.pow(1 - Math.abs(2 * t - 1), 0.8));
const stDenture = `<g class="st st-denture">
        <path class="base" d="${baseD}"/>
        <path class="base-edge" d="${centreD}"/>
        ${pill("COMPLETE DENTURE · MILLED PMMA")}
      </g>`;

// State: surgical guide — sleeves at the planned sites and a guide outline around the arch
const outlineD = taperedPath(centre, () => 54);
const stGuide = `<g class="st st-guide">
        <path class="outline" d="${outlineD}"/>
        ${implantNodes.map((n) => `<g ${at(n)}><circle class="sleeve" r="11"/><circle class="sleeve-in" r="5"/><line x1="-15" y1="0" x2="15" y2="0"/><line x1="0" y1="-15" x2="0" y2="15"/></g>`).join("\n        ")}
        ${pill("SURGICAL GUIDE · 6 SLEEVES")}
      </g>`;

const hero = `<svg class="arch" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="arch-title arch-desc">
      <title id="arch-title">Digital case plan</title>
      <desc id="arch-desc">Top-down illustration of a maxillary arch. As the headline rotates, the plan highlights a full arch on six implants, a single crown, a complete denture, a three-unit implant bridge, or a surgical guide.</desc>
      <defs>
        ${gridDefs}
        <linearGradient id="scan" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3870b8" stop-opacity="0"/><stop offset="1" stop-color="#3870b8" stop-opacity=".14"/></linearGradient>
        <clipPath id="frame"><rect width="${W}" height="${H}"/></clipPath>
      </defs>
      <rect width="${W}" height="${H}" fill="url(#grid)"/>
      <g clip-path="url(#frame)"><g class="scanner" transform="translate(0 -70)"><rect class="scan-band" x="0" y="0" width="${W}" height="70"/><line class="scan-line" x1="0" y1="70" x2="${W}" y2="70"/></g></g>
      ${guides}
      ${stDenture}
      <path class="arch-stroke" d="${archD}"/>
      <g class="teeth">
        ${heroTeeth}
      </g>
      <g class="st st-arch">
        ${heroImplants}
        ${pill("FULL ARCH · 6 IMPLANTS · ZIRCONIA")}
      </g>
      ${stCrown}
      ${stBridge}
      ${stGuide}
      ${corners}
    </svg>`;

// ---------------------------------------------------------------- story visual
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
      <desc id="story-desc">The same arch moving through capture, digital design, milling and final verification as the page scrolls.</desc>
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
      ${corners}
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

// ---------------------------------------------------------------- blueprint drawing (statement banner)
const dim = (x1, y1, x2, y2, label, side = 1, anchor = "middle") => {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2; const dx = x2 - x1, dy = y2 - y1; const len = Math.hypot(dx, dy); const nx = -dy / len, ny = dx / len;
  const tick = (x, y) => `<line x1="${f(x + nx * 6)}" y1="${f(y + ny * 6)}" x2="${f(x - nx * 6)}" y2="${f(y - ny * 6)}"/>`;
  const off = anchor === "middle" ? 14 : 10;
  return `<g class="dim"><line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}"/>${tick(x1, y1)}${tick(x2, y2)}<text x="${f(mx + nx * off * side)}" y="${f(my + ny * off * side + 3)}" text-anchor="${anchor}">${label}</text></g>`;
};
const molarMid = { x: (molarL.x + molarR.x) / 2, y: molarL.y };
const bp = `<svg class="blueprint-svg" viewBox="-40 0 640 470" aria-hidden="true">
      <path class="bp-arch" d="${centreD}"/>
      ${nodes.map((n) => toothRect(n, "bp-tooth")).join("\n      ")}
      ${implantNodes.map((n, i) => `<g ${at(n)} class="bp-implant" style="--i:${i}"><circle r="13"/><circle r="5"/><line x1="-19" y1="0" x2="19" y2="0"/><line x1="0" y1="-19" x2="0" y2="19"/></g>`).join("\n      ")}
      ${dim(molarL.x, molarL.y + 70, molarR.x, molarR.y + 70, "INTER-MOLAR 52.0 MM", 1)}
      ${dim(anterior.x + 150, anterior.y, anterior.x + 150, molarMid.y, "ARCH DEPTH 38.5 MM", -1, "start")}
      ${dim(implantNodes[0].x - 34, implantNodes[0].y, implantNodes[0].x - 34, implantNodes[1].y, "A-P SPREAD", 1, "end")}
      <g class="dim"><path d="M ${f(implantNodes[2].x)} ${f(implantNodes[2].y - 40)} A 40 40 0 0 1 ${f(implantNodes[2].x + 24)} ${f(implantNodes[2].y - 32)}"/><text x="${f(implantNodes[2].x + 34)}" y="${f(implantNodes[2].y - 40)}">17°</text></g>
      <g class="dim"><line x1="${f(anterior.x)}" y1="18" x2="${f(anterior.x)}" y2="452"/><text x="${f(anterior.x + 8)}" y="448">MIDLINE</text></g>
      <g class="bp-note" transform="translate(-28 60)"><text y="0">CASE 2418 · MAXILLA</text><text y="16">SCAN 12 µm · MILL 5-AXIS</text><text y="32">TOLERANCE ±20 µm</text></g>
    </svg>`;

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
console.log(`arch written: ${nodes.length} teeth, ${implantNodes.length} implants, ${points.length} scan points, ${gridLines.length} grid lines`);
