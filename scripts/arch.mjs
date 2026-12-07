// Generates the hero "case plan" visual and writes it into public/index.html
// between <!--ARCH--> and <!--/ARCH-->. The arch is drawn with the same tapered
// stroke as the logo's "A". Run: node scripts/arch.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { cubic, taperedPath } from "./lib/stroke.mjs";

const W = 560, H = 470;
// Dental arch viewed from above: posterior at the bottom, anterior at the top.
const curve = cubic([92, 440], [92, 60], [468, 60], [468, 440]);

// Arch stroke: thin at the posterior ends, fullest at the anterior — like the mark.
const centre = [];
for (let i = 0; i <= 120; i++) centre.push(curve.at(curve.tAtLength((curve.total * i) / 120)));
const archD = taperedPath(centre, (t) => 3 + 11 * Math.pow(1 - Math.abs(2 * t - 1), 1.25));

const TEETH = 14, IMPLANTS = new Set([1, 4, 6, 7, 9, 12]);
const nodes = [];
for (let i = 0; i < TEETH; i++) {
  const t = curve.tAtLength(curve.total * (0.06 + 0.88 * (i / (TEETH - 1))));
  const { x, y } = curve.at(t); const [dx, dy] = curve.tangent(t);
  nodes.push({ x: +x.toFixed(1), y: +y.toFixed(1), angle: +((Math.atan2(dy, dx) * 180) / Math.PI).toFixed(1), implant: IMPLANTS.has(i) });
}
const f = (n) => n.toFixed(1);
// Position with a wrapper <g>; the inner element is the one CSS animates, so transforms never collide.
const teeth = nodes.map((n, i) => `<g transform="translate(${n.x} ${n.y}) rotate(${n.angle})"><rect class="tooth" x="-13" y="-9" width="26" height="18" rx="7" style="--i:${i}"/></g>`).join("\n      ");
const implants = nodes.filter((n) => n.implant).map((n, i) => `<g transform="translate(${n.x} ${n.y})"><g class="implant" style="--i:${i}"><circle class="ring" r="13"/><circle class="core" r="5.5"/><circle class="dot" r="1.8"/></g></g>`).join("\n      ");
const molarL = nodes[1], molarR = nodes[12], anterior = curve.at(0.5);

const svg = `<svg class="arch" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="arch-title arch-desc">
      <title id="arch-title">Digital full-arch case plan</title>
      <desc id="arch-desc">Top-down illustration of a maxillary arch with fourteen restored teeth and six implant positions being verified by a scan.</desc>
      <defs>
        <pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="rgba(0,32,91,.12)"/></pattern>
        <linearGradient id="scan" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3870b8" stop-opacity="0"/><stop offset="1" stop-color="#3870b8" stop-opacity=".14"/></linearGradient>
        <clipPath id="frame"><rect width="${W}" height="${H}"/></clipPath>
      </defs>
      <rect width="${W}" height="${H}" fill="url(#grid)"/>
      <g clip-path="url(#frame)"><g class="scanner" transform="translate(0 -70)"><rect class="scan-band" x="0" y="0" width="${W}" height="70"/><line class="scan-line" x1="0" y1="70" x2="${W}" y2="70"/></g></g>
      <line class="guide" x1="${f(anterior.x)}" y1="40" x2="${f(anterior.x)}" y2="${H - 24}"/>
      <line class="guide" x1="${f(molarL.x)}" y1="${f(molarL.y)}" x2="${f(molarR.x)}" y2="${f(molarR.y)}"/>
      <text class="label" x="${f(anterior.x + 10)}" y="${H - 30}">MIDLINE</text>
      <text class="label" x="${f((molarL.x + molarR.x) / 2)}" y="${f(molarL.y - 12)}" text-anchor="middle">INTER-MOLAR WIDTH</text>
      <path class="arch-stroke" d="${archD}"/>
      ${teeth}
      ${implants}
      <g class="corner" transform="translate(22 22)"><path d="M0 14V0h14"/></g>
      <g class="corner" transform="translate(${W - 22} 22) scale(-1 1)"><path d="M0 14V0h14"/></g>
      <g class="corner" transform="translate(22 ${H - 22}) scale(1 -1)"><path d="M0 14V0h14"/></g>
      <g class="corner" transform="translate(${W - 22} ${H - 22}) scale(-1 -1)"><path d="M0 14V0h14"/></g>
    </svg>`;

const file = new URL("../public/index.html", import.meta.url);
const html = readFileSync(file, "utf8");
const out = html.replace(/<!--ARCH-->[\s\S]*?<!--\/ARCH-->/, `<!--ARCH-->\n    ${svg}\n    <!--/ARCH-->`);
if (out === html) throw new Error("ARCH markers not found in public/index.html");
writeFileSync(file, out);
console.log(`arch written: ${nodes.length} teeth, ${nodes.filter((n) => n.implant).length} implants`);
