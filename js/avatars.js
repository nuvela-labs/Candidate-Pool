// Robot avatars for the AI Competency levels (1–5): sharp outlines, acrylic-paint fill.
// Original drawings; only the line style is inspired by hand-drawn character stickers.
// robotAvatar(levelIndex, { size, label }) → an <svg> string. Each call gets its own filter id,
// so several robots can sit on one page.
let n = 0;
const paint = (id) => `<defs>
      <filter id="${id}" x="-6%" y="-6%" width="112%" height="112%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.05 0.6" numOctaves="3" seed="9" result="noise"/>
        <feDiffuseLighting in="noise" surfaceScale="2.4" lighting-color="#ffffff" result="bump">
          <feDistantLight azimuth="225" elevation="58"/>
        </feDiffuseLighting>
        <feComponentTransfer in="bump" result="bumpSoft">
          <feFuncR type="linear" slope="0.34" intercept="0.74"/>
          <feFuncG type="linear" slope="0.34" intercept="0.74"/>
          <feFuncB type="linear" slope="0.34" intercept="0.74"/>
        </feComponentTransfer>
        <feBlend in="SourceGraphic" in2="bumpSoft" mode="multiply" result="tex"/>
        <feGaussianBlur in="SourceAlpha" stdDeviation="5" result="blur"/>
        <feOffset in="blur" dx="-5" dy="-6" result="off"/>
        <feComposite in="SourceAlpha" in2="off" operator="out" result="shadeMask"/>
        <feFlood flood-color="#2B1A10" flood-opacity="0.24"/>
        <feComposite in2="shadeMask" operator="in" result="shade"/>
        <feMerge result="painted"><feMergeNode in="tex"/><feMergeNode in="shade"/></feMerge>
        <feComposite in="painted" in2="SourceAlpha" operator="in"/>
      </filter>
</defs>`;

const ROBOTS = [
  (id) => `
 <g filter="url(#${id})" stroke="#1B1411" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">
  <ellipse cx="100" cy="182" rx="46" ry="7" fill="#000" fill-opacity=".08" stroke="none"/>
  <!-- feet -->
  <rect x="72" y="164" width="22" height="14" rx="6" fill="#BDB8AE"/>
  <rect x="106" y="164" width="22" height="14" rx="6" fill="#BDB8AE"/>
  <!-- body -->
  <rect x="64" y="112" width="72" height="56" rx="16" fill="#DEDAD2"/>
  <path d="M70 156 q30 10 60 0" fill="none" stroke="#BDB8AE" stroke-width="5" opacity=".7"/>
  <!-- loading bar -->
  <rect x="78" y="128" width="44" height="10" rx="5" fill="#fff"/>
  <rect x="78" y="128" width="12" height="10" rx="5" fill="#FFD84D"/>
  <!-- arms -->
  <path d="M64 128 q-14 6 -12 22" fill="none"/>
  <circle cx="52" cy="152" r="6" fill="#DEDAD2"/>
  <path d="M136 128 q14 6 12 22" fill="none"/>
  <circle cx="148" cy="152" r="6" fill="#DEDAD2"/>
  <!-- head -->
  <line x1="100" y1="54" x2="100" y2="36"/>
  <circle cx="100" cy="31" r="6" fill="#ECEBE7"/>
  <rect x="54" y="54" width="92" height="64" rx="20" fill="#E8E5DE"/>
  <path d="M62 74 q1 -11 13 -14 M68 80 q0 -4 3 -7" fill="none" stroke="#fff" stroke-width="4.5" stroke-opacity=".8"/>
  <path d="M70 124 q2 -7 10 -8" fill="none" stroke="#fff" stroke-width="4" stroke-opacity=".6"/>
  <rect x="66" y="66" width="68" height="40" rx="12" fill="#4A4540"/>
  <!-- sleepy eyes -->
  <path d="M80 86 q6 5 12 0" fill="none" stroke="#CFE8FF" stroke-width="3"/>
  <path d="M108 86 q6 5 12 0" fill="none" stroke="#CFE8FF" stroke-width="3"/>
  <path d="M96 97 h8" fill="none" stroke="#CFE8FF" stroke-width="2.5"/>
  <!-- bolts -->
  <circle cx="54" cy="86" r="5" fill="#BDB8AE"/>
  <circle cx="146" cy="86" r="5" fill="#BDB8AE"/>
 </g>
 <!-- doodles -->
 <g fill="none" stroke="#1B1411" stroke-width="2.6" stroke-linecap="round">
  <path d="M154 38 q8 -8 14 0 q4 6 -6 11 v6"/><circle cx="162" cy="62" r="1.6" fill="#1B1411"/>
  <path d="M38 50 l4 4 M42 50 l-4 4" opacity=".6"/>
 </g>
`,
  (id) => `
 <g filter="url(#${id})" stroke="#1B1411" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">
  <ellipse cx="100" cy="182" rx="46" ry="7" fill="#000" fill-opacity=".08" stroke="none"/>
  <rect x="72" y="164" width="22" height="14" rx="6" fill="#E8B92C"/>
  <rect x="106" y="164" width="22" height="14" rx="6" fill="#E8B92C"/>
  <rect x="62" y="110" width="76" height="58" rx="22" fill="#FFD84D"/>
  <path d="M68 156 q32 10 64 0" fill="none" stroke="#E8B92C" stroke-width="5" opacity=".8"/>
  <!-- book held in both hands -->
  <path d="M70 130 l30 6 l30 -6 v26 l-30 6 l-30 -6 z" fill="#fff"/>
  <path d="M100 136 v26" fill="none"/>
  <path d="M78 140 h14 M78 147 h12 M108 140 h14 M108 147 h10" fill="none" stroke-width="2" opacity=".55"/>
  <circle cx="66" cy="142" r="7" fill="#FFD84D"/>
  <circle cx="134" cy="142" r="7" fill="#FFD84D"/>
  <!-- head -->
  <line x1="100" y1="50" x2="100" y2="34"/>
  <path d="M93 32 q7 -14 14 0 q0 6 -7 8 q-7 -2 -7 -8z" fill="#FFF3B0"/>
  <ellipse cx="100" cy="82" rx="46" ry="34" fill="#FFE27A"/>
  <path d="M62 74 q1 -11 13 -14 M68 80 q0 -4 3 -7" fill="none" stroke="#fff" stroke-width="4.5" stroke-opacity=".8"/>
  <path d="M70 124 q2 -7 10 -8" fill="none" stroke="#fff" stroke-width="4" stroke-opacity=".6"/>
  <ellipse cx="100" cy="86" rx="34" ry="22" fill="#4A4540"/>
  <!-- round glasses -->
  <circle cx="86" cy="86" r="10" fill="#4A4540" stroke="#fff" stroke-width="3"/>
  <circle cx="114" cy="86" r="10" fill="#4A4540" stroke="#fff" stroke-width="3"/>
  <path d="M96 86 h8" fill="none" stroke="#fff" stroke-width="3"/>
  <circle cx="86" cy="87" r="3" fill="#CFE8FF" stroke="none"/>
  <circle cx="114" cy="87" r="3" fill="#CFE8FF" stroke="none"/>
  <path d="M95 101 q5 3 10 0" fill="none" stroke="#CFE8FF" stroke-width="2.5"/>
  <circle cx="54" cy="82" r="5" fill="#E8B92C"/>
  <circle cx="146" cy="82" r="5" fill="#E8B92C"/>
 </g>
 <g fill="none" stroke="#1B1411" stroke-width="2.4" stroke-linecap="round" opacity=".75">
  <path d="M150 40 l6 -6 M158 46 l8 -2 M148 30 l0 -8"/>
  <text x="34" y="44" font-family="Anuphan" font-size="15" fill="#1B1411" stroke="none" font-weight="700">abc</text>
 </g>
`,
  (id) => `
 <g filter="url(#${id})" stroke="#1B1411" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">
  <ellipse cx="100" cy="182" rx="46" ry="7" fill="#000" fill-opacity=".08" stroke="none"/>
  <rect x="72" y="164" width="22" height="14" rx="6" fill="#5E9FE0"/>
  <rect x="106" y="164" width="22" height="14" rx="6" fill="#5E9FE0"/>
  <rect x="62" y="110" width="76" height="58" rx="18" fill="#8EC5FF"/>
  <path d="M68 156 q32 10 64 0" fill="none" stroke="#5E9FE0" stroke-width="5" opacity=".8"/>
  <!-- chat bubble screen -->
  <path d="M82 124 h36 a6 6 0 0 1 6 6 v14 a6 6 0 0 1 -6 6 h-20 l-8 7 v-7 h-8 a6 6 0 0 1 -6 -6 v-14 a6 6 0 0 1 6 -6z" fill="#fff"/>
  <circle cx="92" cy="137" r="2.4" fill="#1B1411" stroke="none"/>
  <circle cx="100" cy="137" r="2.4" fill="#1B1411" stroke="none"/>
  <circle cx="108" cy="137" r="2.4" fill="#1B1411" stroke="none"/>
  <!-- left arm down, right arm waving -->
  <path d="M62 128 q-12 8 -10 24" fill="none"/>
  <circle cx="52" cy="154" r="7" fill="#8EC5FF"/>
  <path d="M138 124 q16 -6 18 -26" fill="none"/>
  <circle cx="157" cy="94" r="8" fill="#8EC5FF"/>
  <!-- head -->
  <line x1="100" y1="52" x2="100" y2="34"/>
  <circle cx="100" cy="29" r="6" fill="#FFD84D"/>
  <rect x="54" y="52" width="92" height="64" rx="22" fill="#B5DAFF"/>
  <path d="M62 74 q1 -11 13 -14 M68 80 q0 -4 3 -7" fill="none" stroke="#fff" stroke-width="4.5" stroke-opacity=".8"/>
  <path d="M70 124 q2 -7 10 -8" fill="none" stroke="#fff" stroke-width="4" stroke-opacity=".6"/>
  <rect x="66" y="64" width="68" height="40" rx="12" fill="#4A4540"/>
  <!-- happy eyes ^ ^ -->
  <path d="M80 89 l6 -7 l6 7" fill="none" stroke="#CFE8FF" stroke-width="3"/>
  <path d="M108 89 l6 -7 l6 7" fill="none" stroke="#CFE8FF" stroke-width="3"/>
  <path d="M93 96 q7 6 14 0" fill="none" stroke="#CFE8FF" stroke-width="2.6"/>
  <circle cx="76" cy="98" r="3.5" fill="#FFB3D1" stroke="none"/>
  <circle cx="124" cy="98" r="3.5" fill="#FFB3D1" stroke="none"/>
  <circle cx="54" cy="84" r="5" fill="#5E9FE0"/>
  <circle cx="146" cy="84" r="5" fill="#5E9FE0"/>
 </g>
 <g fill="none" stroke="#1B1411" stroke-width="2.4" stroke-linecap="round" opacity=".7">
  <path d="M168 86 q6 -2 8 -8 M170 100 q6 2 10 -2"/>
  <path d="M34 60 l6 0 M37 57 l0 6"/>
 </g>
`,
  (id) => `
 <g filter="url(#${id})" stroke="#1B1411" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">
  <ellipse cx="100" cy="184" rx="48" ry="7" fill="#000" fill-opacity=".08" stroke="none"/>
  <rect x="72" y="166" width="22" height="14" rx="6" fill="#9DCB3B"/>
  <rect x="106" y="166" width="22" height="14" rx="6" fill="#9DCB3B"/>
  <!-- body -->
  <rect x="62" y="108" width="76" height="62" rx="20" fill="#C8F169"/>
  <path d="M70 124 q2 -7 10 -8" fill="none" stroke="#fff" stroke-width="4" stroke-opacity=".6"/>
  <!-- arms reaching to the laptop -->
  <path d="M64 124 q-12 10 -6 26" fill="none"/>
  <path d="M136 124 q12 10 6 26" fill="none"/>
  <!-- laptop: screen facing us, keyboard base below -->
  <rect x="64" y="112" width="72" height="44" rx="7" fill="#F4F2EC"/>
  <rect x="70" y="118" width="60" height="32" rx="4" fill="#E3F4FF"/>
  <rect x="77" y="136" width="8" height="9" rx="1.5" fill="#8EC5FF" stroke-width="2"/>
  <rect x="89" y="130" width="8" height="15" rx="1.5" fill="#C8F169" stroke-width="2"/>
  <rect x="101" y="124" width="8" height="21" rx="1.5" fill="#8C73FF" stroke-width="2"/>
  <path d="M113 133 l4 4 l8 -9" fill="none" stroke="#2E7D32" stroke-width="3.2"/>
  <path d="M58 156 h84 l-7 10 h-70 z" fill="#D9D6CF"/>
  <path d="M92 161 h16" fill="none" stroke-width="2.4"/>
  <!-- hands holding the base -->
  <circle cx="58" cy="155" r="7.5" fill="#C8F169"/>
  <circle cx="142" cy="155" r="7.5" fill="#C8F169"/>
  <!-- head -->
  <line x1="100" y1="50" x2="100" y2="34"/>
  <circle cx="100" cy="29" r="6" fill="#FFD84D"/>
  <rect x="52" y="50" width="96" height="62" rx="20" fill="#DDF7A0"/>
  <path d="M62 74 q1 -11 13 -14 M68 80 q0 -4 3 -7" fill="none" stroke="#fff" stroke-width="4.5" stroke-opacity=".8"/>
  <rect x="64" y="61" width="72" height="40" rx="13" fill="#4A4540"/>
  <!-- kind face: soft raised brows, round shiny eyes, wide smile, rosy cheeks -->
  <path d="M79 72 q6 -4 12 0" fill="none" stroke="#CFE8FF" stroke-width="2.6"/>
  <path d="M109 72 q6 -4 12 0" fill="none" stroke="#CFE8FF" stroke-width="2.6"/>
  <circle cx="85" cy="81" r="5" fill="#CFE8FF" stroke="none"/>
  <circle cx="115" cy="81" r="5" fill="#CFE8FF" stroke="none"/>
  <circle cx="86.6" cy="79.4" r="1.6" fill="#fff" stroke="none"/>
  <circle cx="116.6" cy="79.4" r="1.6" fill="#fff" stroke="none"/>
  <path d="M90 90 q10 9 20 0" fill="none" stroke="#CFE8FF" stroke-width="2.8"/>
  <circle cx="74" cy="92" r="4" fill="#FFB3D1" stroke="none"/>
  <circle cx="126" cy="92" r="4" fill="#FFB3D1" stroke="none"/>
  <circle cx="52" cy="82" r="5" fill="#9DCB3B"/>
  <circle cx="148" cy="82" r="5" fill="#9DCB3B"/>
 </g>
 <!-- floating gear -->
 <g filter="url(#${id})" stroke="#1B1411" stroke-width="3" stroke-linejoin="round" transform="translate(34 50)">
  <path d="M0 -14 l4 0 l1 5 l5 2 l4 -3 l3 3 l-3 4 l2 5 l5 1 l0 4 l-5 1 l-2 5 l3 4 l-3 3 l-4 -3 l-5 2 l-1 5 l-4 0 l-1 -5 l-5 -2 l-4 3 l-3 -3 l3 -4 l-2 -5 l-5 -1 l0 -4 l5 -1 l2 -5 l-3 -4 l3 -3 l4 3 l5 -2z" fill="#D9D6CF" transform="translate(-2 2)"/>
  <circle cx="0" cy="2" r="4" fill="#fff"/>
 </g>
 <!-- little heart -->
 <path d="M162 44 c-4 -6 -12 -2 -8 5 l8 8 l8 -8 c4 -7 -4 -11 -8 -5z" fill="#FFB3D1" stroke="#1B1411" stroke-width="2.6" stroke-linejoin="round"/>
`,
  (id) => `
 <g filter="url(#${id})" stroke="#1B1411" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">
  <ellipse cx="100" cy="190" rx="34" ry="5" fill="#000" fill-opacity=".06" stroke="none"/>
  <!-- rocket flames -->
  <path d="M78 166 q4 14 0 22 q8 -4 10 -14 q2 10 8 12 q-4 -10 0 -20z" fill="#FF7A3D"/>
  <path d="M110 166 q4 14 0 22 q8 -4 10 -14 q2 10 8 12 q-4 -10 0 -20z" fill="#FF7A3D"/>
  <rect x="72" y="156" width="24" height="14" rx="6" fill="#5B3DF5"/>
  <rect x="104" y="156" width="24" height="14" rx="6" fill="#5B3DF5"/>
  <rect x="62" y="104" width="76" height="56" rx="20" fill="#8C73FF"/>
  <path d="M68 148 q32 10 64 0" fill="none" stroke="#5B3DF5" stroke-width="5" opacity=".7"/>
  <!-- star badge -->
  <path d="M100 118 l5 10 l11 1 l-8 8 l2 11 l-10 -6 l-10 6 l2 -11 l-8 -8 l11 -1z" fill="#FFD84D"/>
  <!-- both arms up -->
  <path d="M62 118 q-16 -6 -18 -26" fill="none"/>
  <circle cx="43" cy="88" r="7" fill="#8C73FF"/>
  <path d="M138 118 q16 -6 18 -26" fill="none"/>
  <circle cx="157" cy="88" r="7" fill="#8C73FF"/>
  <!-- head -->
  <rect x="54" y="46" width="92" height="62" rx="22" fill="#B3A3FF"/>
  <path d="M62 74 q1 -11 13 -14 M68 80 q0 -4 3 -7" fill="none" stroke="#fff" stroke-width="4.5" stroke-opacity=".8"/>
  <path d="M70 124 q2 -7 10 -8" fill="none" stroke="#fff" stroke-width="4" stroke-opacity=".6"/>
  <rect x="66" y="58" width="68" height="38" rx="12" fill="#4A4540"/>
  <!-- star eyes -->
  <path d="M86 70 l2.6 5 l5.4 .6 l-4 3.8 l1 5.4 l-5 -2.6 l-5 2.6 l1 -5.4 l-4 -3.8 l5.4 -.6z" fill="#FFD84D" stroke="none"/>
  <path d="M114 70 l2.6 5 l5.4 .6 l-4 3.8 l1 5.4 l-5 -2.6 l-5 2.6 l1 -5.4 l-4 -3.8 l5.4 -.6z" fill="#FFD84D" stroke="none"/>
  <path d="M92 88 q8 7 16 0" fill="none" stroke="#CFE8FF" stroke-width="2.8"/>
  <circle cx="54" cy="78" r="5" fill="#5B3DF5"/>
  <circle cx="146" cy="78" r="5" fill="#5B3DF5"/>
  <!-- glowing bulb above -->
  <line x1="100" y1="46" x2="100" y2="38"/>
  <path d="M90 26 a12 12 0 1 1 20 0 q-4 5 -4 10 h-12 q0 -5 -4 -10z" fill="#FFE27A"/>
  <path d="M94 38 h12" fill="none"/>
 </g>
 <g fill="none" stroke="#1B1411" stroke-width="2.4" stroke-linecap="round">
  <path d="M100 4 v6 M78 12 l4 5 M122 12 l-4 5" stroke="#E8B92C" stroke-width="3"/>
  <path d="M28 124 l0 10 M23 129 l10 0" opacity=".7"/>
  <path d="M170 128 l0 8 M166 132 l8 0" opacity=".7"/>
  <path d="M164 46 l0 6 M161 49 l6 0" opacity=".7"/>
 </g>
`,
];

export const AVATAR_TESTS = new Set(['ai-competency']);
export const hasAvatar = (assessmentId) => AVATAR_TESTS.has(assessmentId);

export function robotAvatar(levelIndex, { size = 160, label = '', cls = '' } = {}) {
  const draw = ROBOTS[levelIndex];
  if (!draw) return '';
  const id = `cp-acrylic-${++n}`;
  // Small icons: flat colour (the brush texture turns muddy below ~60px).
  const small = size < 60;
  const body = small ? draw(id).replace(/ filter="url\(#[^)]+\)"/g, '') : paint(id) + draw(id);
  return `<svg viewBox="0 0 200 200" width="${size}" height="${size}" class="${cls ? `robot-avatar ${cls}` : 'robot-avatar'}" role="img" aria-label="${label || `หุ่นยนต์ระดับ ${levelIndex + 1}`}">${body}</svg>`;
}
