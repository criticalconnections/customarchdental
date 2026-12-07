// Generates the arch visuals and writes them into public/index.html:
//   <!--ARCH-->  …  <!--/ARCH-->    hero case-plan panel
//   <!--STORY--> … <!--/STORY-->    scroll-scrubbed workflow visual (scan → design → fabricate → deliver)
// Both use the same tapered stroke as the logo's "A". Run: node scripts/arch.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { cubic, taperedPath } from "./lib/stroke.mjs";

const W = 560, H = 470;
// Dental arch viewed from above: posterior at the bottom, anterior at the top.
const curve = cubic([92, 440], [92, 60], [468, 60], [468, 440]);

const centre = [];
for (let i = 0; i <= 120; i++) centre.push(curve.at(curve.tAtLength((curve.total * i) / 120)));
const archD = taperedPath(centre, (t) => 3 + 11 * Math.pow(1 - Math.abs(2 * t - 1), 1.25));
const centreD = "M " + centre.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" L ");

const TEETH = 14, IMPLANTS = new Set([1, 4, 6, 7, 9, 12]);
const nodes = [];
for (let i = 0; i < TEETH; i++) {
  const t = curve.tAtLength(curve.total * (0.06 + 0.88 * (i / (TEETH - 1))));
  const { x, y } = curve.at(t); const [dx, dy] = curve.tangent(t);
  nodes.push({ x: +x.toFixed(1), y: +y.toFixed(1), angle: +((Math.atan2(dy, dx) * 180) / Math.PI).toFixed(1), implant: IMPLANTS.has(i) });
}
const f = (n) => n.toFixed(1);
const implantNodes = nodes.filter((n) => n.implant);
const molarL = nodes[1], molarR = nodes[12], anterior = curve.at(0.5);

const at = (n) => `transform="translate(${n.x} ${n.y})"`;
const corners = `<g class="corner" transform="translate(22 22)"><path d="M0 14V0h14"/></g>
      <g class="corner" transform="translate(${W - 22} 22) scale(-1 1)"><path d="M0 14V0h14"/></g>
      <g class="corner" transform="translate(22 ${H - 22}) scale(1 -1)"><path d="M0 14V0h14"/></g>
      <g class="corner" transform="translate(${W - 22} ${H - 22}) scale(-1 -1)"><path d="M0 14V0h14"/></g>`;
const guides = `<line class="guide" x1="${f(anterior.x)}" y1="40" x2="${f(anterior.x)}" y2="${H - 24}"/>
      <line class="guide" x1="${f(molarL.x)}" y1="${f(molarL.y)}" x2="${f(molarR.x)}" y2="${f(molarR.y)}"/>
      <text class="label" x="${f(anterior.x + 10)}" y="${H - 30}">MIDLINE</text>
      <text class="label" x="${f((molarL.x + molarR.x) / 2)}" y="${f(molarL.y - 12)}" text-anchor="middle">INTER-MOLAR WIDTH</text>`;
const gridDefs = `<pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="rgba(0,32,91,.12)"/></pattern>`;

// ---------------------------------------------------------------- hero panel
const heroTeeth = nodes.map((n, i) => `<g transform="translate(${n.x} ${n.y}) rotate(${n.angle})"><rect class="tooth" x="-13" y="-9" width="26" height="18" rx="7" style="--i:${i}"/></g>`).join("\n      ");
const heroImplants = implantNodes.map((n, i) => `<g ${at(n)}><g class="implant" style="--i:${i}"><circle class="ring" r="13"/><circle class="core" r="5.5"/><circle class="dot" r="1.8"/></g></g>`).join("\n      ");
const hero = `<svg class="arch" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="arch-title arch-desc">
      <title id="arch-title">Digital full-arch case plan</title>
      <desc id="arch-desc">Top-down illustration of a maxillary arch with fourteen restored teeth and six implant positions being verified by a scan.</desc>
      <defs>
        ${gridDefs}
        <linearGradient id="scan" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3870b8" stop-opacity="0"/><stop offset="1" stop-color="#3870b8" stop-opacity=".14"/></linearGradient>
        <clipPath id="frame"><rect width="${W}" height="${H}"/></clipPath>
      </defs>
      <rect width="${W}" height="${H}" fill="url(#grid)"/>
      <g clip-path="url(#frame)"><g class="scanner" transform="translate(0 -70)"><rect class="scan-band" x="0" y="0" width="${W}" height="70"/><line class="scan-line" x1="0" y1="70" x2="${W}" y2="70"/></g></g>
      ${guides}
      <path class="arch-stroke" d="${archD}"/>
      ${heroTeeth}
      ${heroImplants}
      ${corners}
    </svg>`;

// ---------------------------------------------------------------- story visual
// Scan point cloud: deterministic pseudo-random points hugging the arch, ordered along it.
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
const storyTeeth = nodes.map((n, i) => `<g transform="translate(${n.x} ${n.y}) rotate(${n.angle})"><rect class="tooth" pathLength="1" x="-13" y="-9" width="26" height="18" rx="7" style="--i:${i}"/></g>`).join("\n        ");
const hatchTeeth = nodes.map((n, i) => `<g transform="translate(${n.x} ${n.y}) rotate(${n.angle})"><rect class="hatch" x="-13" y="-9" width="26" height="18" rx="7" style="--i:${i}"/></g>`).join("\n        ");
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

const file = new URL("../public/index.html", import.meta.url);
let html = readFileSync(file, "utf8");
const inject = (tag, svg) => {
  const re = new RegExp(`<!--${tag}-->[\\s\\S]*?<!--/${tag}-->`);
  if (!re.test(html)) throw new Error(`${tag} markers not found in public/index.html`);
  html = html.replace(re, `<!--${tag}-->\n    ${svg}\n    <!--/${tag}-->`);
};
inject("ARCH", hero);
inject("STORY", story);
writeFileSync(file, html);
console.log(`arch written: ${nodes.length} teeth, ${implantNodes.length} implants, ${points.length} scan points`);
