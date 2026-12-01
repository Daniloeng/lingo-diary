/**
 * Draws the pictures for the "Describe images" activity as SVG.
 * They are original illustrations made for this app, so there is no
 * licence to worry about. Run `node scripts/render-describe-images.mjs`
 * to turn them into the JPEG files in public/images/describe/.
 */

const W = 800;
const H = 560;

const SKIN = ["#f1c7a5", "#d9a27c", "#a86b47", "#7a4a2e"];

/** A standing person. (x, y) is the point between the feet; h is the full height. */
export function person({ x, y, h = 170, skin = SKIN[0], hair = "#3b2a20", shirt = "#3d7dd8", pants = "#2f3a4f", hairStyle = "short", armL = "down", armR = "down", skirt = false, flip = false, extra = "" }) {
  const s = h / 170;
  const legs = skirt
    ? `<path d="M-22 -78 L22 -78 L30 -40 L-30 -40 Z" fill="${pants}"/><rect x="-14" y="-40" width="9" height="40" rx="4" fill="${skin}"/><rect x="5" y="-40" width="9" height="40" rx="4" fill="${skin}"/>`
    : `<rect x="-16" y="-78" width="14" height="78" rx="6" fill="${pants}"/><rect x="2" y="-78" width="14" height="78" rx="6" fill="${pants}"/>`;
  const shoes = `<ellipse cx="-10" cy="-2" rx="11" ry="5" fill="#222"/><ellipse cx="10" cy="-2" rx="11" ry="5" fill="#222"/>`;
  const arm = (side, pose) => {
    const sx = side * 22;
    const poses = {
      down: `M${sx} -130 L${sx + side * 6} -84`,
      up: `M${sx} -130 L${sx + side * 16} -172`,
      forward: `M${sx} -130 L${sx + side * 34} -112`,
      hip: `M${sx} -130 L${sx + side * 18} -104 L${sx} -92`,
      wave: `M${sx} -130 L${sx + side * 22} -150 L${sx + side * 18} -178`,
    };
    return `<path d="${poses[pose]}" stroke="${shirt}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
  };
  const hairShape =
    hairStyle === "long"
      ? `<path d="M-19 -150 Q-24 -196 0 -198 Q24 -196 19 -150 L19 -128 L-19 -128 Z" fill="${hair}"/>`
      : hairStyle === "bald"
        ? ""
        : hairStyle === "bun"
          ? `<circle cx="0" cy="-200" r="9" fill="${hair}"/><path d="M-18 -170 Q-18 -194 0 -194 Q18 -194 18 -170 Q10 -182 0 -182 Q-10 -182 -18 -170Z" fill="${hair}"/>`
          : `<path d="M-18 -170 Q-18 -195 0 -195 Q18 -195 18 -170 Q8 -182 -18 -170Z" fill="${hair}"/>`;
  return `<g transform="translate(${x} ${y}) scale(${flip ? -s : s} ${s})">
    ${hairStyle === "long" ? hairShape : ""}
    ${legs}${shoes}
    <rect x="-22" y="-138" width="44" height="64" rx="14" fill="${shirt}"/>
    ${arm(-1, armL)}${arm(1, armR)}
    <rect x="-6" y="-150" width="12" height="14" fill="${skin}"/>
    <circle cx="0" cy="-170" r="18" fill="${skin}"/>
    ${hairStyle === "long" ? `<path d="M-18 -170 Q-18 -195 0 -195 Q18 -195 18 -170 Q8 -184 -18 -172Z" fill="${hair}"/>` : hairShape}
    <circle cx="-6" cy="-170" r="2" fill="#222"/><circle cx="6" cy="-170" r="2" fill="#222"/>
    <path d="M-5 -161 Q0 -157 5 -161" stroke="#222" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    ${extra}
  </g>`;
}

/** A person sitting on something at height y - 70*s. (x, y) is the floor under the feet. */
export function seated({ x, y, h = 170, skin = SKIN[0], hair = "#3b2a20", shirt = "#c0504d", pants = "#2f3a4f", hairStyle = "short", armR = "forward", flip = false, extra = "" }) {
  const s = h / 170;
  const hairShape =
    hairStyle === "long"
      ? `<path d="M-19 -150 Q-24 -196 0 -198 Q24 -196 19 -150 L19 -128 L-19 -128 Z" fill="${hair}"/>`
      : hairStyle === "bald"
        ? ""
        : `<path d="M-18 -170 Q-18 -195 0 -195 Q18 -195 18 -170 Q8 -182 -18 -170Z" fill="${hair}"/>`;
  return `<g transform="translate(${x} ${y}) scale(${flip ? -s : s} ${s})">
    ${hairStyle === "long" ? hairShape : ""}
    <rect x="-16" y="-80" width="52" height="14" rx="6" fill="${pants}"/>
    <rect x="26" y="-80" width="13" height="80" rx="6" fill="${pants}"/>
    <ellipse cx="40" cy="-3" rx="12" ry="5" fill="#222"/>
    <rect x="-22" y="-138" width="44" height="66" rx="14" fill="${shirt}"/>
    <path d="M20 -128 L${armR === "up" ? "40 -170" : "52 -104"}" stroke="${shirt}" stroke-width="12" stroke-linecap="round" fill="none"/>
    <rect x="-6" y="-150" width="12" height="14" fill="${skin}"/>
    <circle cx="0" cy="-170" r="18" fill="${skin}"/>
    ${hairStyle === "long" ? `<path d="M-18 -170 Q-18 -195 0 -195 Q18 -195 18 -170 Q8 -184 -18 -172Z" fill="${hair}"/>` : hairShape}
    <circle cx="5" cy="-170" r="2" fill="#222"/><circle cx="13" cy="-170" r="2" fill="#222"/>
    <path d="M3 -161 Q8 -157 13 -161" stroke="#222" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    ${extra}
  </g>`;
}

const tree = (x, y, s = 1, leaf = "#4f9d5a") =>
  `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-10" y="-90" width="20" height="90" fill="#7a5233"/><circle cx="0" cy="-120" r="50" fill="${leaf}"/><circle cx="-34" cy="-96" r="32" fill="${leaf}"/><circle cx="34" cy="-96" r="32" fill="${leaf}"/></g>`;
const cloud = (x, y, s = 1) =>
  `<g transform="translate(${x} ${y}) scale(${s})" fill="#fff" opacity="0.95"><ellipse cx="0" cy="0" rx="46" ry="20"/><ellipse cx="-26" cy="4" rx="26" ry="16"/><ellipse cx="28" cy="4" rx="28" ry="16"/><ellipse cx="4" cy="-14" rx="24" ry="18"/></g>`;
const sun = (x, y, r = 34) =>
  `<g transform="translate(${x} ${y})"><circle r="${r}" fill="#ffcf3f"/>${Array.from({ length: 10 }, (_, i) => `<rect x="-3" y="${-r - 22}" width="6" height="14" rx="3" fill="#ffcf3f" transform="rotate(${i * 36})"/>`).join("")}</g>`;
const svg = (body, bg = "#e9f4ff") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="${bg}"/>${body}</svg>`;

/* ------------------------------------------------------------------ */

const kitchen = svg(`
  <rect x="0" y="380" width="800" height="180" fill="#d8b98f"/>
  <rect x="0" y="372" width="800" height="10" fill="#b8956a"/>
  <!-- window with morning sun -->
  <rect x="80" y="60" width="200" height="150" fill="#bfe3ff" stroke="#fff" stroke-width="10"/>
  <line x1="180" y1="60" x2="180" y2="210" stroke="#fff" stroke-width="8"/>
  ${sun(240, 110, 22)}
  <!-- clock at seven -->
  <circle cx="400" cy="90" r="38" fill="#fff" stroke="#555" stroke-width="5"/>
  <line x1="400" y1="90" x2="400" y2="62" stroke="#333" stroke-width="4" stroke-linecap="round"/>
  <line x1="400" y1="90" x2="386" y2="112" stroke="#333" stroke-width="6" stroke-linecap="round"/>
  <!-- counter with stove and pan -->
  <rect x="500" y="250" width="300" height="130" fill="#8d6e63"/>
  <rect x="500" y="240" width="300" height="16" fill="#efebe9"/>
  <rect x="560" y="226" width="90" height="14" rx="4" fill="#424242"/>
  <ellipse cx="605" cy="222" rx="40" ry="8" fill="#616161"/>
  <rect x="640" y="216" width="50" height="6" rx="3" fill="#424242"/>
  <ellipse cx="590" cy="218" rx="12" ry="5" fill="#fff"/><circle cx="590" cy="218" r="4" fill="#ffb300"/>
  <ellipse cx="616" cy="220" rx="12" ry="5" fill="#fff"/><circle cx="616" cy="220" r="4" fill="#ffb300"/>
  <path d="M590 200 q6 -10 0 -20 M612 198 q6 -10 0 -20" stroke="#bbb" stroke-width="3" fill="none"/>
  <!-- woman cooking eggs -->
  ${person({ x: 690, y: 470, h: 230, skin: SKIN[1], hair: "#2b1d14", shirt: "#e57373", pants: "#37474f", hairStyle: "bun", armL: "forward", flip: false, extra: `<rect x="-26" y="-128" width="52" height="60" rx="8" fill="#fff" opacity="0.9"/>` })}
  <!-- table with breakfast -->
  <rect x="120" y="330" width="280" height="18" rx="4" fill="#a1887f"/>
  <rect x="140" y="348" width="14" height="120" fill="#8d6e63"/><rect x="366" y="348" width="14" height="120" fill="#8d6e63"/>
  <ellipse cx="200" cy="326" rx="30" ry="7" fill="#fff"/>
  <rect x="250" y="296" width="22" height="32" rx="4" fill="#fff" stroke="#90caf9" stroke-width="3"/>
  <rect x="300" y="290" width="34" height="38" rx="4" fill="#fff59d"/>
  <rect x="300" y="290" width="34" height="10" fill="#1e88e5"/>
  <!-- boy reading at the table -->
  ${seated({ x: 80, y: 470, h: 150, skin: SKIN[1], hair: "#2b1d14", shirt: "#43a047", pants: "#1e3a5f", armR: "forward", extra: `<rect x="38" y="-130" width="40" height="30" fill="#ef6c00" transform="rotate(-12 58 -115)"/>` })}
  <rect x="40" y="400" width="80" height="12" fill="#6d4c41"/><rect x="48" y="412" width="10" height="58" fill="#6d4c41"/><rect x="104" y="412" width="10" height="58" fill="#6d4c41"/>
  <!-- cat under the table -->
  <g transform="translate(300 520)">
    <ellipse cx="0" cy="-20" rx="36" ry="20" fill="#ff9800"/>
    <circle cx="34" cy="-36" r="16" fill="#ff9800"/>
    <path d="M24 -48 l4 -14 l8 10 Z M38 -50 l8 -12 l4 14 Z" fill="#ff9800"/>
    <path d="M-34 -24 q-24 -6 -20 -32" stroke="#ff9800" stroke-width="8" fill="none" stroke-linecap="round"/>
    <circle cx="38" cy="-38" r="2" fill="#222"/>
  </g>
`, "#fff3e0");

const park = svg(`
  <rect x="0" y="330" width="800" height="230" fill="#8bc34a"/>
  <path d="M0 470 Q400 400 800 460 L800 520 Q400 460 0 530 Z" fill="#e0c9a6"/>
  ${sun(690, 80)}
  ${cloud(180, 80)}${cloud(470, 60, 0.8)}
  ${tree(110, 340, 1.1)}${tree(560, 330, 0.9, "#66bb6a")}
  <!-- kite -->
  <path d="M430 110 L460 150 L430 200 L400 150 Z" fill="#e53935"/><path d="M430 110 L430 200 M400 150 L460 150" stroke="#fff" stroke-width="2"/>
  <path d="M430 200 Q450 260 420 300 Q400 340 330 330" stroke="#555" stroke-width="1.5" fill="none"/>
  <!-- bench with old man reading the newspaper -->
  <rect x="560" y="380" width="170" height="12" fill="#795548"/>
  <rect x="560" y="350" width="170" height="10" fill="#795548"/>
  <rect x="570" y="392" width="10" height="40" fill="#5d4037"/><rect x="710" y="392" width="10" height="40" fill="#5d4037"/>
  ${seated({ x: 620, y: 450, h: 150, skin: SKIN[0], hair: "#cfcfcf", shirt: "#8e24aa", pants: "#455a64", hairStyle: "bald", armR: "forward", extra: `<rect x="34" y="-150" width="50" height="58" fill="#f5f5f5" stroke="#9e9e9e" stroke-width="2"/><path d="M42 -138 h34 M42 -128 h34 M42 -118 h24" stroke="#9e9e9e" stroke-width="3"/>` })}
  <!-- girl flying the kite -->
  ${person({ x: 330, y: 470, h: 140, skin: SKIN[2], hair: "#1b1b1b", shirt: "#fdd835", pants: "#e91e63", skirt: true, hairStyle: "long", armR: "up", armL: "down" })}
  <!-- man walking a dog -->
  ${person({ x: 170, y: 520, h: 190, skin: SKIN[3], hair: "#111", shirt: "#1e88e5", pants: "#3e2723", armR: "forward" })}
  <path d="M206 410 Q240 430 252 470" stroke="#d32f2f" stroke-width="3" fill="none"/>
  <g transform="translate(270 520)">
    <ellipse cx="0" cy="-34" rx="34" ry="16" fill="#8d6e63"/>
    <rect x="-26" y="-26" width="8" height="26" fill="#8d6e63"/><rect x="18" y="-26" width="8" height="26" fill="#8d6e63"/>
    <circle cx="-30" cy="-50" r="15" fill="#8d6e63"/><ellipse cx="-38" cy="-50" rx="6" ry="12" fill="#5d4037"/>
    <path d="M32 -40 q14 -8 12 -24" stroke="#8d6e63" stroke-width="6" fill="none" stroke-linecap="round"/>
    <circle cx="-34" cy="-54" r="2" fill="#222"/>
  </g>
`, "#bfe6ff");

const beach = svg(`
  <rect x="0" y="230" width="800" height="120" fill="#4fc3f7"/>
  <path d="M0 330 Q200 310 400 330 T800 330 L800 560 L0 560 Z" fill="#ffe0a3"/>
  ${sun(110, 90, 40)}${cloud(560, 80, 0.9)}
  <!-- sailboat -->
  <path d="M560 250 L660 250 L640 270 L580 270 Z" fill="#6d4c41"/><path d="M610 250 L610 160 L660 245 Z" fill="#fff"/><path d="M606 250 L606 175 L570 245 Z" fill="#ef5350"/>
  <!-- seagulls -->
  <path d="M300 120 q12 -12 24 0 q12 -12 24 0" stroke="#555" stroke-width="3" fill="none"/>
  <path d="M380 90 q9 -9 18 0 q9 -9 18 0" stroke="#555" stroke-width="3" fill="none"/>
  <!-- umbrella and towel -->
  <path d="M480 220 Q560 160 640 220 Z" fill="#ef5350"/><path d="M520 220 Q560 170 600 220" fill="#fff" opacity="0.6"/>
  <rect x="557" y="218" width="6" height="200" fill="#795548"/>
  <rect x="470" y="420" width="170" height="40" rx="6" fill="#26a69a" transform="rotate(-4 555 440)"/>
  <!-- woman reading a book under the umbrella -->
  ${seated({ x: 520, y: 470, h: 150, skin: SKIN[0], hair: "#c62828", shirt: "#ffb300", pants: "#00897b", hairStyle: "long", armR: "forward", extra: `<rect x="40" y="-122" width="34" height="26" fill="#3949ab"/><rect x="0" y="-180" width="30" height="10" rx="4" fill="#212121"/>` })}
  <!-- two children building a sandcastle -->
  <g transform="translate(270 470)" fill="#e6b980">
    <rect x="-40" y="-40" width="80" height="40"/><rect x="-50" y="-70" width="24" height="30"/><rect x="26" y="-70" width="24" height="30"/><rect x="-14" y="-90" width="28" height="50"/>
    <path d="M0 -90 v-24" stroke="#555" stroke-width="2"/><path d="M0 -114 l16 6 l-16 6Z" fill="#e53935"/>
  </g>
  ${person({ x: 160, y: 500, h: 120, skin: SKIN[2], hair: "#111", shirt: "#ff7043", pants: "#1565c0", armR: "forward" })}
  ${person({ x: 380, y: 500, h: 110, skin: SKIN[1], hair: "#6d4c41", shirt: "#ab47bc", pants: "#ab47bc", skirt: true, hairStyle: "long", armL: "forward", flip: true })}
  <!-- bucket and spade -->
  <path d="M440 470 L470 470 L465 500 L445 500 Z" fill="#fdd835"/><path d="M440 470 q15 -20 30 0" stroke="#f57f17" stroke-width="3" fill="none"/>
  <rect x="200" y="470" width="5" height="30" fill="#e53935" transform="rotate(20 200 470)"/>
`, "#bfe6ff");

const market = svg(`
  <rect x="0" y="420" width="800" height="140" fill="#bdbdbd"/>
  <!-- stall roof -->
  ${Array.from({ length: 8 }, (_, i) => `<rect x="${120 + i * 70}" y="80" width="70" height="60" fill="${i % 2 ? "#fff" : "#2e7d32"}"/>`).join("")}
  <path d="M120 140 ${Array.from({ length: 8 }, () => "q35 26 70 0").join(" ")}" fill="#2e7d32"/>
  <rect x="130" y="140" width="10" height="280" fill="#6d4c41"/><rect x="660" y="140" width="10" height="280" fill="#6d4c41"/>
  <!-- seller behind the stall -->
  ${person({ x: 420, y: 400, h: 200, skin: SKIN[2], hair: "#212121", shirt: "#f9a825", pants: "#4e342e", armL: "forward", armR: "down", extra: `<rect x="-24" y="-126" width="48" height="56" rx="6" fill="#81c784"/>` })}
  <!-- counter with fruit boxes -->
  <rect x="140" y="300" width="520" height="120" fill="#a1887f"/>
  ${[["#e53935", 180], ["#fbc02d", 300], ["#fb8c00", 420], ["#7cb342", 540]].map(([c, x]) => `<rect x="${x}" y="270" width="100" height="40" fill="#8d6e63"/>${[0, 1, 2, 3].map((k) => `<circle cx="${+x + 16 + k * 22}" cy="268" r="12" fill="${c}"/>`).join("")}`).join("")}
  <!-- price signs -->
  ${[["£1", 230], ["£2", 350], ["£1.50", 470], ["£3", 590]].map(([p, x]) => `<rect x="${+x - 26}" y="320" width="52" height="28" rx="4" fill="#fff"/><text x="${x}" y="341" font-family="Arial" font-size="18" text-anchor="middle" fill="#222">${p}</text>`).join("")}
  <!-- customer with a basket paying -->
  ${person({ x: 660, y: 540, h: 200, skin: SKIN[0], hair: "#a1887f", shirt: "#5c6bc0", pants: "#263238", hairStyle: "long", skirt: true, armL: "forward", flip: false })}
  <g transform="translate(700 450)"><path d="M-20 0 L20 0 L14 34 L-14 34 Z" fill="#c8a165"/><path d="M-16 0 q16 -30 32 0" stroke="#8d6e63" stroke-width="3" fill="none"/><circle cx="-6" cy="-2" r="7" fill="#7cb342"/><circle cx="6" cy="-4" r="7" fill="#e53935"/></g>
  <rect x="610" y="402" width="22" height="12" fill="#43a047"/>
  <!-- a child holding a banana -->
  ${person({ x: 90, y: 540, h: 120, skin: SKIN[3], hair: "#111", shirt: "#e53935", pants: "#1e88e5", armR: "up", extra: `<path d="M30 -176 q14 -10 10 -28" stroke="#fbc02d" stroke-width="7" fill="none" stroke-linecap="round"/>` })}
`, "#e3f2fd");

const rain = svg(`
  <rect x="0" y="0" width="800" height="560" fill="#90a4ae"/>
  <!-- buildings -->
  <rect x="0" y="60" width="180" height="300" fill="#607d8b"/><rect x="200" y="20" width="160" height="340" fill="#546e7a"/><rect x="620" y="80" width="180" height="280" fill="#607d8b"/>
  ${[0, 1, 2, 3].map((r) => [0, 1, 2].map((c) => `<rect x="${20 + c * 55}" y="${90 + r * 65}" width="30" height="36" fill="#ffe082" opacity="${(r + c) % 2 ? 0.9 : 0.4}"/>`).join("")).join("")}
  <rect x="0" y="360" width="800" height="40" fill="#9e9e9e"/>
  <rect x="0" y="400" width="800" height="160" fill="#455a64"/>
  <path d="M0 480 h800" stroke="#fff" stroke-width="6" stroke-dasharray="40 30"/>
  <!-- bus coming -->
  <g transform="translate(400 300)">
    <rect x="0" y="0" width="300" height="140" rx="16" fill="#e53935"/>
    ${[0, 1, 2, 3].map((i) => `<rect x="${20 + i * 66}" y="20" width="54" height="44" rx="6" fill="#b3e5fc"/>`).join("")}
    <rect x="250" y="80" width="40" height="20" rx="4" fill="#fff59d"/>
    <rect x="20" y="80" width="80" height="22" fill="#fff"/><text x="60" y="97" font-family="Arial" font-size="18" text-anchor="middle" fill="#222">12</text>
    <circle cx="60" cy="140" r="22" fill="#212121"/><circle cx="240" cy="140" r="22" fill="#212121"/>
  </g>
  <!-- bus stop sign -->
  <rect x="345" y="210" width="6" height="190" fill="#424242"/><circle cx="348" cy="210" r="22" fill="#1565c0"/><text x="348" y="216" font-family="Arial" font-size="14" text-anchor="middle" fill="#fff" font-weight="bold">BUS</text>
  <!-- woman with umbrella waiting -->
  ${person({ x: 280, y: 400, h: 170, skin: SKIN[1], hair: "#3e2723", shirt: "#fdd835", pants: "#37474f", hairStyle: "long", armR: "up" })}
  <path d="M220 222 Q278 170 336 222 Z" fill="#7b1fa2"/><rect x="295" y="222" width="4" height="40" fill="#333"/>
  <!-- man without umbrella running with newspaper over his head -->
  ${person({ x: 110, y: 460, h: 180, skin: SKIN[0], hair: "#5d4037", shirt: "#43a047", pants: "#1a237e", armL: "up", armR: "up", extra: `<rect x="-34" y="-210" width="68" height="14" fill="#eeeeee"/>` })}
  <!-- puddle and splash -->
  <ellipse cx="200" cy="520" rx="80" ry="14" fill="#78909c"/>
  <!-- rain -->
  ${Array.from({ length: 90 }, (_, i) => { const x = (i * 97) % 800; const y = (i * 53) % 540; return `<line x1="${x}" y1="${y}" x2="${x - 6}" y2="${y + 18}" stroke="#e3f2fd" stroke-width="2" opacity="0.7"/>`; }).join("")}
`, "#90a4ae");

const office = svg(`
  <rect x="0" y="0" width="800" height="400" fill="#eceff1"/>
  <rect x="0" y="400" width="800" height="160" fill="#b0bec5"/>
  <!-- screen with a rising chart -->
  <rect x="270" y="40" width="260" height="160" rx="6" fill="#263238"/>
  <rect x="282" y="52" width="236" height="136" fill="#fff"/>
  ${[40, 60, 52, 90, 120].map((v, i) => `<rect x="${300 + i * 42}" y="${180 - v}" width="26" height="${v}" fill="#42a5f5"/>`).join("")}
  <path d="M300 150 L346 128 L388 136 L430 100 L470 70" stroke="#e53935" stroke-width="4" fill="none"/>
  <!-- plant and window -->
  <rect x="620" y="40" width="150" height="200" fill="#b3e5fc" stroke="#fff" stroke-width="8"/>
  <rect x="40" y="300" width="40" height="50" fill="#8d6e63"/><circle cx="60" cy="280" r="34" fill="#66bb6a"/>
  <!-- people around the table -->
  ${seated({ x: 140, y: 470, h: 170, skin: SKIN[2], hair: "#212121", shirt: "#3949ab", pants: "#263238", armR: "up" })}
  ${seated({ x: 660, y: 470, h: 170, skin: SKIN[0], hair: "#ffca28", shirt: "#ec407a", pants: "#37474f", hairStyle: "long", flip: true, armR: "forward", extra: `<rect x="46" y="-114" width="14" height="24" rx="3" fill="#212121"/>` })}
  ${person({ x: 400, y: 420, h: 210, skin: SKIN[3], hair: "#111", shirt: "#fff", pants: "#212121", armL: "up", armR: "down", extra: `<path d="M-4 -138 L0 -100 L4 -138 Z" fill="#c62828"/>` })}
  <!-- table -->
  <rect x="150" y="360" width="500" height="22" rx="6" fill="#795548"/>
  <rect x="190" y="382" width="16" height="120" fill="#5d4037"/><rect x="594" y="382" width="16" height="120" fill="#5d4037"/>
  <!-- laptop, cups and papers -->
  <path d="M220 360 L300 360 L290 300 L230 300 Z" fill="#90a4ae"/><rect x="215" y="356" width="90" height="6" fill="#607d8b"/>
  <rect x="470" y="334" width="20" height="26" rx="4" fill="#fff" stroke="#795548" stroke-width="3"/>
  <rect x="520" y="334" width="20" height="26" rx="4" fill="#fff" stroke="#795548" stroke-width="3"/>
  <rect x="330" y="350" width="60" height="8" fill="#fff" transform="rotate(-6 360 354)"/>
`, "#eceff1");

const party = svg(`
  <rect x="0" y="400" width="800" height="160" fill="#a1887f"/>
  <!-- garland and balloons -->
  <path d="M0 40 Q200 100 400 40 T800 40" stroke="#555" stroke-width="2" fill="none"/>
  ${Array.from({ length: 9 }, (_, i) => `<path d="M${40 + i * 90} ${50 + Math.round(26 * Math.sin((i * Math.PI) / 4.5))} l20 0 l-10 26 Z" fill="${["#e53935", "#fdd835", "#1e88e5", "#43a047"][i % 4]}"/>`).join("")}
  ${[["#e53935", 90, 160], ["#1e88e5", 140, 140], ["#fdd835", 680, 150], ["#8e24aa", 730, 175]].map(([c, x, y]) => `<ellipse cx="${x}" cy="${y}" rx="28" ry="34" fill="${c}"/><path d="M${x} ${+y + 34} q-8 40 6 80" stroke="#555" stroke-width="1.5" fill="none"/>`).join("")}
  <!-- banner -->
  <rect x="260" y="100" width="280" height="56" rx="8" fill="#fff"/><text x="400" y="138" font-family="Arial" font-size="28" text-anchor="middle" fill="#e91e63" font-weight="bold">HAPPY BIRTHDAY</text>
  <!-- table with cake -->
  <rect x="220" y="340" width="360" height="18" fill="#fff"/><rect x="250" y="358" width="14" height="120" fill="#6d4c41"/><rect x="536" y="358" width="14" height="120" fill="#6d4c41"/>
  <rect x="340" y="280" width="120" height="60" rx="8" fill="#f8bbd0"/><rect x="340" y="296" width="120" height="10" fill="#fff"/>
  ${[0, 1, 2, 3, 4, 5, 6].map((i) => `<rect x="${352 + i * 16}" y="256" width="5" height="24" fill="#4fc3f7"/><ellipse cx="${354 + i * 16}" cy="250" rx="4" ry="7" fill="#ffb300"/>`).join("")}
  <!-- presents -->
  <rect x="490" y="300" width="50" height="40" fill="#1e88e5"/><rect x="511" y="300" width="8" height="40" fill="#fdd835"/>
  <rect x="250" y="310" width="40" height="30" fill="#43a047"/><rect x="266" y="310" width="8" height="30" fill="#e53935"/>
  <!-- birthday girl and friends -->
  ${person({ x: 400, y: 520, h: 150, skin: SKIN[1], hair: "#4e342e", shirt: "#ec407a", pants: "#ec407a", skirt: true, hairStyle: "long", extra: `<path d="M-14 -192 L0 -232 L14 -192 Z" fill="#fdd835"/>` })}
  ${person({ x: 180, y: 520, h: 140, skin: SKIN[3], hair: "#111", shirt: "#fb8c00", pants: "#1565c0", armL: "up", armR: "up" })}
  ${person({ x: 620, y: 520, h: 145, skin: SKIN[0], hair: "#ffca28", shirt: "#26a69a", pants: "#3949ab", armR: "wave", flip: true })}
  <!-- dad taking a photo -->
  ${person({ x: 740, y: 560, h: 230, skin: SKIN[2], hair: "#212121", shirt: "#455a64", pants: "#212121", armL: "forward", flip: true, extra: `<rect x="-60" y="-130" width="30" height="20" rx="3" fill="#212121"/><circle cx="-45" cy="-120" r="5" fill="#90caf9"/>` })}
`, "#fff8e1");

const camping = svg(`
  <rect x="0" y="0" width="800" height="560" fill="#1a237e"/>
  ${Array.from({ length: 50 }, (_, i) => `<circle cx="${(i * 131) % 800}" cy="${(i * 71) % 280}" r="${i % 3 ? 1.5 : 2.5}" fill="#fff" opacity="0.9"/>`).join("")}
  <circle cx="650" cy="90" r="40" fill="#fff9c4"/><circle cx="670" cy="80" r="40" fill="#1a237e"/>
  <!-- mountains and forest -->
  <path d="M0 340 L140 180 L260 300 L380 160 L520 320 L640 200 L800 340 Z" fill="#283593"/>
  ${[30, 90, 700, 760].map((x) => `<path d="M${x} 360 l30 -90 l30 90 Z" fill="#1b5e20"/>`).join("")}
  <rect x="0" y="340" width="800" height="220" fill="#2e7d32"/>
  <!-- tent -->
  <path d="M120 440 L240 280 L360 440 Z" fill="#ff7043"/><path d="M240 280 L240 440 L200 440 Z" fill="#bf360c"/>
  <!-- lake -->
  <ellipse cx="660" cy="420" rx="130" ry="30" fill="#3949ab"/>
  <!-- campfire -->
  <g transform="translate(470 470)">
    <rect x="-40" y="-8" width="80" height="12" rx="5" fill="#6d4c41" transform="rotate(12)"/><rect x="-40" y="-8" width="80" height="12" rx="5" fill="#5d4037" transform="rotate(-12)"/>
    <path d="M-26 -6 Q-30 -50 0 -80 Q30 -50 26 -6 Z" fill="#ff9800"/><path d="M-12 -6 Q-14 -34 0 -52 Q14 -34 12 -6 Z" fill="#ffeb3b"/>
  </g>
  <circle cx="470" cy="440" r="120" fill="#ff9800" opacity="0.08"/>
  <!-- man playing the guitar on a log -->
  <rect x="300" y="470" width="120" height="24" rx="10" fill="#6d4c41"/>
  ${seated({ x: 330, y: 540, h: 160, skin: SKIN[0], hair: "#5d4037", shirt: "#c62828", pants: "#263238", extra: `<ellipse cx="30" cy="-100" rx="24" ry="18" fill="#a1887f"/><rect x="40" y="-150" width="8" height="56" fill="#5d4037" transform="rotate(30 44 -122)"/>` })}
  <!-- woman toasting a marshmallow -->
  <rect x="540" y="480" width="120" height="24" rx="10" fill="#6d4c41"/>
  ${seated({ x: 610, y: 550, h: 160, skin: SKIN[2], hair: "#212121", shirt: "#0288d1", pants: "#37474f", hairStyle: "long", flip: true, extra: `<line x1="52" y1="-104" x2="110" y2="-120" stroke="#795548" stroke-width="3"/><circle cx="112" cy="-121" r="6" fill="#fff"/>` })}
`, "#1a237e");

export const SCENES = { kitchen, park, beach, market, rain, office, party, camping };
