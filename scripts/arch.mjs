// Generates the hero "arch" visualisation and writes it into public/index.html
// between <!--ARCH--> and <!--/ARCH-->. Run: node scripts/arch.mjs
import { readFileSync, writeFileSync } from "node:fs";

const W = 560, H = 470;
// Dental arch viewed from above: posterior at the bottom, anterior at the top.
const P0 = [92, 440], P1 = [92, 60], P2 = [468, 60], P3 = [468, 440];
const bez = (t) => {
  const u = 1 - t;
  return [
    u*u*u*P0[0] + 3*u*u*t*P1[0] + 3*u*t*t*P2[0] + t*t*t*P3[0],
    u*u*u*P0[1] + 3*u*u*t*P1[1] + 3*u*t*t*P2[1] + t*t*t*P3[1],
  ];
};
const tangent = (t) => {
  const u = 1 - t;
  return [
    3*u*u*(P1[0]-P0[0]) + 6*u*t*(P2[0]-P1[0]) + 3*t*t*(P3[0]-P2[0]),
    3*u*u*(P1[1]-P0[1]) + 6*u*t*(P2[1]-P1[1]) + 3*t*t*(P3[1]-P2[1]),
  ];
};
// Arc-length parametrisation so teeth are evenly spaced.
const samples = 2000, lens = [0];
let prev = bez(0);
for (let i = 1; i <= samples; i++) { const p = bez(i / samples); lens.push(lens[i-1] + Math.hypot(p[0]-prev[0], p[1]-prev[1])); prev = p; }
const total = lens[samples];
const tAt = (s) => { let lo = 0, hi = samples; while (lo < hi) { const m = (lo+hi) >> 1; lens[m] < s ? lo = m+1 : hi = m; } return lo / samples; };

const TEETH = 14, IMPLANTS = new Set([1, 4, 6, 7, 9, 12]);
const nodes = [];
for (let i = 0; i < TEETH; i++) {
  const s = total * (0.06 + 0.88 * (i / (TEETH - 1)));
  const t = tAt(s);
  const [x, y] = bez(t); const [dx, dy] = tangent(t);
  nodes.push({ x: +x.toFixed(1), y: +y.toFixed(1), angle: +(Math.atan2(dy, dx) * 180 / Math.PI).toFixed(1), implant: IMPLANTS.has(i) });
}
const f = (n) => n.toFixed(1);
// Position with a wrapper <g>; the inner element is the one CSS animates (transform), so the two never collide.
const teeth = nodes.map((n, i) => `<g transform="translate(${n.x} ${n.y}) rotate(${n.angle})"><rect class="tooth" x="-13" y="-9" width="26" height="18" rx="6" style="--i:${i}"/></g>`).join("\n      ");
const implants = nodes.filter((n) => n.implant).map((n, i) => `<g transform="translate(${n.x} ${n.y})"><g class="implant" style="--i:${i}"><circle class="ring" r="13"/><circle class="core" r="5.5"/><circle class="dot" r="2"/></g></g>`).join("\n      ");
const molarL = nodes[1], molarR = nodes[12], anterior = bez(0.5);

const svg = `<svg class="arch" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="arch-title arch-desc">
      <title id="arch-title">Digital full-arch case plan</title>
      <desc id="arch-desc">Top-down illustration of a maxillary arch with fourteen restored teeth and six implant positions being verified by a scan.</desc>
      <defs>
        <pattern id="grid" width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="rgba(255,255,255,.08)"/></pattern>
        <linearGradient id="arch-stroke" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3ee0ff"/><stop offset="1" stop-color="#7cf2c4"/></linearGradient>
        <linearGradient id="scan" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3ee0ff" stop-opacity="0"/><stop offset=".5" stop-color="#3ee0ff" stop-opacity=".55"/><stop offset="1" stop-color="#3ee0ff" stop-opacity="0"/></linearGradient>
        <clipPath id="frame"><rect width="${W}" height="${H}" rx="18"/></clipPath>
      </defs>
      <rect width="${W}" height="${H}" rx="18" fill="url(#grid)"/>
      <g clip-path="url(#frame)"><rect class="scanline" x="0" y="-90" width="${W}" height="90" fill="url(#scan)"/></g>
      <line class="guide" x1="${f(anterior[0])}" y1="40" x2="${f(anterior[0])}" y2="${H-24}"/>
      <line class="guide" x1="${f(molarL.x)}" y1="${f(molarL.y)}" x2="${f(molarR.x)}" y2="${f(molarR.y)}"/>
      <text class="label" x="${f(anterior[0]+8)}" y="${H-30}">MIDLINE</text>
      <text class="label" x="${f((molarL.x+molarR.x)/2)}" y="${f(molarL.y-10)}" text-anchor="middle">INTER-MOLAR WIDTH</text>
      <path class="arch-path" d="M ${P0.join(" ")} C ${P1.join(" ")}, ${P2.join(" ")}, ${P3.join(" ")}"/>
      ${teeth}
      ${implants}
      <g class="corner" transform="translate(22 22)"><path d="M0 14V0h14"/></g>
      <g class="corner" transform="translate(${W-22} 22) scale(-1 1)"><path d="M0 14V0h14"/></g>
      <g class="corner" transform="translate(22 ${H-22}) scale(1 -1)"><path d="M0 14V0h14"/></g>
      <g class="corner" transform="translate(${W-22} ${H-22}) scale(-1 -1)"><path d="M0 14V0h14"/></g>
    </svg>`;

const file = new URL("../public/index.html", import.meta.url);
const html = readFileSync(file, "utf8");
const out = html.replace(/<!--ARCH-->[\s\S]*?<!--\/ARCH-->/, `<!--ARCH-->\n    ${svg}\n    <!--/ARCH-->`);
if (out === html) throw new Error("ARCH markers not found in public/index.html");
writeFileSync(file, out);
console.log(`arch written: ${nodes.length} teeth, ${nodes.filter(n=>n.implant).length} implants`);
