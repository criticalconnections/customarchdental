// Generates every brand asset from one definition of the CAD mark:
//   public/assets/logo-mark.svg      mark only (navy C/D, blue arch)
//   public/assets/logo.svg           mark + wordmark lockup (font embedded)
//   public/assets/logo-white.svg     lockup for navy backgrounds
//   public/favicon.svg               the arch on white
//   src/brand.generated.ts           <symbol> markup for server-rendered pages
//   public/index.html, public/404.html   <symbol> injected between <!--BRAND--> markers
// Run: node scripts/brand.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { taperedPath, sample } from "./lib/stroke.mjs";

export const NAVY = "#00205B";
export const BLUE = "#3870B8";
export const BLUE_LIGHT = "#7FA8E0";

// --- Geometry (traced from the master logo; 1 unit = 1 px of the 1536×1024 original) ---
const SW = 16;            // monoline stroke width
const H = 283;            // mark height (outer)
const R = (H - SW) / 2;   // centreline radius of the C / D bowls = 133.5
const C_CX = 141.5, C_END = 307;              // C bowl centre x, bar end x (centreline)
const D_X = 752, D_CX = 901.5, D_STEM_END = 238; // D stem x, bowl centre x, stem bottom (centreline)
const TOP = SW / 2, BOT = H - SW / 2;         // bar centrelines

// Arch "A": catenary y = 18 + 134.6 (cosh(u/100) − 1), tapered 28px → ~10px, cut at the baseline.
const A_CX = 527, A_APEX = 18, A_AMP = 134.6, A_SCALE = 100, A_HALF = 175;
const archCentre = (u) => ({ x: A_CX + u, y: A_APEX + A_AMP * (Math.cosh(u / A_SCALE) - 1) });
const archWidth = (_t, p) => { const t = Math.min(1, Math.abs(p.x - A_CX) / A_HALF); return 28 - 18 * Math.pow(t, 1.5); };
export const ARCH_D = taperedPath(sample(archCentre, -188, 188, 72), archWidth, { clipBelowY: H });

const C_D = `M ${C_END} ${TOP} H ${C_CX} A ${R} ${R} 0 0 0 ${C_CX} ${BOT} H ${C_END}`;
const D_D = `M ${D_X} ${D_STEM_END} V ${TOP} H ${D_CX} A ${R} ${R} 0 0 1 ${D_CX} ${BOT} H ${D_X + 1}`;

export const MARK_W = 1044, MARK_H = H;

/** Inner markup of the mark. `letters`/`arch` are fill/stroke colours. */
export function markInner({ letters = "currentColor", arch = BLUE, archClass = "arch" } = {}) {
  return `<path class="letter" pathLength="1" d="${C_D}" fill="none" stroke="${letters}" stroke-width="${SW}" stroke-linecap="round"/>` +
    `<path class="letter" pathLength="1" d="${D_D}" fill="none" stroke="${letters}" stroke-width="${SW}" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path class="${archClass}" d="${ARCH_D}" fill="${arch}"/>`;
}

/** <symbol> for inline reuse: <svg><use href="#ca-mark"/></svg>; colour via currentColor + .arch */
export const MARK_SYMBOL = `<symbol id="ca-mark" viewBox="0 0 ${MARK_W} ${MARK_H}">${markInner({ letters: "currentColor", arch: "var(--blue, #3870B8)" })}</symbol>`;

// --- Wordmark (Manrope, embedded so the standalone SVG renders anywhere) ---
const fontB64 = readFileSync(new URL("../public/assets/fonts/manrope-latin-var.woff2", import.meta.url)).toString("base64");
const WORD_Y = 404, WORD_LEN = 1015, WORD_SIZE = 58;
function lockup({ letters, arch, word, wordAccent }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${MARK_W} 416" role="img" aria-labelledby="t">
<title id="t">Custom Arch Dental</title>
<style>@font-face{font-family:"Manrope";font-weight:400 800;src:url(data:font/woff2;base64,${fontB64}) format("woff2")}text{font:500 ${WORD_SIZE}px "Manrope",system-ui,sans-serif;letter-spacing:.2em}</style>
${markInner({ letters, arch, archClass: "a" })}
<text x="${A_CX}" y="${WORD_Y}" text-anchor="middle" textLength="${WORD_LEN}" lengthAdjust="spacing" fill="${word}">CUSTOM <tspan fill="${wordAccent}">ARCH</tspan> DENTAL</text>
</svg>
`;
}

const markSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${MARK_W} ${MARK_H}" role="img" aria-label="Custom Arch Dental">
${markInner({ letters: NAVY, arch: BLUE, archClass: "a" })}
</svg>
`;

// Arch alone (tight viewBox) — used as a CSS mask for eyebrows and background glyphs.
const archSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="339 0 376 283"><path d="${ARCH_D}" fill="${BLUE}"/></svg>\n`;

// Favicon: a heavier arch so it still reads at 16px.
const favCentre = (u) => ({ x: 32 + u, y: 11 + 21.3 * (Math.cosh(u / 11.4) - 1) });
const favWidth = (_t, p) => 9 - 4.5 * Math.pow(Math.min(1, Math.abs(p.x - 32) / 20), 1.5);
const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
<rect width="64" height="64" rx="14" fill="#ffffff"/>
<path d="${taperedPath(sample(favCentre, -23, 23, 46), favWidth, { clipBelowY: 54 })}" fill="${BLUE}"/>
</svg>
`;

const out = (rel, content) => writeFileSync(new URL(rel, import.meta.url), content);
out("../public/assets/logo-mark.svg", markSvg);
out("../public/assets/logo.svg", lockup({ letters: NAVY, arch: BLUE, word: NAVY, wordAccent: BLUE }));
out("../public/assets/logo-white.svg", lockup({ letters: "#ffffff", arch: BLUE_LIGHT, word: "#ffffff", wordAccent: BLUE_LIGHT }));
out("../public/favicon.svg", favicon);
out("../public/assets/arch.svg", archSvg);
out("../src/brand.generated.ts", `// Generated by scripts/brand.mjs — do not edit.\nexport const MARK_SYMBOL = ${JSON.stringify(MARK_SYMBOL)};\nexport const NAVY = "${NAVY}";\nexport const BLUE = "${BLUE}";\n`);

for (const rel of ["../public/index.html", "../public/404.html"]) {
  const file = new URL(rel, import.meta.url);
  let html; try { html = readFileSync(file, "utf8"); } catch { continue; }
  const next = html
    .replace(/<!--BRAND-->[\s\S]*?<!--\/BRAND-->/, `<!--BRAND-->${MARK_SYMBOL}<!--/BRAND-->`)
    // Inline copy for pages that animate the mark's parts directly (the intro curtain).
    .replace(/<!--BRAND-INLINE-->[\s\S]*?<!--\/BRAND-INLINE-->/, `<!--BRAND-INLINE--><svg class="intro-mark" viewBox="0 0 ${MARK_W} ${MARK_H}" aria-hidden="true">${markInner({ letters: "currentColor", arch: "var(--blue, #3870B8)" })}</svg><!--/BRAND-INLINE-->`);
  if (next !== html) { writeFileSync(file, next); console.log("brand symbol →", rel.replace("../", "")); }
}
console.log("brand assets written; arch path", ARCH_D.length, "chars");
