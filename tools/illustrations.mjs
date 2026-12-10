#!/usr/bin/env node
// Generates the blueprint-style SVG illustrations used across the site.
//   node tools/illustrations.mjs   -> src/static/assets/img/*.svg
// Every drawing shares one palette, grid, label style and title block so the set reads as
// one "drawing package". Pipes carrying water get a slow dashed flow animation that
// switches off under prefers-reduced-motion.
import { writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "static", "assets", "img");
mkdirSync(OUT, { recursive: true });

const THEMES = {
  dark: { bg: "#0c1a2b", grid: "rgba(160,200,230,.07)", gridMajor: "rgba(160,200,230,.13)", hatch: "rgba(160,200,230,.16)", line: "#d6e6f2", dim: "#6f8ca6", label: "#9dbbd1", hot: "#e07a3c", cold: "#5fd0dc", drain: "#9fb0c0", fill: "rgba(214,230,242,.05)", soil: "rgba(160,200,230,.035)", title: "#d6e6f2" },
  dark2: { bg: "#11263b", grid: "rgba(160,200,230,.07)", gridMajor: "rgba(160,200,230,.13)", hatch: "rgba(160,200,230,.16)", line: "#d6e6f2", dim: "#6f8ca6", label: "#9dbbd1", hot: "#e07a3c", cold: "#5fd0dc", drain: "#9fb0c0", fill: "rgba(214,230,242,.06)", soil: "rgba(160,200,230,.035)", title: "#d6e6f2" },
  light: { bg: "#f5f3ee", grid: "rgba(12,26,43,.06)", gridMajor: "rgba(12,26,43,.11)", hatch: "rgba(12,26,43,.14)", line: "#0c1a2b", dim: "#7a8794", label: "#4b535d", hot: "#b5501c", cold: "#0f8a97", drain: "#6b7a88", fill: "rgba(12,26,43,.04)", soil: "rgba(12,26,43,.04)", title: "#0c1a2b" },
};

const n = (v) => Math.round(v * 10) / 10;
const chars = (s, size) => s.length * size * 0.74; // monospace + .14em tracking

function svg(w, h, t, body, extraDefs = "") {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
<defs>
<pattern id="gm" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="${t.grid}" stroke-width="1"/></pattern>
<pattern id="gM" width="200" height="200" patternUnits="userSpaceOnUse"><path d="M200 0H0V200" fill="none" stroke="${t.gridMajor}" stroke-width="1.5"/></pattern>
<pattern id="hatch" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V14" stroke="${t.hatch}" stroke-width="2"/></pattern>
${extraDefs}
</defs>
<style>
text{font-family:ui-monospace,"Cascadia Mono",Consolas,Menlo,"DejaVu Sans Mono",monospace;font-weight:600;letter-spacing:.14em;fill:${t.label}}
.b{font-weight:800;fill:${t.title}}
.brand{font-family:Archivo,"Arial Black","Helvetica Neue",Arial,sans-serif;font-weight:900;letter-spacing:.02em}
.flow{fill:none;stroke-linecap:round;stroke-dasharray:3 27;animation:f 1.8s linear infinite}
@keyframes f{to{stroke-dashoffset:-30}}
@media (prefers-reduced-motion:reduce){.flow{animation:none}}
</style>
<rect width="100%" height="100%" fill="${t.bg}"/><rect width="100%" height="100%" fill="url(#gm)"/><rect width="100%" height="100%" fill="url(#gM)"/>
${body}
</svg>
`;
}

// a pipe = colored stroke + a thin highlight so it reads as a tube
const pipe = (d, c, w = 10) =>
  `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>` +
  `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="${n(w * 0.26)}" stroke-linecap="round" stroke-linejoin="round"/>`;
// hollow pipe in section: outline + interior
const hollow = (d, t, w = 40, inner = t.bg) =>
  `<path d="${d}" fill="none" stroke="${t.line}" stroke-width="${w}" stroke-linecap="butt" stroke-linejoin="round"/>` +
  `<path d="${d}" fill="none" stroke="${inner}" stroke-width="${w - 10}" stroke-linecap="butt" stroke-linejoin="round"/>`;
const flow = (d, w = 4, c = "#fff", o = 0.8) => `<path class="flow" d="${d}" stroke="${c}" stroke-opacity="${o}" stroke-width="${w}"/>`;
const line = (d, t, w = 4, extra = "") => `<path d="${d}" fill="none" stroke="${t.line}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const xml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const text = (x, y, s, size = 22, extra = "") => `<text x="${n(x)}" y="${n(y)}" font-size="${size}" ${extra}>${xml(s)}</text>`;

// callout: dot on target, leader to the text baseline, underline under the text
function label(tx, ty, s, to, t, { size = 22, anchor = "start" } = {}) {
  const w = chars(s, size);
  const x0 = anchor === "end" ? tx - w : tx;
  const x1 = x0 + w;
  const ex = anchor === "end" ? x1 + 6 : x0 - 6;
  const ul = ty + 9;
  let out = "";
  if (to) {
    out += `<circle cx="${to[0]}" cy="${to[1]}" r="5" fill="${t.label}"/>`;
    out += `<path d="M${to[0]} ${to[1]}L${n(ex)} ${n(ul)}H${n(anchor === "end" ? x0 : x1)}" fill="none" stroke="${t.label}" stroke-width="1.6"/>`;
  }
  out += text(x0, ty, s, size);
  return out;
}

// dimension line with end ticks and a centered value
function dim(x1, y1, x2, y2, s, t, size = 22) {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  const vertical = x1 === x2;
  const w = chars(s, size) + 16;
  const tick = vertical
    ? `M${x1 - 12} ${y1}H${x1 + 12}M${x2 - 12} ${y2}H${x2 + 12}`
    : `M${x1} ${y1 - 12}V${y1 + 12}M${x2} ${y2 - 12}V${y2 + 12}`;
  return `<path d="M${x1} ${y1}L${x2} ${y2}${tick}" stroke="${t.dim}" stroke-width="2" fill="none"/>` +
    `<rect x="${n(mx - w / 2)}" y="${n(my - size * 0.75)}" width="${n(w)}" height="${n(size * 1.5)}" fill="${t.bg}"/>` +
    text(mx - w / 2 + 8, my + size * 0.35, s, size, `fill="${t.dim}"`);
}

function titleBlock(x, y, w, lines, t, size = 18) {
  const lh = size * 1.9;
  const h = lh * lines.length + 10;
  let out = `<rect x="${x}" y="${y}" width="${w}" height="${n(h)}" fill="${t.bg}" stroke="${t.dim}" stroke-width="2"/>`;
  lines.forEach((s, i) => {
    if (i) out += `<path d="M${x} ${n(y + 5 + lh * i)}H${x + w}" stroke="${t.dim}" stroke-width="1"/>`;
    out += text(x + 14, y + 5 + lh * i + lh * 0.66, s, i ? size * 0.85 : size, i ? "" : 'class="b"');
  });
  return out;
}

const rr = (x, y, w, h, r) => `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
const valveV = (x, y, t, c) => `<path d="M${x - 13} ${y - 15}H${x + 13}L${x - 13} ${y + 15}H${x + 13}Z" fill="${t.bg}" stroke="${c}" stroke-width="3" stroke-linejoin="round"/><path d="M${x} ${y}H${x + 26}" stroke="${t.line}" stroke-width="4" stroke-linecap="round"/>`;
const valveH = (x, y, t, c, s = 1) => `<path d="M${x - 15 * s} ${y - 13 * s}V${y + 13 * s}L${x + 15 * s} ${y - 13 * s}V${y + 13 * s}Z" fill="${t.bg}" stroke="${c}" stroke-width="3" stroke-linejoin="round"/><path d="M${x} ${y}V${y - 26 * s}H${x + 18 * s}" fill="none" stroke="${t.line}" stroke-width="4" stroke-linecap="round"/>`;

/* -------------------------------------------------------------------------- */
/* 1. House section: supply + DWV (hero)                                       */
/* -------------------------------------------------------------------------- */
function house(t) {
  const W = 1200, H = 1200;
  let b = "";
  // soil + ground
  b += `<rect x="0" y="930" width="${W}" height="270" fill="${t.soil}"/><rect x="0" y="930" width="${W}" height="270" fill="url(#hatch)" opacity=".35"/>`;
  b += line("M0 930H1200", t, 3);
  for (let x = 20; x < 150; x += 34) b += line(`M${x} 930l6-14M${x + 10} 930l2-18M${x + 18} 930l-4-12`, t, 2, 'opacity=".6"');
  for (let x = 1060; x < 1200; x += 34) b += line(`M${x} 930l6-14M${x + 10} 930l2-18M${x + 18} 930l-4-12`, t, 2, 'opacity=".6"');
  // structure
  b += `<rect x="150" y="930" width="900" height="34" fill="url(#hatch)" stroke="${t.line}" stroke-width="3"/>`;
  b += `<rect x="170" y="576" width="860" height="72" fill="url(#hatch)" opacity=".7"/>`;
  b += line("M170 576H1030M170 648H1030", t, 3);
  b += `<rect x="170" y="312" width="860" height="618" fill="${t.fill}" stroke="${t.line}" stroke-width="5"/>`;
  b += line("M120 318L600 110L1080 318", t, 6);
  b += line("M170 312H1030", t, 3);
  // floor 2 fixtures: tub, toilet, vanity + mirror
  b += `<path d="${rr(220, 488, 220, 88, 22)}" fill="${t.fill}" stroke="${t.line}" stroke-width="4"/>` + line("M236 504H424", t, 2, 'opacity=".5"');
  b += `<path d="${rr(520, 444, 70, 60, 6)}" fill="${t.fill}" stroke="${t.line}" stroke-width="4"/>`;
  b += `<path d="M504 512H604Q602 552 574 560L570 576H534L530 560Q506 552 504 512Z" fill="${t.fill}" stroke="${t.line}" stroke-width="4" stroke-linejoin="round"/>`;
  b += `<rect x="720" y="500" width="140" height="76" fill="${t.fill}" stroke="${t.line}" stroke-width="4"/><rect x="708" y="488" width="164" height="12" fill="${t.bg}" stroke="${t.line}" stroke-width="4"/>`;
  b += line("M748 488Q790 520 832 488", t, 3) + line("M790 488V468Q790 460 802 460H812", t, 4);
  b += `<rect x="748" y="364" width="84" height="88" rx="8" fill="none" stroke="${t.line}" stroke-width="3" opacity=".7"/>`;
  // ground floor: water heater + kitchen
  b += `<path d="${rr(290, 716, 100, 202, 30)}" fill="${t.fill}" stroke="${t.line}" stroke-width="4"/>` + line("M290 760H390M290 880H390", t, 2, 'opacity=".5"');
  b += text(312, 834, "WH-1", 20, 'class="b"');
  b += `<rect x="730" y="820" width="190" height="110" fill="${t.fill}" stroke="${t.line}" stroke-width="4"/><rect x="718" y="806" width="214" height="14" fill="${t.bg}" stroke="${t.line}" stroke-width="4"/>`;
  b += line("M825 820V930", t, 2, 'opacity=".5"') + line("M770 806Q815 846 860 806", t, 3);
  b += line("M815 806V772Q815 752 835 752Q853 752 853 770", t, 4);
  b += `<rect x="730" y="668" width="190" height="66" fill="${t.fill}" stroke="${t.line}" stroke-width="3"/>` + line("M825 668V734", t, 2, 'opacity=".5"');

  // drain / waste / vent
  const stack = "M960 236V1040Q960 1072 992 1072L1200 1090";
  b += pipe(stack, t.drain, 16);
  b += line("M944 236H976", t, 5);
  b += pipe("M410 576V626L960 636", t.drain, 12) + pipe("M550 576V628", t.drain, 12);
  b += pipe("M790 492V546Q790 564 808 564Q826 564 826 548V544H846V634", t.drain, 9);
  b += pipe("M815 830V870Q815 888 833 888Q851 888 851 874V872H960", t.drain, 10);
  b += `<rect x="972" y="896" width="24" height="18" fill="${t.bg}" stroke="${t.line}" stroke-width="3"/>` + line("M960 905H972", t, 3);
  b += flow("M410 600V626L960 636V1040Q960 1072 992 1072L1200 1090", 4, t.line, 0.5);

  // cold supply
  const cold = "M0 1012H210V610H880";
  b += pipe(cold, t.cold, 10);
  b += pipe("M210 700H315V716", t.cold, 9) + pipe("M246 610V474", t.cold, 8) + pipe("M508 610V492H520", t.cold, 8) + pipe("M772 610V520", t.cold, 8) + pipe("M880 610V846H836", t.cold, 8);
  b += flow(cold, 4);
  b += valveV(210, 880, t, t.cold);
  // hot supply
  const hot = "M266 592H900";
  b += pipe("M365 716V592", t.hot, 10) + pipe(hot, t.hot, 10);
  b += pipe("M266 592V474", t.hot, 8) + pipe("M808 592V520", t.hot, 8) + pipe("M900 592V862H836", t.hot, 8);
  b += flow("M365 716V592H900", 4);
  b += line("M246 474Q246 462 256 462Q266 462 266 474", t, 4) + line("M256 462V450H278V458", t, 4);

  // labels
  b += label(992, 222, "VENT STACK", [966, 250], t, { size: 18 });
  b += label(160, 868, "SHUT-OFF", [224, 880], t, { size: 18, anchor: "end" });
  b += label(410, 772, "50 GAL", [390, 780], t, { size: 18 });
  b += label(712, 902, "P-TRAP", [815, 880], t, { size: 18, anchor: "end" });
  b += label(1046, 902, "CLEANOUT", [996, 905], t, { size: 18 });
  b += label(440, 690, "PEX 3/4\"", [470, 610], t, { size: 18 });
  b += text(640, 1146, "4\" SEWER · 2% FALL", 18);
  b += text(28, 1060, "WATER MAIN", 18);
  // legend + title block
  b += `<rect x="236" y="30" width="250" height="118" fill="${t.bg}" stroke="${t.dim}" stroke-width="2"/>`;
  b += text(254, 60, "LEGEND", 16, 'class="b"');
  b += pipe("M254 84H306", t.hot, 8) + text(320, 90, "HOT", 16);
  b += pipe("M254 108H306", t.cold, 8) + text(320, 114, "COLD", 16);
  b += pipe("M254 132H306", t.drain, 10) + text(320, 138, "DRAIN/VENT", 16);
  b += titleBlock(870, 30, 300, ["COPPERLINE PLUMBING", "SUPPLY + DWV", "SHEET P-01 · 1:48"], t, 17);
  return svg(W, H, t, b);
}

/* -------------------------------------------------------------------------- */
/* 2. Water heater cutaway                                                     */
/* -------------------------------------------------------------------------- */
function heater(t) {
  const W = 1600, H = 1200;
  const defs = `<linearGradient id="temp" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${t.cold}" stop-opacity=".5"/><stop offset=".55" stop-color="${t.cold}" stop-opacity=".12"/><stop offset=".7" stop-color="${t.hot}" stop-opacity=".18"/><stop offset="1" stop-color="${t.hot}" stop-opacity=".55"/></linearGradient>`;
  let b = "";
  b += line("M260 1040H1340", t, 3) + `<rect x="260" y="1040" width="1080" height="24" fill="url(#hatch)"/>`;
  // jacket, insulation, inner tank
  b += `<path d="${rr(640, 180, 320, 830, 70)}${rr(684, 226, 232, 738, 46)}" fill="url(#hatch)" fill-rule="evenodd"/>`;
  b += `<path d="${rr(640, 180, 320, 830, 70)}" fill="none" stroke="${t.line}" stroke-width="6"/>`;
  b += `<path d="${rr(684, 226, 232, 738, 46)}" fill="url(#temp)" stroke="${t.line}" stroke-width="4"/>`;
  b += `<rect x="664" y="1010" width="272" height="30" fill="${t.fill}" stroke="${t.line}" stroke-width="4"/>`;
  // sediment
  b += `<path d="M700 962Q716 930 736 948Q760 920 786 944Q812 926 840 946Q866 928 884 950Q898 940 902 962Z" fill="${t.dim}" opacity=".55"/>`;
  // anode + dip tube
  b += `<path d="M800 226V780" stroke="${t.drain}" stroke-width="14" stroke-dasharray="46 8" stroke-linecap="round"/>`;
  b += `<path d="M724 226V880" stroke="${t.cold}" stroke-width="7" stroke-dasharray="16 10" stroke-linecap="round" opacity=".9"/>`;
  b += `<path d="M712 872L724 896L736 872" fill="none" stroke="${t.cold}" stroke-width="5" stroke-linejoin="round"/>`;
  // elements
  for (const y of [420, 820]) {
    b += `<rect x="960" y="${y - 26}" width="34" height="52" rx="6" fill="${t.bg}" stroke="${t.line}" stroke-width="4"/>`;
    b += `<path d="M916 ${y}H900l-10-14l-16 28l-16-28l-16 28l-16-28l-16 28l-10-14" fill="none" stroke="${t.hot}" stroke-width="5" stroke-linejoin="round"/>`;
  }
  // T&P valve + discharge
  b += `<rect x="960" y="316" width="44" height="30" rx="5" fill="${t.bg}" stroke="${t.line}" stroke-width="4"/>` + line("M982 316V292H1010", t, 4);
  b += pipe("M1004 331H1044V986", t.drain, 10);
  // drain valve
  b += pipe("M640 950H596", t.line, 10) + `<circle cx="582" cy="950" r="15" fill="${t.bg}" stroke="${t.line}" stroke-width="4"/>`;
  // supply pipes
  const cold = "M300 120H724V226", hot = "M876 226V120H1300";
  b += pipe(cold, t.cold, 16) + flow(cold, 5) + valveH(500, 120, t, t.cold);
  b += pipe(hot, t.hot, 16) + flow(hot, 5) + valveH(1100, 120, t, t.hot);
  // temperatures
  b += text(744, 300, "120°F", 30, `fill="${t.hot}" style="fill:${t.hot}"`);
  b += text(744, 906, "58°F", 26, `style="fill:${t.cold}"`);
  // labels
  b += label(330, 84, "COLD IN", null, t, { size: 26 });
  b += label(1150, 84, "HOT OUT", null, t, { size: 26 });
  b += label(560, 590, "DIP TUBE", [724, 600], t, { size: 24, anchor: "end" });
  b += label(560, 712, "INSULATION", [662, 720], t, { size: 24, anchor: "end" });
  b += label(560, 852, "SEDIMENT", [720, 948], t, { size: 24, anchor: "end" });
  b += label(1084, 300, "T&P RELIEF VALVE", [1004, 322], t, { size: 24 });
  b += label(1084, 420, "UPPER ELEMENT", [994, 420], t, { size: 24 });
  b += label(1084, 560, "ANODE ROD", [800, 560], t, { size: 24 });
  b += label(1084, 820, "LOWER ELEMENT", [994, 820], t, { size: 24 });
  b += label(540, 1002, "DRAIN VALVE", [582, 966], t, { size: 24, anchor: "end" });
  b += dim(250, 180, 250, 1010, "60\"", t, 24);
  b += titleBlock(1180, 1080, 380, ["WH-1 · 50 GAL ELECTRIC", "SHEET P-04"], t, 20);
  return svg(W, H, t, b, defs);
}

/* -------------------------------------------------------------------------- */
/* 3. Kitchen drain: P-trap + hydro-jetting a grease build-up                  */
/* -------------------------------------------------------------------------- */
function drain(t) {
  const W = 1600, H = 1200;
  let b = "";
  // wall with stack
  b += `<rect x="1340" y="0" width="80" height="1200" fill="url(#hatch)"/>` + line("M1340 0V1200M1420 0V1200", t, 3);
  b += hollow("M1380 0V1200", t, 40);
  b += `<rect x="1330" y="410" width="40" height="40" rx="4" fill="${t.bg}" stroke="${t.line}" stroke-width="4"/>`;
  // countertop, sink, faucet
  b += `<rect x="300" y="300" width="1040" height="40" fill="url(#hatch)" stroke="${t.line}" stroke-width="4"/>`;
  b += `<path d="M520 340L548 540Q552 562 574 562H1026Q1048 562 1052 540L1080 340" fill="${t.fill}" stroke="${t.line}" stroke-width="6" stroke-linejoin="round"/>`;
  b += `<path d="M560 520H1040" stroke="${t.cold}" stroke-width="3" opacity=".5"/>`;
  b += line("M770 562H830", t, 8);
  b += line("M990 300V180Q990 130 940 130Q890 130 890 180V204", t, 10) + line("M990 250H1040", t, 8);
  // supply lines + angle stops
  b += pipe("M1340 620H1010V340", t.cold, 9) + pipe("M1340 664H960V340", t.hot, 9);
  b += valveH(1200, 620, t, t.cold, 0.8) + valveH(1260, 664, t, t.hot, 0.8);
  // tailpiece + trap + arm
  const trap = "M800 562V790A70 70 0 0 0 940 790V760H1360";
  b += hollow(trap, t, 44);
  b += `<path d="M800 790A70 70 0 0 0 940 790" fill="none" stroke="${t.cold}" stroke-opacity=".55" stroke-width="34"/>`;
  b += `<path d="M800 760H818M922 760H940" stroke="${t.line}" stroke-width="4"/>`;
  // nuts / slip joints
  for (const [x, y, w, h] of [[772, 700, 56, 18], [912, 742, 56, 18]]) b += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${t.bg}" stroke="${t.line}" stroke-width="3"/>`;
  // build-up
  b += `<path d="M1090 742Q1110 762 1140 758Q1170 768 1200 756Q1220 770 1236 760V778H1090Z" fill="${t.dim}" opacity=".85"/>`;
  b += `<path d="M1100 778Q1130 766 1160 774Q1200 764 1236 776V780H1100Z" fill="${t.dim}" opacity=".6"/>`;
  // jetter nozzle + hose + spray
  b += `<path d="M1290 760H1360V430H1330" fill="none" stroke="${t.hot}" stroke-width="6" stroke-linejoin="round"/>`;
  b += `<path d="M1250 750H1288Q1296 760 1288 770H1250Q1240 760 1250 750Z" fill="${t.line}"/>`;
  for (const [x2, y2] of [[1290, 744], [1296, 760], [1290, 776]]) b += `<path d="M1270 760L${x2 + 30} ${y2 + (y2 - 760) * 0.6}" stroke="${t.cold}" stroke-width="3" opacity=".8"/>`;
  b += `<path d="M1246 760L1236 752M1246 760L1236 768M1246 760H1232" stroke="${t.cold}" stroke-width="3"/>`;
  b += flow("M800 600V790A70 70 0 0 0 940 790V760H1080", 5, t.cold, 0.9);
  // labels
  b += label(740, 646, "TAILPIECE", [800, 652], t, { size: 24, anchor: "end" });
  b += label(740, 920, "WATER SEAL", [858, 856], t, { size: 24, anchor: "end" });
  b += label(1000, 950, "GREASE BUILD-UP", [1160, 778], t, { size: 24 });
  b += label(1000, 1010, "HYDRO-JET NOZZLE", [1262, 776], t, { size: 24 });
  b += label(1320, 160, "VENT", [1380, 170], t, { size: 24, anchor: "end" });
  b += label(1320, 560, "ANGLE STOPS", [1200, 604], t, { size: 24, anchor: "end" });
  b += label(1320, 470, "CLEANOUT", [1330, 430], t, { size: 24, anchor: "end" });
  b += titleBlock(60, 1060, 380, ["KITCHEN DRAIN · P-TRAP", "SHEET D-02"], t, 20);
  return svg(W, H, t, b);
}

/* -------------------------------------------------------------------------- */
/* 4. Sewer camera inspection                                                   */
/* -------------------------------------------------------------------------- */
function sewer(t) {
  const W = 1600, H = 1200;
  const slope = 0.1127, y = (x) => 600 + (x - 140) * slope;
  const ang = (Math.atan(slope) * 180) / Math.PI;
  const defs = `<linearGradient id="beam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${t.cold}" stop-opacity=".55"/><stop offset="1" stop-color="${t.cold}" stop-opacity="0"/></linearGradient>`;
  let b = "";
  b += `<rect x="0" y="380" width="${W}" height="820" fill="${t.soil}"/><rect x="0" y="380" width="${W}" height="820" fill="url(#hatch)" opacity=".3"/>`;
  b += line("M0 380H1600", t, 3);
  for (let x = 160; x < 1600; x += 46) b += line(`M${x} 380l5-14M${x + 12} 380l1-18M${x + 22} 380l-4-12`, t, 2, 'opacity=".55"');
  // house + foundation
  b += `<rect x="0" y="150" width="140" height="230" fill="${t.fill}" stroke="${t.line}" stroke-width="4"/>`;
  for (let yy = 180; yy < 380; yy += 26) b += line(`M0 ${yy}H140`, t, 1.5, 'opacity=".4"');
  b += `<rect x="0" y="380" width="140" height="290" fill="url(#hatch)" stroke="${t.line}" stroke-width="4"/>`;
  // tree + roots
  b += `<path d="M1036 380V230M1064 380V230" stroke="${t.line}" stroke-width="5"/>`;
  b += `<path d="M1050 70C960 70 930 140 950 180C890 200 900 280 970 280C1000 310 1100 310 1130 280C1200 280 1210 200 1150 180C1170 130 1140 70 1050 70Z" fill="${t.fill}" stroke="${t.line}" stroke-width="5"/>`;
  const roots = ["M1046 380C1040 450 1000 520 960 560", "M1050 380C1050 470 1046 560 1042 650", "M1056 380C1080 460 1130 520 1180 560", "M1040 390C990 430 920 450 860 470", "M1060 390C1120 420 1200 430 1260 460", "M1050 520C1060 580 1030 620 1048 700"];
  roots.forEach((d) => (b += line(d, t, 3, 'opacity=".7"')));
  // lateral pipe in section with joints
  const pd = `M140 ${y(140)}L1600 ${n(y(1600))}`;
  b += hollow(pd, t, 76);
  for (let x = 400; x < 1600; x += 320) b += `<rect x="${x - 10}" y="${n(y(x) - 46)}" width="20" height="92" fill="${t.bg}" stroke="${t.line}" stroke-width="3" transform="rotate(${n(ang)} ${x} ${n(y(x))})"/>`;
  // root mass inside the joint at x=1040
  const jx = 1040, jy = y(1040);
  for (let i = 0; i < 9; i++) b += line(`M${jx - 6 + i * 2} ${n(jy - 34)}c${-20 + i * 6} 14 ${18 - i * 4} 26 ${-10 + i * 3} ${50 + (i % 3) * 6}`, t, 2, 'opacity=".75"');
  // cleanout riser + cap
  b += hollow(`M260 340V${n(y(260) - 30)}`, t, 34);
  b += `<rect x="236" y="330" width="48" height="20" rx="4" fill="${t.bg}" stroke="${t.line}" stroke-width="4"/>`;
  // camera, beam, cable
  const cx = 880, cy = y(880);
  b += `<g transform="rotate(${n(ang)} ${cx} ${n(cy)})"><path d="M${cx + 40} ${n(cy)}L${cx + 150} ${n(cy - 30)}V${n(cy + 30)}Z" fill="url(#beam)"/><rect x="${cx - 50}" y="${n(cy - 17)}" width="90" height="34" rx="17" fill="${t.line}"/><circle cx="${cx + 34}" cy="${n(cy)}" r="9" fill="${t.cold}"/></g>`;
  b += `<path d="M${cx - 48} ${n(cy + 10)}L300 ${n(y(300) + 22)}Q262 ${n(y(262) + 22)} 262 ${n(y(262) - 10)}V350" fill="none" stroke="${t.hot}" stroke-width="5"/>`;
  b += `<path d="M262 330V300Q262 280 290 280H430" fill="none" stroke="${t.hot}" stroke-width="5"/>`;
  // reel + monitor
  b += `<circle cx="470" cy="330" r="46" fill="${t.bg}" stroke="${t.line}" stroke-width="5"/><circle cx="470" cy="330" r="16" fill="none" stroke="${t.line}" stroke-width="4"/>` + line("M440 376L430 380M500 376L510 380", t, 4);
  b += `<rect x="560" y="196" width="230" height="170" rx="12" fill="${t.bg}" stroke="${t.line}" stroke-width="5"/><rect x="580" y="216" width="190" height="112" rx="4" fill="${t.fill}"/>`;
  b += `<circle cx="675" cy="272" r="46" fill="none" stroke="${t.dim}" stroke-width="3"/><circle cx="675" cy="272" r="24" fill="none" stroke="${t.dim}" stroke-width="2"/>`;
  b += line("M652 238c10 16 0 28 14 40M676 230c-4 18 8 30 0 44M698 240c-12 14-2 26-16 36", t, 2.5);
  b += text(586, 354, "38.4 FT", 18, `style="fill:${t.cold}"`) + line("M640 366L620 380M710 366L730 380", t, 4);
  b += flow(`M140 ${n(y(140) + 24)}L${cx - 60} ${n(y(cx - 60) + 24)}`, 4, t.cold, 0.8);
  // labels
  b += label(240, 520, "CLEANOUT", [260, 470], t, { size: 24, anchor: "end" });
  b += label(440, 760, "4\" CLAY LATERAL", [460, y(460) + 38], t, { size: 24 });
  b += label(840, 880, "CAMERA HEAD", [870, cy + 18], t, { size: 24, anchor: "end" });
  b += label(1080, 900, "ROOT INTRUSION", [1040, jy + 30], t, { size: 24 });
  b += label(1560, 660, "TO CITY MAIN", null, t, { size: 24, anchor: "end" });
  b += label(586, 180, "LIVE VIEW", null, t, { size: 22 });
  b += titleBlock(60, 1060, 400, ["SEWER LATERAL INSPECTION", "SHEET S-01"], t, 20);
  return svg(W, H, t, b, defs);
}

/* -------------------------------------------------------------------------- */
/* 5. Leak detection in a wall                                                  */
/* -------------------------------------------------------------------------- */
function leak(t) {
  const W = 1600, H = 1200;
  const defs = `<radialGradient id="therm"><stop offset="0" stop-color="${t.cold}" stop-opacity=".55"/><stop offset=".45" stop-color="${t.cold}" stop-opacity=".18"/><stop offset="1" stop-color="${t.hot}" stop-opacity=".08"/></radialGradient>
<radialGradient id="wet"><stop offset="0" stop-color="${t.cold}" stop-opacity=".35"/><stop offset="1" stop-color="${t.cold}" stop-opacity="0"/></radialGradient>`;
  let b = "";
  b += `<rect x="0" y="100" width="${W}" height="40" fill="url(#hatch)" stroke="${t.line}" stroke-width="3"/>`;
  b += `<rect x="0" y="1000" width="${W}" height="40" fill="url(#hatch)" stroke="${t.line}" stroke-width="3"/>`;
  for (const x of [140, 560, 860, 1160, 1460]) b += `<rect x="${x}" y="140" width="44" height="860" fill="url(#hatch)" stroke="${t.line}" stroke-width="3"/>`;
  // pipes through bored studs
  b += hollow("M1312 140V1000", t, 44);
  const cu = "M0 520H1600", pex = "M0 600H1600";
  b += pipe(cu, t.hot, 16) + pipe(pex, t.cold, 12);
  b += flow("M0 520H752", 5) + flow(pex, 4);
  // wet spot + puddle
  b += `<ellipse cx="770" cy="880" rx="260" ry="200" fill="url(#wet)"/>`;
  b += `<ellipse cx="790" cy="996" rx="120" ry="12" fill="${t.cold}" opacity=".45"/>`;
  // spray + drops
  for (const [dx, dy] of [[34, 30], [46, 6], [22, 44], [52, 22], [8, 48]]) b += `<path d="M760 528l${dx} ${dy}" stroke="${t.cold}" stroke-width="3" stroke-linecap="round"/>`;
  for (const [x, yy, s] of [[792, 640, 1], [770, 720, 0.8], [806, 800, 1.1], [784, 900, 0.9]]) b += `<path d="M${x} ${yy}c0 0 -${10 * s} ${14 * s} -${10 * s} ${20 * s}a${10 * s} ${10 * s} 0 0 0 ${20 * s} 0c0-6 -${10 * s}-${20 * s} -${10 * s}-${20 * s}z" fill="${t.cold}" opacity=".85"/>`;
  // drywall over the left bay with a torn edge
  b += `<path d="M0 140H470L452 230L486 300L440 390L478 470L436 560L470 650L442 740L480 830L450 920L468 1000H0Z" fill="${t.bg}" stroke="${t.line}" stroke-width="4"/>`;
  b += `<path d="M0 140H470L452 230L486 300L440 390L478 470L436 560L470 650L442 740L480 830L450 920L468 1000H0Z" fill="${t.fill}"/>`;
  b += text(60, 300, "DRYWALL", 22, `style="fill:${t.dim}"`);
  // thermal scan
  b += `<circle cx="770" cy="540" r="190" fill="url(#therm)" stroke="${t.cold}" stroke-width="4"/>`;
  b += `<path d="M770 340V380M770 700V740M570 540H610M930 540H970" stroke="${t.cold}" stroke-width="4"/><circle cx="770" cy="540" r="10" fill="none" stroke="${t.cold}" stroke-width="3"/>`;
  b += `<rect x="1000" y="220" width="380" height="150" fill="${t.bg}" stroke="${t.dim}" stroke-width="2"/>`;
  b += text(1020, 262, "THERMAL SCAN", 22, 'class="b"') + text(1020, 304, "SURFACE  61.2°F", 20) + text(1020, 342, "MOISTURE 38%", 20, `style="fill:${t.cold}"`);
  b += `<path d="M904 404L1000 330" stroke="${t.label}" stroke-width="1.6"/>`;
  b += label(920, 490, "1/2\" COPPER", null, t, { size: 22 });
  b += label(920, 650, "3/4\" PEX", null, t, { size: 22 });
  b += label(560, 470, "PINHOLE LEAK", [762, 522], t, { size: 22, anchor: "end" });
  b += label(1240, 1100, "2\" PVC DRAIN", [1312, 1000], t, { size: 22, anchor: "end" });
  b += titleBlock(60, 1070, 380, ["LEAK DETECTION · WALL W-3", "SHEET L-01"], t, 18);
  return svg(W, H, t, b, defs);
}

/* -------------------------------------------------------------------------- */
/* 6. Repipe: PEX home-run manifolds                                           */
/* -------------------------------------------------------------------------- */
function repipe(t) {
  const W = 1600, H = 1200;
  let b = "";
  b += `<rect x="0" y="90" width="${W}" height="36" fill="url(#hatch)" stroke="${t.line}" stroke-width="3"/><rect x="0" y="1080" width="${W}" height="36" fill="url(#hatch)" stroke="${t.line}" stroke-width="3"/>`;
  for (const x of [140, 440, 1320, 1520]) b += `<rect x="${x}" y="126" width="44" height="954" fill="url(#hatch)" stroke="${t.line}" stroke-width="3"/>`;
  b += `<rect x="484" y="330" width="836" height="150" fill="url(#hatch)" opacity=".6" stroke="${t.dim}" stroke-width="2"/>`;
  b += text(520, 280, "PEX-A HOME-RUN MANIFOLD", 26, 'class="b"');
  // supplies
  const hotIn = "M0 400H520", coldIn = "M1600 400H1280";
  b += pipe(hotIn, t.hot, 18) + flow(hotIn, 5) + valveH(300, 400, t, t.hot);
  b += pipe(coldIn, t.cold, 18) + flow(coldIn, 5);
  b += pipe("M1420 400V368", t.cold, 10) + `<circle cx="1420" cy="330" r="40" fill="${t.bg}" stroke="${t.line}" stroke-width="4"/><path d="M1420 330L1446 306" stroke="${t.hot}" stroke-width="4" stroke-linecap="round"/><circle cx="1420" cy="330" r="5" fill="${t.line}"/>`;
  b += text(1378, 260, "62 PSI", 22);
  // manifolds
  b += `<rect x="520" y="384" width="350" height="32" rx="8" fill="${t.hot}"/><rect x="520" y="392" width="350" height="6" fill="#fff" opacity=".3"/>`;
  b += `<rect x="930" y="384" width="350" height="32" rx="8" fill="${t.cold}"/><rect x="930" y="392" width="350" height="6" fill="#fff" opacity=".3"/>`;
  const hotPorts = [[565, "KITCHEN"], [635, "BATH 1"], [705, "BATH 2"], [775, "LAUNDRY"], [845, "TUB"]];
  const coldPorts = [[955, "KITCHEN"], [1025, "BATH 1"], [1095, "BATH 2"], [1165, "LAUNDRY"], [1235, "HOSE BIB"]];
  const port = (x, c, s, i) => {
    let o = `<rect x="${x - 13}" y="416" width="26" height="32" rx="4" fill="${t.bg}" stroke="${t.line}" stroke-width="3"/><path d="M${x + 13} 432H${x + 26}" stroke="${t.line}" stroke-width="4" stroke-linecap="round"/>`;
    const d = `M${x} 448V1080`;
    o += pipe(d, c, 10);
    if (i % 2 === 0) o += flow(d, 3.5);
    o += `<text x="${x + 22}" y="1050" font-size="18" transform="rotate(-90 ${x + 22} 1050)">${s}</text>`;
    return o;
  };
  hotPorts.forEach(([x, s], i) => (b += port(x, t.hot, s, i)));
  coldPorts.forEach(([x, s], i) => (b += port(x, t.cold, s, i + 1)));
  b += label(200, 370, "HOT IN", null, t, { size: 20 });
  b += label(1376, 450, "COLD IN", null, t, { size: 20 });
  return svg(W, H, t, b);
}

/* -------------------------------------------------------------------------- */
/* 7. Service van                                                              */
/* -------------------------------------------------------------------------- */
function van(t) {
  const W = 1600, H = 1200;
  const body = "M262 360H1050Q1086 360 1104 390L1196 552Q1206 566 1224 570L1306 594Q1342 606 1342 646V836Q1342 860 1318 860H1225A95 95 0 0 0 1035 860H565A95 95 0 0 0 375 860H262Q240 860 240 838V382Q240 360 262 360Z";
  const defs = `<clipPath id="body"><path d="${body}"/></clipPath>`;
  let b = "";
  b += line("M60 960H1540", t, 3);
  b += `<path d="M120 1000H260M380 1000H520M640 1000H780M900 1000H1040M1160 1000H1300" stroke="${t.dim}" stroke-width="6" stroke-linecap="round" opacity=".6"/>`;
  b += `<ellipse cx="800" cy="958" rx="600" ry="14" fill="#000" opacity=".25"/>`;
  // rack + ladder + pipe bundle
  b += line("M300 360V320M640 360V320M980 360V320", t, 5) + line("M280 320H1010", t, 6);
  b += line("M320 300H990M320 284H990", t, 4);
  for (let x = 340; x <= 980; x += 40) b += line(`M${x} 284V300`, t, 3);
  b += pipe("M360 262H1000", t.hot, 9) + pipe("M380 246H960", t.hot, 9);
  // body
  b += `<path d="${body}" fill="${t.fill}" stroke="${t.line}" stroke-width="6" stroke-linejoin="round"/>`;
  b += `<g clip-path="url(#body)"><rect x="200" y="764" width="1200" height="30" fill="${t.hot}"/><rect x="200" y="802" width="1200" height="8" fill="${t.cold}"/></g>`;
  // windows, doors, lights, mirror
  b += `<path d="M1072 392H1094L1180 548H1072Z" fill="${t.cold}" fill-opacity=".14" stroke="${t.line}" stroke-width="4" stroke-linejoin="round"/>`;
  b += line("M1060 380V858M1240 600V858", t, 3, 'opacity=".8"') + line("M690 380V858M960 380V858", t, 3, 'opacity=".55"') + line("M290 372V850", t, 3, 'opacity=".55"');
  b += line("M1090 640H1130", t, 5) + line("M916 640H946", t, 5);
  b += `<rect x="1300" y="626" width="34" height="26" rx="5" fill="${t.hot}" opacity=".9"/><rect x="244" y="400" width="14" height="80" rx="4" fill="${t.hot}"/>`;
  b += `<path d="M1188 520h-20v44h20z" fill="${t.bg}" stroke="${t.line}" stroke-width="4"/>`;
  b += line("M1318 860H1350V820", t, 6);
  // lettering
  b += `<text class="brand" x="320" y="560" font-size="86" textLength="640" lengthAdjust="spacingAndGlyphs" style="fill:${t.line}">COPPERLINE</text>`;
  b += `<text x="324" y="612" font-size="30" textLength="420" lengthAdjust="spacingAndGlyphs" style="fill:${t.line}">PLUMBING CO.</text>`;
  b += `<text class="brand" x="322" y="700" font-size="44" textLength="420" lengthAdjust="spacingAndGlyphs" style="fill:${t.hot}">(865) 555-0142</text>`;
  // wheels
  for (const x of [470, 1130]) {
    b += `<circle cx="${x}" cy="870" r="82" fill="${t.bg}" stroke="${t.line}" stroke-width="6"/><circle cx="${x}" cy="870" r="44" fill="none" stroke="${t.line}" stroke-width="4"/><circle cx="${x}" cy="870" r="10" fill="${t.line}"/>`;
    for (let k = 0; k < 5; k++) { const a = (k * 72 * Math.PI) / 180; b += `<circle cx="${n(x + 26 * Math.cos(a))}" cy="${n(870 + 26 * Math.sin(a))}" r="4" fill="${t.line}"/>`; }
  }
  b += dim(240, 1060, 1342, 1060, "L 233\"", t, 22);
  b += dim(150, 246, 150, 960, "H 108\"", t, 22);
  b += titleBlock(1160, 60, 400, ["UNIT 04 · SERVICE VAN", "300+ PARTS ON BOARD", "SHEET V-04"], t, 20);
  return svg(W, H, t, b, defs);
}

/* -------------------------------------------------------------------------- */
/* 8. Round badge: pipe wrench on copper                                       */
/* -------------------------------------------------------------------------- */
function badge() {
  const t = { ...THEMES.dark, bg: "#a8471a", grid: "rgba(255,240,230,.08)", gridMajor: "rgba(255,240,230,.14)", hatch: "rgba(255,240,230,.2)", label: "#fbe7da" };
  const W = 800, H = 800, ink = "#fbf3ec";
  const defs = `<path id="ring" d="M400 400m-300 0a300 300 0 1 1 600 0a300 300 0 1 1 -600 0"/>`;
  let b = "";
  b += `<circle cx="400" cy="400" r="352" fill="none" stroke="${ink}" stroke-opacity=".35" stroke-width="3"/><circle cx="400" cy="400" r="248" fill="none" stroke="${ink}" stroke-opacity=".35" stroke-width="3"/>`;
  b += `<text font-size="40" style="fill:${ink};letter-spacing:.3em"><textPath href="#ring" textLength="1860" lengthAdjust="spacing">EST. 2011 ✦ MARYVILLE, TENNESSEE ✦ </textPath></text>`;
  b += `<g transform="rotate(-38 400 400)" fill="none" stroke="${ink}" stroke-width="10" stroke-linejoin="round" stroke-linecap="round">
<rect x="180" y="384" width="330" height="34" rx="17"/>
<rect x="500" y="356" width="70" height="92" rx="10"/>
<path d="M570 404H640L632 436H570"/><path d="M582 404l8-10 8 10 8-10 8 10 8-10 8 10"/>
<path d="M540 356V300H650Q676 300 676 326V354L656 362H588"/><path d="M594 362l8 10 8-10 8 10 8-10 8 10 8-10"/>
<rect x="540" y="318" width="38" height="30" rx="4"/><path d="M550 318v30M559 318v30M568 318v30" stroke-width="5"/>
</g>`;
  return svg(W, H, t, b, defs);
}

/* -------------------------------------------------------------------------- */
/* Logo (static SVG for social/JSON-LD use; the site inlines src/partials/logo) */
/* -------------------------------------------------------------------------- */
const MARK = `<path d="M134 34H74A40 40 0 0 0 34 74V86A40 40 0 0 0 74 126H134" fill="none" stroke="#b5501c" stroke-width="26"/><path d="M134 34H74A40 40 0 0 0 34 74V86A40 40 0 0 0 74 126H134" fill="none" stroke="#fff" stroke-opacity=".32" stroke-width="6"/><path d="M118 15h18v38h-18zM118 107h18v38h-18zM68 15h12v38H68zM68 107h12v38H68zM15 68h38v10H15zM15 82h38v10H15z" fill="#8a3a12"/><path d="M90 58C90 58 72 80 72 90A18 18 0 0 0 108 90C108 80 90 58 90 58Z" fill="#2fb5c4"/>`;
function logo(ink = "#0c1a2b", sub = "#a8471a") {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 620 160" width="620" height="160">${MARK}<text x="170" y="92" font-family="Archivo,'Arial Black',Arial,sans-serif" font-weight="900" font-size="66" textLength="440" lengthAdjust="spacingAndGlyphs" fill="${ink}">COPPERLINE</text><text x="172" y="134" font-family="Archivo,'Arial Black',Arial,sans-serif" font-weight="700" font-size="28" letter-spacing="6" textLength="330" lengthAdjust="spacing" fill="${sub}">PLUMBING CO.</text></svg>\n`;
}
const markTile = (bg = "#0c1a2b") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="512" height="512"><rect width="160" height="160" rx="32" fill="${bg}"/><g transform="translate(10 10) scale(.875)">${MARK}</g></svg>\n`;

const files = {
  "house-blueprint.svg": house(THEMES.dark),
  "water-heater.svg": heater(THEMES.dark),
  "water-heater-light.svg": heater(THEMES.light),
  "drain-trap.svg": drain(THEMES.dark),
  "sewer-camera.svg": sewer(THEMES.dark),
  "leak-detection.svg": leak(THEMES.dark),
  "repipe-manifold.svg": repipe(THEMES.dark),
  "service-van.svg": van(THEMES.dark2),
  "badge-wrench.svg": badge(),
  "logo.svg": logo(),
  "mark.svg": markTile(),
};
for (const [name, content] of Object.entries(files)) {
  writeFileSync(join(OUT, name), content);
  console.log(`${name.padEnd(24)} ${(content.length / 1024).toFixed(1)} KB`);
}
