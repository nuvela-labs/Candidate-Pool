// Public test page (test.html). No sign-in: anyone with the link can take the test.
//   test.html?a=<test id>   take a test: who you are → the questions → your result
//   test.html?r=<token>     come back to your own result later (the link is shown after you finish)
// The answers are scored by the database (supabase/015_assessments.sql), never by this page.
import { esc, LOGO, toast, errorMessage } from './ui.js';
import { store } from './data/store.js';
import { TAKER_TYPES, resultHTML } from './assessment.js';

const root = document.getElementById('app');
const params = new URLSearchParams(location.search);
const st = {
  view: 'loading', error: '', busy: false,
  test: null, taker: { name: '', type: 'employee', code: '', unit: '' }, consent: false, answers: {},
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

function introView() {
  const d = st.test.definition;
  const emp = st.taker.type === 'employee';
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
      <div class="field">
        <span class="label" id="tp-type-l">สถานะ <span class="req">*</span></span>
        <div class="seg" role="group" aria-labelledby="tp-type-l">
          ${Object.entries(TAKER_TYPES).map(([k, l]) => `<button type="button" data-type="${k}" aria-pressed="${st.taker.type === k}">${k === 'candidate' ? 'ผู้สมัครงาน' : l}</button>`).join('')}
        </div>
      </div>
      <div class="form-grid">
        ${emp ? `<div class="field">
          <label for="tp-code">รหัสพนักงาน</label>
          <input id="tp-code" class="input" name="code" maxlength="40" value="${esc(st.taker.code)}">
        </div>` : ''}
        <div class="field ${emp ? '' : 'span-2'}">
          <label for="tp-unit">${emp ? 'ฝ่าย / หน่วยงาน' : 'ตำแหน่งที่สมัคร'}</label>
          <input id="tp-unit" class="input" name="unit" maxlength="120" value="${esc(st.taker.unit)}">
        </div>
      </div>
      <label class="tp-consent">
        <input type="checkbox" name="consent" ${st.consent ? 'checked' : ''}>
        <span>ข้าพเจ้ายินยอมให้ HRS เก็บและใช้ข้อมูลและผลการทำแบบทดสอบนี้ เพื่อวางแผนพัฒนาบุคลากรและประกอบการพิจารณาที่เกี่ยวข้อง ผลจะเปิดให้เฉพาะ HRS เท่านั้น</span>
      </label>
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
      <p class="muted">${esc(st.taker.name)} · ${esc(TAKER_TYPES[st.taker.type])}</p>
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
    if (f) { st.taker.name = f.elements.name.value; st.taker.unit = f.elements.unit.value; if (f.elements.code) st.taker.code = f.elements.code.value; st.consent = f.elements.consent.checked; }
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

root.addEventListener('change', (e) => {
  const el = e.target;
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
    st.taker.name = f.elements.name.value.trim();
    st.taker.unit = f.elements.unit.value.trim();
    st.taker.code = f.elements.code ? f.elements.code.value.trim() : '';
    st.consent = f.elements.consent.checked;
    st.error = !st.taker.name ? 'กรุณากรอกชื่อ-นามสกุล' : !st.consent ? 'กรุณายืนยันความยินยอมก่อนเริ่มทำแบบทดสอบ' : '';
    if (!st.error) { saveDraft(); st.view = 'questions'; window.scrollTo(0, 0); }
    render();
    if (st.error) root.querySelector(!st.taker.name ? '#tp-name' : '[name=consent]').focus();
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
      const taker = { name: st.taker.name, type: st.taker.type, code: st.taker.code, unit: st.taker.unit };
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
