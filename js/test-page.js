// Public test page (test.html). No sign-in: anyone with the link can take the test.
//   test.html?a=<test id>   take a test: who you are → the questions → your result
//   test.html?r=<token>     come back to your own result later (the link is shown after you finish)
// The answers are scored by the database (supabase/015_assessments.sql), never by this page.
import { esc, LOGO, toast, errorMessage } from './ui.js';
import { store } from './data/store.js';
import { TAKER_TYPES, resultHTML, takerSettings, OTHER_UNIT } from './assessment.js';

const root = document.getElementById('app');
const params = new URLSearchParams(location.search);
const st = {
  view: 'loading', error: '', busy: false,
  test: null, taker: { name: '', type: 'employee', code: '', unit: '', unitSel: '', unitOther: '' }, consent: false, answers: {},
  result: null, missing: new Set()
};
const draftKey = () => `assessment-draft-${st.test.id}`;
function saveDraft() {
  try { sessionStorage.setItem(draftKey(), JSON.stringify({ taker: st.taker, answers: st.answers })); } catch (e) { /* ignore */ }
}
function loadDraft() {
  try {
    const d = JSON.parse(sessionStorage.getItem(draftKey()) || 'null');
    if (d) { st.taker = { ...st.taker, ...d.taker }; st.answers = d.answers || {}; }
  } catch (e) { /* ignore */ }
}

const shell = (inner) => `
  <div class="tp">
    <header class="tp-head"><div class="logo">${LOGO}<span>Candidate Pool<span class="logo-sub" style="color:var(--muted)">แบบทดสอบ</span></span></div></header>
    <main class="tp-main">${inner}</main>
  </div>`;

function messageView(title, text) {
  return shell(`<section class="tp-card tp-center"><h1 class="tp-title">${esc(title)}</h1><p class="muted">${esc(text)}</p></section>`);
}

const CONSENT_TIP = 'แบบสอบถามนี้เป็นส่วนหนึ่งของการพัฒนาสมรรถนะภายในองค์กร เข้าถึงได้เฉพาะผู้มีส่วนเกี่ยวข้องเท่านั้น';

// Department as a list (plus "อื่นๆ" with a box to type it in), when the test gives one.
function unitPicker(tk) {
  const other = st.taker.unitSel === OTHER_UNIT;
  return `<div class="form-grid">
      <div class="field ${other ? '' : 'span-2'}" data-unit-field>
        <label for="tp-unit-sel">${esc(tk.unitLabel)} <span class="req">*</span></label>
        <select id="tp-unit-sel" class="input" name="unitSel" required>
          <option value="" ${st.taker.unitSel ? '' : 'selected'} disabled>เลือก${esc(tk.unitLabel)}</option>
          ${tk.units.map((u) => `<option value="${esc(u)}" ${st.taker.unitSel === u ? 'selected' : ''}>${esc(u)}</option>`).join('')}
          ${tk.unitOther ? `<option value="${OTHER_UNIT}" ${other ? 'selected' : ''}>อื่นๆ (โปรดระบุ)</option>` : ''}
        </select>
      </div>
      <div class="field" data-unit-other ${other ? '' : 'hidden'}>
        <label for="tp-unit-other">ระบุ${esc(tk.unitLabel)} <span class="req">*</span></label>
        <input id="tp-unit-other" class="input" name="unitOther" maxlength="120" value="${esc(st.taker.unitOther)}">
      </div>
    </div>`;
}

function introView() {
  const d = st.test.definition;
  const tk = takerSettings(d);
  const emp = tk.askType && st.taker.type === 'employee';
  return shell(`
    <section class="tp-card">
      <span class="eyebrow"><span class="dot" style="background:#5B3DF5;width:8px;height:8px"></span>${esc(d.subtitle || 'แบบทดสอบ')}</span>
      <h1 class="tp-title">${esc(st.test.title)}</h1>
      <p class="tp-lead">${esc(d.intro || '')}</p>
      <ul class="tp-facts">
        <li><strong>${d.questions.length}</strong> ข้อ</li>
        <li>ใช้เวลาประมาณ <strong>${Math.max(3, Math.ceil(d.questions.length / 3))}</strong> นาที</li>
        <li>ให้คะแนน <strong>${d.scale.min}–${d.scale.max}</strong> ทุกข้อ</li>
      </ul>
      <div class="tp-scale">${d.scale.labels.map((l, i) => `<span><b>${d.scale.min + i}</b>${esc(l)}</span>`).join('')}</div>
    </section>
    <form class="tp-card" data-start novalidate>
      <h2 class="tp-h2">ข้อมูลผู้ทำแบบทดสอบ</h2>
      <div class="field">
        <label for="tp-name">ชื่อ-นามสกุล <span class="req">*</span></label>
        <input id="tp-name" class="input" name="name" maxlength="120" autocomplete="name" value="${esc(st.taker.name)}" required>
      </div>
      ${tk.askType ? `<div class="field">
        <span class="label" id="tp-type-l">สถานะ <span class="req">*</span></span>
        <div class="seg" role="group" aria-labelledby="tp-type-l">
          ${Object.entries(TAKER_TYPES).map(([k, l]) => `<button type="button" data-type="${k}" aria-pressed="${st.taker.type === k}">${k === 'candidate' ? 'ผู้สมัครงาน' : l}</button>`).join('')}
        </div>
      </div>` : ''}
      ${tk.units ? unitPicker(tk) : `<div class="form-grid">
        ${emp ? `<div class="field">
          <label for="tp-code">รหัสพนักงาน</label>
          <input id="tp-code" class="input" name="code" maxlength="40" value="${esc(st.taker.code)}">
        </div>` : ''}
        <div class="field ${emp ? '' : 'span-2'}">
          <label for="tp-unit">${emp ? 'ฝ่าย / หน่วยงาน' : 'ตำแหน่งที่สมัคร'}</label>
          <input id="tp-unit" class="input" name="unit" maxlength="120" value="${esc(st.taker.unit)}">
        </div>
      </div>`}
      <div class="tp-consent">
        <label class="tp-consent-main" for="tp-consent" aria-describedby="tp-consent-tip">
          <input type="checkbox" id="tp-consent" name="consent" ${st.consent ? 'checked' : ''}>
          <span>ข้าพเจ้ายินยอมให้ HRS เก็บและใช้ข้อมูลและผลการทำแบบทดสอบนี้ เพื่อวางแผนพัฒนาบุคลากรและประกอบการพิจารณาที่เกี่ยวข้อง ผลจะเปิดให้เฉพาะ HRS เท่านั้น</span>
        </label>
        <button type="button" class="tp-tip-btn" aria-label="รายละเอียดการใช้ข้อมูล" aria-describedby="tp-consent-tip">i</button>
        <span class="tp-tip" role="tooltip" id="tp-consent-tip">${esc(CONSENT_TIP)}</span>
      </div>
      ${st.error ? `<div class="error-box" role="alert">${esc(st.error)}</div>` : ''}
      <button type="submit" class="btn btn-dark tp-go">เริ่มทำแบบทดสอบ</button>
    </form>`);
}

function questionsView() {
  const d = st.test.definition;
  const dimName = (k) => (d.dimensions.find((x) => x.key === k) || {}).name || '';
  const done = d.questions.filter((q) => st.answers[q.id]).length;
  return shell(`
    <section class="tp-card tp-qhead">
      <h1 class="tp-title" style="font-size:clamp(22px,3vw,30px)">${esc(st.test.title)}</h1>
      <p class="muted">${esc(st.taker.name)} · ${esc(takerSettings(d).askType ? TAKER_TYPES[st.taker.type] : st.taker.unit)}</p>
      <div class="tp-scale small">${d.scale.labels.map((l, i) => `<span><b>${d.scale.min + i}</b>${esc(l)}</span>`).join('')}</div>
    </section>
    <form data-answers novalidate class="tp-questions">
      ${d.questions.map((q, n) => `
        <fieldset class="tp-q ${st.missing.has(q.id) ? 'missing' : ''}" id="q-${esc(q.id)}">
          <legend><span class="tp-qnum">${n + 1}</span><span class="tp-qtext">${esc(q.text)}</span></legend>
          ${q.dim ? `<span class="tp-qdim">${esc(dimName(q.dim))}</span>` : ''}
          <div class="tp-opts">
            ${d.scale.labels.map((l, i) => {
              const v = d.scale.min + i;
              return `<label class="tp-opt"><input type="radio" name="${esc(q.id)}" value="${v}" ${Number(st.answers[q.id]) === v ? 'checked' : ''}><span><b>${v}</b><small>${esc(l)}</small></span></label>`;
            }).join('')}
          </div>
        </fieldset>`).join('')}
      <div class="tp-bar">
        <div class="tp-progress" aria-live="polite"><div class="tp-progress-track"><div data-progress style="width:${(done / d.questions.length) * 100}%"></div></div><span data-progress-text>ตอบแล้ว ${done} / ${d.questions.length} ข้อ</span></div>
        ${st.error ? `<div class="error-box" role="alert" style="width:100%">${esc(st.error)}</div>` : ''}
        <button type="submit" class="btn btn-dark tp-go" ${st.busy ? 'disabled' : ''}>${st.busy ? 'กำลังส่ง…' : 'ส่งคำตอบและดูผล'}</button>
      </div>
    </form>`);
}

function resultView() {
  const r = st.result;
  const when = r.submittedAt ? new Date(r.submittedAt).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' }) : '';
  const link = `${location.origin}${location.pathname}?r=${encodeURIComponent(r.token)}`;
  return shell(`
    <section class="tp-card">
      ${resultHTML(r.definition, r, { heading: `
        <div class="assess-head">
          <span class="eyebrow"><span class="dot" style="background:#C8F169;width:8px;height:8px"></span>ส่งคำตอบเรียบร้อยแล้ว</span>
          <h1 class="tp-title">ผลการประเมินของ ${esc(r.takerName)}</h1>
          <p class="muted">${esc(r.title)}${when ? ` · ${esc(when)}` : ''}</p>
        </div>` })}
      <div class="tp-actions">
        <button type="button" class="btn" data-copy="${esc(link)}">คัดลอกลิงก์ผลประเมินนี้</button>
        <button type="button" class="btn btn-ghost" data-print>พิมพ์ / บันทึกเป็น PDF</button>
      </div>
      <p class="muted" style="font-size:13px">เก็บลิงก์ไว้หากต้องการกลับมาดูผลอีกครั้ง ลิงก์นี้เปิดดูได้เฉพาะผลของคุณ</p>
    </section>`);
}

function render() {
  root.innerHTML = st.view === 'loading' ? '<div class="loading"><div class="spinner" role="img" aria-label="กำลังโหลด"></div></div>'
    : st.view === 'error' ? messageView('เปิดแบบทดสอบไม่ได้', st.error)
    : st.view === 'closed' ? messageView(st.test.title, 'แบบทดสอบนี้ปิดรับคำตอบแล้ว หากมีข้อสงสัยกรุณาติดต่อ HRS')
    : st.view === 'intro' ? introView()
    : st.view === 'questions' ? questionsView()
    : resultView();
}

function updateProgress() {
  const d = st.test.definition;
  const done = d.questions.filter((q) => st.answers[q.id]).length;
  const bar = root.querySelector('[data-progress]');
  if (bar) bar.style.width = `${(done / d.questions.length) * 100}%`;
  const text = root.querySelector('[data-progress-text]');
  if (text) text.textContent = `ตอบแล้ว ${done} / ${d.questions.length} ข้อ`;
}

root.addEventListener('click', async (e) => {
  const t = (s) => e.target.closest(s);
  let el;
  if ((el = t('[data-type]'))) {
    const f = root.querySelector('[data-start]');
    if (f) readStart(f);
    st.taker.type = el.dataset.type;
    if (st.taker.type !== 'employee') st.taker.code = '';
    render();
    return;
  }
  if ((el = t('[data-copy]'))) {
    try { await navigator.clipboard.writeText(el.dataset.copy); toast('คัดลอกลิงก์แล้ว'); } catch (ex) { prompt('คัดลอกลิงก์นี้', el.dataset.copy); }
    return;
  }
  if (t('[data-print]')) window.print();
});

// Reads the "who are you" form into st.taker; unit is the department to send.
function readStart(f) {
  const v = (n) => (f.elements[n] ? f.elements[n].value.trim() : '');
  st.taker.name = v('name');
  st.taker.code = v('code');
  st.consent = f.elements.consent.checked;
  if (f.elements.unitSel) {
    st.taker.unitSel = f.elements.unitSel.value;
    st.taker.unitOther = v('unitOther');
    st.taker.unit = st.taker.unitSel === OTHER_UNIT ? st.taker.unitOther : st.taker.unitSel;
  } else {
    st.taker.unit = v('unit');
  }
}

root.addEventListener('change', (e) => {
  const el = e.target;
  if (el.name === 'unitSel') {
    const other = el.value === OTHER_UNIT;
    root.querySelector('[data-unit-other]').hidden = !other;
    root.querySelector('[data-unit-field]').classList.toggle('span-2', !other);
    if (other) root.querySelector('#tp-unit-other').focus();
    return;
  }
  if (el.type === 'radio' && el.closest('[data-answers]')) {
    st.answers[el.name] = Number(el.value);
    st.missing.delete(el.name);
    el.closest('.tp-q').classList.remove('missing');
    saveDraft();
    updateProgress();
  }
});

root.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  if (f.matches('[data-start]')) {
    readStart(f);
    const tk = takerSettings(st.test.definition);
    const [msg, focus] = !st.taker.name ? ['กรุณากรอกชื่อ-นามสกุล', '#tp-name']
      : tk.units && !st.taker.unitSel ? [`กรุณาเลือก${tk.unitLabel}`, '#tp-unit-sel']
      : tk.units && st.taker.unitSel === OTHER_UNIT && !st.taker.unitOther ? [`กรุณาระบุ${tk.unitLabel}`, '#tp-unit-other']
      : !st.consent ? ['กรุณายืนยันความยินยอมก่อนเริ่มทำแบบทดสอบ', '#tp-consent'] : ['', ''];
    st.error = msg;
    if (!st.error) { saveDraft(); st.view = 'questions'; window.scrollTo(0, 0); }
    render();
    if (focus) root.querySelector(focus).focus();
    return;
  }
  if (f.matches('[data-answers]')) {
    const d = st.test.definition;
    st.missing = new Set(d.questions.filter((q) => !st.answers[q.id]).map((q) => q.id));
    if (st.missing.size) {
      st.error = `ยังไม่ได้ตอบ ${st.missing.size} ข้อ (ข้อที่ ${d.questions.map((q, i) => (st.missing.has(q.id) ? i + 1 : null)).filter(Boolean).join(', ')})`;
      render();
      const first = root.querySelector('.tp-q.missing');
      if (first) first.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    st.busy = true; st.error = ''; render();
    try {
      const ask = takerSettings(d).askType;
      const taker = { name: st.taker.name, type: ask ? st.taker.type : null, code: ask ? st.taker.code : '', unit: st.taker.unit };
      const r = await store.assessmentSubmit(st.test.id, taker, st.answers);
      try { sessionStorage.removeItem(draftKey()); } catch (ex) { /* ignore */ }
      st.result = r; st.view = 'result'; st.busy = false;
      history.replaceState(null, '', `${location.pathname}?r=${encodeURIComponent(r.token)}`);
      render();
      window.scrollTo(0, 0);
    } catch (err) {
      st.busy = false; st.error = errorMessage(err); render();
    }
  }
});

async function start() {
  render();
  const token = params.get('r');
  const id = params.get('a');
  try {
    if (token) {
      const r = await store.assessmentResult(token);
      if (!r) { st.view = 'error'; st.error = 'ไม่พบผลการประเมินนี้ ลิงก์อาจไม่ถูกต้อง'; return render(); }
      st.result = r; st.view = 'result';
      return render();
    }
    if (!id) { st.view = 'error'; st.error = 'ลิงก์ไม่ครบ กรุณาเปิดจากลิงก์ที่ได้รับจาก HRS'; return render(); }
    const test = await store.assessmentPublic(id);
    if (!test) { st.view = 'error'; st.error = 'ไม่พบแบบทดสอบนี้ ลิงก์อาจไม่ถูกต้อง'; return render(); }
    st.test = test;
    document.title = `${test.title} · Candidate Pool`;
    if (!test.open) { st.view = 'closed'; return render(); }
    loadDraft();
    st.view = 'intro';
    render();
  } catch (err) {
    st.view = 'error';
    st.error = `${errorMessage(err)} กรุณาลองใหม่อีกครั้ง`;
    render();
  }
}
start();
