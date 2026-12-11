// Sign-in. Units: choose ฝ่าย, then แผนก, then type the password.
// Admin (the back office): a separate form with a typed username and password.
import { esc, ICONS, LOGO, HRS, ADMIN, DIVISIONS, errorMessage } from '../ui.js';
import * as anim from '../anim.js';
import { mountMascot } from '../mascot.js';

const HRS_ID = 'hrs'; // older saved choice meaning "the back office"; now opens the Admin form
const LAST_KEY = 'candidate-pool-last-login';

const TILES = `
  <div class="tile" style="background:#5B3DF5"><span style="width:58%;height:58%;border-radius:999px;background:#C8F169"></span></div>
  <div class="tile" style="background:#C8F169;align-items:flex-end"><span style="width:76%;height:38%;border-radius:999px 999px 0 0;background:#FF7A3D"></span></div>
  <div class="tile" style="background:#111"><span class="ring" style="width:52%;height:52%;border-radius:999px;border:10px solid #FFB3D1;border-right-color:transparent"></span></div>
  <div class="tile" style="background:#FF7A3D;align-items:flex-end;justify-content:flex-end"><span style="width:70%;height:70%;border-radius:100% 0 0 0;background:#FFB3D1"></span></div>
  <div class="tile" style="background:#fff;gap:8px"><span style="width:14px;height:14px;border-radius:999px;background:#111"></span><span style="width:14px;height:14px;border-radius:999px;background:#5B3DF5"></span><span style="width:14px;height:14px;border-radius:999px;background:#FF7A3D"></span></div>
  <div class="tile" style="background:#8EC5FF"><span style="width:64%;height:28%;border-radius:999px;background:#111"></span></div>
  <div class="tile" style="background:#FFD84D"><span style="width:56%;height:56%;border-radius:999px;background:#fff;display:flex;align-items:center;justify-content:center"><span style="width:40%;height:40%;border-radius:999px;background:#111"></span></span></div>
  <div class="tile" style="background:#FFB3D1;align-items:flex-start;justify-content:flex-start"><span style="width:70%;height:70%;border-radius:0 0 100% 0;background:#5B3DF5"></span></div>`;

// A ฝ่าย with no แผนก yet has no account to sign in with.
const loginDivisions = () => DIVISIONS.filter((d) => d.units.length);

// The last choice on this browser: { admin: true } or { division, unit }.
function lastChoice() {
  const list = loginDivisions();
  const first = list.length ? { admin: false, division: list[0].id, unit: list[0].units[0] } : { admin: true, division: null, unit: null };
  try {
    const v = JSON.parse(localStorage.getItem(LAST_KEY) || 'null');
    if (v && (v.admin || v.division === HRS_ID)) return { ...first, admin: true };
    if (v && list.some((d) => d.id === v.division)) return { ...v, admin: false };
  } catch (e) { /* ignore */ }
  return first;
}

export function mountLogin(root, { store, go }) {
  const st = { ...lastChoice(), username: '', error: '', busy: false, first: true };

  const division = () => DIVISIONS.find((d) => d.id === st.division);
  const isAdmin = () => st.admin;
  const accountLabel = () => (division() ? `${division().name} · ${st.unit}` : '');

  const unitFields = (d) => `
            <div class="field">
              <label for="sel-div">ฝ่าย</label>
              <select id="sel-div" class="input" data-division>
                ${loginDivisions().map((x) => `<option value="${esc(x.id)}" ${x.id === st.division ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}
              </select>
            </div>
            <div data-swap>
              <div class="field">
                <label for="sel-unit">แผนก</label>
                <select id="sel-unit" class="input" data-unit>
                  ${d.units.map((u) => `<option value="${esc(u)}" ${u === st.unit ? 'selected' : ''}>${esc(u)}</option>`).join('')}
                </select>
              </div>
            </div>
            <input type="hidden" name="username" autocomplete="username" value="${esc(st.unit.toLowerCase())}">
            <div class="field">
              <label for="login-pass">รหัสผ่านของ ${esc(accountLabel())}</label>
              <input id="login-pass" class="input" name="password" type="password" autocomplete="current-password" ${store.mode === 'demo' ? '' : 'required'}>
            </div>`;

  const adminFields = () => `
            <div class="info-box" style="font-size:14px">${ICONS.shield}<span>สำหรับผู้ดูแลระบบ (${esc(ADMIN)}): ส่งผู้สมัครเข้า Pool ของทุกแผนก ดึงกลับ ยืนยันนัดสัมภาษณ์ และจัดการบัญชีผู้ใช้</span></div>
            <div class="field">
              <label for="login-user">Username</label>
              <input id="login-user" class="input" name="username" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" value="${esc(st.username)}" required>
            </div>
            <div class="field">
              <label for="login-pass">Password</label>
              <input id="login-pass" class="input" name="password" type="password" autocomplete="current-password" ${store.mode === 'demo' ? '' : 'required'}>
            </div>`;

  function render() {
    if (!isAdmin() && !division()) st.admin = true; // no unit accounts yet: only Admin can sign in
    const d = division();
    if (d && !d.units.includes(st.unit)) st.unit = d.units[0];
    root.innerHTML = `
    <div class="login">
      <header class="login-head">
        <div class="logo">${LOGO}<span>Candidate Pool</span></div>
        <p class="muted" style="font-size:15px">มีปัญหาในการเข้าสู่ระบบ? ติดต่อ ${esc(HRS)}</p>
      </header>
      <main class="login-main">
        <section class="hero" aria-labelledby="hero-title">
          <span class="eyebrow" data-enter><span class="dot" style="background:#5B3DF5;width:8px;height:8px"></span>สื่อกลางการสรรหา ให้ตรงใจ</span>
          <h1 id="hero-title" data-enter>คัดคนที่ใช่<br>ให้ทีมของคุณ</h1>
          <p class="hero-lead" data-enter>เลือกผู้สมัครจาก Candidate Pool ที่คัดกรองแล้ว เข้า Pool ของแผนกคุณ เปรียบเทียบ ตัดสินใจ และนัดสัมภาษณ์ได้ในที่เดียว</p>
          <div class="shapes" aria-hidden="true">
            <div class="shape-grid">${TILES}</div>
            <div class="float-chip" data-float style="left:6%;top:-26px">
              <span class="avatar" style="width:40px;height:40px;font-size:16px;border-radius:999px;background:#5B3DF5;color:#fff">✓</span>
              <span style="display:flex;flex-direction:column"><strong>ผู้สมัครผ่านการ Pre interview โดย Recruiter</strong><span class="muted" style="font-size:13px">พร้อมให้แผนกเลือก</span></span>
            </div>
            <div class="float-chip dark" data-float style="right:4%;bottom:-22px"><span style="color:#C8F169;display:flex">${ICONS.calendar}</span><strong style="font-weight:600">นัดสัมภาษณ์ Online / Onsite</strong></div>
          </div>
        </section>

        <section class="login-card" aria-labelledby="login-title">
          <div class="mascot-slot" data-mascot></div>
          <div style="display:flex;flex-direction:column;gap:6px">
            <h2 id="login-title" style="font-size:30px;font-weight:700">${isAdmin() ? 'เข้าสู่ระบบผู้ดูแลระบบ' : 'เข้าสู่ระบบ'}</h2>
            <p class="muted" style="font-size:15px">${isAdmin() ? 'ใส่ Username และ Password ของผู้ดูแลระบบ' : 'เลือกฝ่ายและแผนกของคุณ แล้วใส่รหัสผ่าน'}</p>
          </div>
          <form data-form style="display:flex;flex-direction:column;gap:16px" novalidate>
            ${isAdmin() ? adminFields() : unitFields(d)}
            ${st.error ? `<div class="error-box" role="alert">${esc(st.error)}</div>` : ''}
            <button type="submit" class="btn btn-dark btn-block" style="min-height:56px;font-size:16px" ${st.busy ? 'disabled' : ''}>
              ${st.busy ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบ'} ${ICONS.arrow}
            </button>
          </form>
          ${isAdmin()
            ? (loginDivisions().length ? '<p class="login-switch"><button type="button" class="link-btn" data-login-mode="unit">← กลับไปเข้าสู่ระบบแผนก</button></p>' : '')
            : `<p class="login-switch"><button type="button" class="link-btn" data-login-mode="admin">สำหรับผู้ดูแลระบบ (${esc(ADMIN)})</button></p>`}
          ${store.mode === 'demo'
            ? `<p class="demo-banner"><strong>โหมดสาธิต:</strong> ข้อมูลเก็บในเบราว์เซอร์นี้เท่านั้น และไม่ตรวจรหัสผ่าน${isAdmin() ? ' (Username ของ Admin: admin-hr)' : ''} ห้ามใช้กับข้อมูลผู้สมัครจริง</p>`
            : `<p class="muted" style="font-size:13px;line-height:1.6;text-align:center">${isAdmin() ? 'เฉพาะบัญชีผู้ดูแลระบบเท่านั้น' : 'แต่ละแผนกเลือกผู้สมัครได้เฉพาะเข้า Pool ของแผนกตนเอง'}</p>`}
        </section>
      </main>
      <footer class="login-foot">
        <a class="btn btn-sm" href="guide.html" target="_blank" rel="noopener" title="คู่มือสำหรับแผนก (เปิดแท็บใหม่)">${ICONS.doc} คู่มือการใช้งาน</a>
      </footer>
    </div>`;

    if (st.first) {
      st.first = false;
      anim.enter(root.querySelectorAll('[data-enter]'), { step: 80 });
      anim.pop(root.querySelectorAll('.tile'), { step: 60, from: 'center', start: 200 });
      anim.enter(root.querySelector('.login-card'), { start: 200, y: 32 });
    }
    root.querySelectorAll('[data-float]').forEach((el, i) => anim.float(el, { delay: i * 900 }));
    anim.spin(root.querySelector('.ring'));
    mountMascot(root.querySelector("[data-mascot]"));
  }

  root.onchange = (e) => {
    if (e.target.matches('[data-division]')) {
      st.division = e.target.value; st.error = '';
      const d = division();
      if (d) st.unit = d.units[0];
      render();
      anim.switchIn(root.querySelector('[data-swap]'));
      root.querySelector('#sel-div').focus();
    } else if (e.target.matches('[data-unit]')) {
      st.unit = e.target.value; st.error = '';
      render();
      root.querySelector('#sel-unit').focus();
    }
  };

  root.onclick = (e) => {
    const b = e.target.closest('[data-login-mode]');
    if (!b) return;
    st.admin = b.dataset.loginMode === 'admin'; st.error = '';
    render();
    anim.switchIn(root.querySelector('[data-form]'));
    root.querySelector(st.admin ? '#login-user' : '#sel-div').focus();
  };

  root.onsubmit = async (e) => {
    e.preventDefault();
    const password = e.target.password.value;
    const role = isAdmin() ? 'admin' : 'pjt';
    if (role === 'admin') st.username = e.target.username.value.trim();
    anim.press(e.target.querySelector('[type=submit]'));
    st.busy = true; st.error = ''; render();
    try {
      await store.signIn({ role, unit: st.unit, username: st.username, password });
      try { localStorage.setItem(LAST_KEY, JSON.stringify(role === 'admin' ? { admin: true } : { division: st.division, unit: st.unit })); } catch (ex) { /* ignore */ }
      go(role === 'admin' ? '#/admin' : '#/pjt');
    } catch (err) {
      st.busy = false; st.error = errorMessage(err); render();
      root.querySelector(role === 'admin' && !st.username ? '#login-user' : '#login-pass').focus();
    }
  };
  render();
}
