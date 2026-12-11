// Assessments (แบบทดสอบ): the test format, scoring and the result view shared by the
// public test page (test.html) and HRS's "แบบทดสอบ" tab.
//
// A test is one JSON definition. For now tests are written by Claude and added with a
// SQL file (see supabase/015_assessments.sql); a builder in the web can come later and
// produce the same JSON.
//
// Definition (type "likert": every question is a 1–5 self-rating):
// {
//   type: 'likert',
//   subtitle, intro,
//   scale: { min: 1, max: 5, labels: ['…', …] },
//   dimensions: [{ key, name }],
//   questions: [{ id, text, dim }],
//   levels: [{ min, max, name, meaning }]      // ranges of the total score
// }
// In Supabase mode the database scores every answer sheet (assessment_submit); the
// scoring here is the same rule, used for the demo and to label results.
import { esc } from './ui.js';
import { hasAvatar, robotAvatar } from './avatars.js';

export const TAKER_TYPES = { employee: 'พนักงาน', candidate: 'ผู้สมัคร' };

export const AI_COMPETENCY = {
  id: 'ai-competency',
  title: 'แบบประเมินตนเอง AI Competency',
  definition: {
    type: 'likert',
    subtitle: 'วันนี้...คุณอยู่ตรงไหนในโลก AI?',
    intro: 'ให้คะแนนตนเองตามความเป็นจริงในแต่ละข้อ ไม่มีคำตอบถูกหรือผิด ผลการประเมินใช้เพื่อวางแผนพัฒนาทักษะด้าน AI ไม่ได้ใช้ประเมินผลงาน',
    taker: {
      askType: false,
      unitLabel: 'ฝ่าย / แผนก',
      units: ['INT', 'ACF', 'HRS', 'OHS/DCC', 'WHS', 'DBD', 'AMD', 'PJT', 'BCC', 'EST', 'ASM', 'PRO', 'ICT', 'BIM'],
      unitOther: true
    },
    scale: { min: 1, max: 5, labels: ['ยังทำไม่ได้', 'ทำได้น้อย', 'ทำได้บางส่วน', 'ทำได้ดี', 'ทำได้ดีมาก'] },
    dimensions: [
      { key: 'literacy', name: 'AI Literacy' },
      { key: 'mindset', name: 'AI Mindset' },
      { key: 'tools', name: 'AI Tool Proficiency' },
      { key: 'prompt', name: 'Prompt Engineering' },
      { key: 'critical', name: 'Critical Thinking' },
      { key: 'application', name: 'AI Application' },
      { key: 'ethics', name: 'AI Ethics & Security' },
      { key: 'innovation', name: 'AI Innovation' }
    ],
    questions: [
      { id: 'q1', dim: 'literacy', text: 'ฉันสามารถอธิบายความสามารถและข้อจำกัดของ AI ได้' },
      { id: 'q2', dim: 'mindset', text: 'ฉันเปิดรับและกล้าทดลองใช้ AI เพื่อพัฒนาวิธีการทำงาน' },
      { id: 'q3', dim: 'tools', text: 'ฉันสามารถเลือกเครื่องมือ AI ให้เหมาะสมกับลักษณะงานได้' },
      { id: 'q4', dim: 'prompt', text: 'ฉันสามารถเขียนคำสั่งให้ AI เข้าใจและสร้างผลลัพธ์ตรงตามความต้องการได้' },
      { id: 'q5', dim: 'critical', text: 'ฉันสามารถตรวจสอบข้อเท็จจริงและความน่าเชื่อถือของข้อมูลที่ได้รับจาก AI ได้' },
      { id: 'q6', dim: 'critical', text: 'ฉันสามารถปรับปรุงผลลัพธ์จาก AI ให้ถูกต้องและเหมาะสมกับงานได้' },
      { id: 'q7', dim: 'application', text: 'ฉันสามารถนำ AI มาใช้ลดขั้นตอนหรือระยะเวลาในการทำงานของตนเองได้' },
      { id: 'q8', dim: 'ethics', text: 'ฉันสามารถแยกแยะได้ว่าข้อมูลใดสามารถหรือไม่ควรนำเข้าสู่ระบบ AI' },
      { id: 'q9', dim: 'ethics', text: 'ฉันสามารถใช้ AI โดยคำนึงถึงลิขสิทธิ์ ความเป็นส่วนตัว และความรับผิดชอบต่อผลลัพธ์' },
      { id: 'q10', dim: 'innovation', text: 'ฉันสามารถใช้ AI สร้างแนวคิดใหม่หรือพัฒนากระบวนการทำงานให้ดีขึ้นได้' }
    ],
    levels: [
      { min: 1, max: 10, name: 'Level 1: AI Beginner', meaning: 'เริ่มต้นเรียนรู้' },
      { min: 11, max: 20, name: 'Level 2: AI Learner', meaning: 'กำลังพัฒนาความสามารถ' },
      { min: 21, max: 30, name: 'Level 3: AI User', meaning: 'สามารถใช้งานได้ด้วยตนเอง' },
      { min: 31, max: 40, name: 'Level 4: AI Practitioner', meaning: 'ประยุกต์ใช้งานได้อย่างมีประสิทธิภาพ' },
      { min: 41, max: 50, name: 'Level 5: AI Innovator', meaning: 'มีความพร้อมในการต่อยอดนวัตกรรม' }
    ]
  }
};

// Who-are-you questions of a test (definition.taker; all optional):
//   askType   false = don't ask employee / candidate (default: ask)
//   units     a list to pick the department from (default: a free text box)
//   unitLabel what the department is called, unitOther false = no "อื่นๆ" choice
export const OTHER_UNIT = '__other';
export function takerSettings(def) {
  const t = (def && def.taker) || {};
  return {
    askType: t.askType !== false,
    units: Array.isArray(t.units) && t.units.length ? t.units : null,
    unitLabel: t.unitLabel || 'ฝ่าย / หน่วยงาน',
    unitOther: t.unitOther !== false
  };
}

export const maxScore =(def) => def.questions.length * def.scale.max;
export const levelOf = (def, total) => {
  const i = def.levels.findIndex((l) => total >= l.min && total <= l.max);
  return i < 0 ? null : { index: i, ...def.levels[i] };
};

// Checks and scores one answer sheet: { q1: 4, … } → total, level and the mean of each dimension.
export function scoreLikert(def, answers) {
  const clean = {};
  for (const q of def.questions) {
    const v = Number(answers[q.id]);
    if (!Number.isInteger(v) || v < def.scale.min || v > def.scale.max) throw new Error('กรุณาตอบให้ครบทุกข้อ');
    clean[q.id] = v;
  }
  const total = Object.values(clean).reduce((s, v) => s + v, 0);
  const dims = def.dimensions.map((d) => {
    const vals = def.questions.filter((q) => q.dim === d.key).map((q) => clean[q.id]);
    return { key: d.key, name: d.name, avg: vals.length ? Math.round((vals.reduce((s, v) => s + v, 0) / vals.length) * 100) / 100 : null };
  });
  const level = levelOf(def, total);
  if (!level) throw new Error('คะแนนไม่อยู่ในเกณฑ์แปลผล');
  return { answers: clean, total, max: maxScore(def), level, dims };
}

// Five colours for the levels, low to high.
export const LEVEL_COLORS = ['#ECEBE7', '#FFD84D', '#8EC5FF', '#C8F169', '#5B3DF5'];
export const LEVEL_TEXT = ['#3D3C38', '#4A3B00', '#0B3A66', '#2E4A00', '#FFFFFF'];
export const levelPill = (level) => (level
  ? `<span class="pill" style="background:${LEVEL_COLORS[level.index] || '#ECEBE7'};color:${LEVEL_TEXT[level.index] || '#111'}">${esc(level.name)}</span>`
  : '');

// Spider chart of dimension means on the 1–5 scale. series: [{ values: [n|null], color, dash }].
export function dimRadar(dims, series, { max = 5, label = 'กราฟผลรายด้าน' } = {}) {
  const size = 380, cx = size / 2, cy = size / 2 + 6, R = 120;
  const n = dims.length;
  const angle = (i) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const pt = (i, v) => [cx + Math.cos(angle(i)) * R * (v / max), cy + Math.sin(angle(i)) * R * (v / max)];
  const ring = (v) => dims.map((_, i) => pt(i, v).join(',')).join(' ');
  const labels = dims.map((d, i) => {
    const [x, y] = pt(i, max * 1.2);
    const anchor = Math.abs(x - cx) < 8 ? 'middle' : x > cx ? 'start' : 'end';
    return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}" dominant-baseline="middle" class="radar-label">${esc(d.name)}</text>`;
  }).join('');
  const shapes = series.map((s) => {
    const pts = dims.map((_, i) => pt(i, s.values[i] ?? 0));
    return `<g class="radar-shape" style="transform-origin:${cx}px ${cy}px">
      <polygon points="${pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')}" fill="${s.color}" fill-opacity="0.14" stroke="${s.color}" stroke-width="2.5" stroke-dasharray="${s.dash || ''}" stroke-linejoin="round"/>
      ${pts.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="#fff" stroke="${s.color}" stroke-width="2"/>`).join('')}
    </g>`;
  }).join('');
  return `<svg viewBox="-40 0 ${size + 80} ${size + 12}" class="radar" role="img" aria-label="${esc(label)}">
    ${Array.from({ length: max }, (_, k) => `<polygon points="${ring(k + 1)}" fill="none" stroke="#E2E0D9" stroke-width="1"/>`).join('')}
    ${dims.map((_, i) => { const [x, y] = pt(i, max); return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#E2E0D9"/>`; }).join('')}
    ${[1, 3, 5].filter((v) => v <= max).map((v) => `<text x="${cx + 4}" y="${(cy - R * v / max + 12).toFixed(1)}" class="radar-tick">${v}</text>`).join('')}
    ${shapes}
    ${labels}
  </svg>`;
}

export const fmtAvg = (v) => (v == null ? '–' : (Math.round(v * 100) / 100).toFixed(2));

// Bars for dimension means (1–5), in the definition's order.
export function dimBars(dims) {
  return `<div class="assess-dims">${dims.map((d) => `
    <div class="assess-dim">
      <div class="assess-dim-head"><span>${esc(d.name)}</span><strong>${fmtAvg(d.avg)}</strong></div>
      <div class="hbar-track"><div style="width:${d.avg == null ? 0 : (d.avg / 5) * 100}%;background:var(--violet)"></div></div>
    </div>`).join('')}</div>`;
}

// The five levels as a ladder, the reached one highlighted.
export function levelLadder(def, level) {
  return `<ol class="assess-ladder">${def.levels.map((l, i) => `
    <li class="${level && level.index === i ? 'on' : ''}" style="--lv:${LEVEL_COLORS[i]};--lvt:${LEVEL_TEXT[i]}">
      <span class="assess-ladder-range">${l.min}–${l.max}</span>
      <span class="assess-ladder-name">${esc(l.name)}</span>
      <span class="assess-ladder-meaning">${esc(l.meaning)}</span>
    </li>`).join('')}</ol>`;
}

// One person's result: score, level, ladder, radar, dimension bars, strengths / to develop.
// r: { total, max, level, dims, takerName?, submittedAt? }
// r.assessmentId picks the avatar set (AI Competency: a robot per level).
export function resultHTML(def, r, { heading = '' } = {}) {
  const avatar = r.level && hasAvatar(r.assessmentId)
    ? `<div class="assess-avatar" style="--lv:${LEVEL_COLORS[r.level.index] || '#ECEBE7'}">${robotAvatar(r.level.index, { size: 150, label: `หุ่นยนต์ประจำ ${r.level.name}` })}</div>`
    : '';
  const ranked = r.dims.filter((d) => d.avg != null).slice().sort((a, b) => b.avg - a.avg);
  const top = ranked.slice(0, 2);
  const low = ranked.slice(-2).reverse();
  return `
    <div class="assess-result">
      ${heading}
      <div class="assess-hero${avatar ? ' has-avatar' : ''}">
      ${avatar}
      <div class="assess-score">
        <div class="assess-score-num"><strong>${r.total}</strong><span>/ ${r.max} คะแนน</span></div>
        <div class="assess-score-level">
          ${levelPill(r.level)}
          <p>${esc(r.level ? r.level.meaning : '')}</p>
        </div>
      </div>
      </div>
      ${levelLadder(def, r.level)}
      <div class="assess-split">
        <section class="assess-box">
          <h3>ผลรายด้าน (คะแนนเฉลี่ย 1–5)</h3>
          ${dimRadar(r.dims, [{ values: r.dims.map((d) => d.avg), color: '#5B3DF5' }])}
        </section>
        <section class="assess-box">
          <h3>คะแนนแต่ละด้าน</h3>
          ${dimBars(r.dims)}
          <div class="assess-notes">
            <div><span class="assess-note-tag good">จุดแข็ง</span>${top.map((d) => esc(d.name)).join(', ')}</div>
            <div><span class="assess-note-tag grow">ควรพัฒนา</span>${low.map((d) => esc(d.name)).join(', ')}</div>
          </div>
        </section>
      </div>
      <p class="muted assess-foot">ผลการประเมินนี้มาจากการประเมินตนเองเบื้องต้น อาจไม่สะท้อนถึงสมรรถนะจริงของท่านได้อย่างแม่นยำ</p>
    </div>`;
}
