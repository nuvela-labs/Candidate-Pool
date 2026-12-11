// HRS "แบบทดสอบ" tab: every test with its link, and a summary page per test
// (who took it, level distribution, dimension and question averages, each person's result).
import { esc, fmtDateTime, menuHTML, ICONS } from '../ui.js';
import { TAKER_TYPES, LEVEL_COLORS, LEVEL_TEXT, levelPill, dimRadar, fmtAvg, resultHTML, takerSettings } from '../assessment.js';
import { hasAvatar, robotAvatar } from '../avatars.js';

export const testLink = (id) => new URL(`test.html?a=${encodeURIComponent(id)}`, location.href.split('#')[0]).href;
const spinner = '<div class="loading" style="min-height:200px"><div class="spinner" role="img" aria-label="กำลังโหลด"></div></div>';
const mean = (xs) => (xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : null);

export function testsHTML(t) {
  if (t.loading) return spinner;
  if (t.error) return `<div class="error-box" role="alert">${esc(t.error)}</div>`;
  if (t.open) return detailHTML(t);
  if (!t.list.length) return '<section class="panel"><p class="muted">ยังไม่มีแบบทดสอบ</p></section>';
  return `<div class="panels">${t.list.map((a) => `
    <section class="panel test-card">
      <div class="test-card-head">
        <h2>${esc(a.title)}</h2>
        <span class="pill" style="${a.open ? 'background:#E8FBC4;color:#2E4A00' : 'background:#ECEBE7;color:#3D3C38'}">${a.open ? 'เปิดรับคำตอบ' : 'ปิดรับคำตอบ'}</span>
      </div>
      <p class="muted">${esc(a.definition.subtitle || '')} · ${a.definition.questions.length} ข้อ</p>
      <div class="test-card-stats">
        <div><strong>${a.count}</strong><span>คนทำแล้ว</span></div>
        <div><strong>${a.lastAt ? esc(fmtDateTime(a.lastAt)) : '–'}</strong><span>ส่งล่าสุด</span></div>
      </div>
      <div class="test-link"><code>${esc(testLink(a.id))}</code></div>
      <div class="test-card-actions">
        <button type="button" class="btn btn-dark btn-sm" data-test-open="${esc(a.id)}">ดูสรุปผล</button>
        ${menuHTML({ label: 'แชร์แบบทดสอบ', icon: ICONS.share, title: `แชร์ ${a.title}`, align: 'left', items: [
          { label: 'คัดลอกลิงก์', icon: ICONS.link, attrs: `data-test-copy="${esc(a.id)}"` },
          { label: 'QR Code', icon: ICONS.qr, attrs: `data-test-qr="${esc(a.id)}"` }
        ] })}
        <a class="btn btn-sm" href="${esc(testLink(a.id))}" target="_blank" rel="noopener">เปิดหน้าแบบทดสอบ</a>
        <button type="button" class="btn btn-sm" data-test-toggle="${esc(a.id)}">${a.open ? 'ปิดรับคำตอบ' : 'เปิดรับคำตอบ'}</button>
      </div>
    </section>`).join('')}</div>`;
}

export function filteredResponses(t, { unit = true, search = true } = {}) {
  const q = search ? t.q.trim().toLowerCase() : '';
  return t.rows.filter((r) => (t.who === 'all' || r.takerType === t.who)
    && (!unit || !t.unit || (r.takerUnit || '') === t.unit)
    && (!q || [r.takerName, r.takerCode, r.takerUnit].some((v) => String(v || '').toLowerCase().includes(q))));
}

// Ticked people that are on screen now (filters and search applied), so a bulk action never
// reaches someone HRS cannot see.
export function pickedResponses(t) {
  return filteredResponses(t).filter((r) => t.sel.has(String(r.id)));
}

export const COMPARE_MIN = 2;
export const COMPARE_MAX = 4;
const COMPARE_COLORS = ['#5B3DF5', '#FF7A3D', '#1E88E5', '#D6336C'];
const COMPARE_DASH = ['', '7 4', '2 4', '10 4 2 4'];

function pickBarHTML(n) {
  if (!n) return '';
  const canCompare = n >= COMPARE_MIN && n <= COMPARE_MAX;
  return `<div class="bulk-bar test-pick-bar" role="region" aria-label="จัดการคำตอบที่เลือก">
    <strong>เลือกแล้ว ${n} คน</strong>
    ${canCompare ? '' : `<span class="muted">${n < COMPARE_MIN ? `เลือกอีก ${COMPARE_MIN - n} คนเพื่อเปรียบเทียบ` : `เปรียบเทียบได้ครั้งละ ${COMPARE_MIN}–${COMPARE_MAX} คน`}</span>`}
    <div class="bulk-actions">
      <button type="button" class="btn btn-sm" data-test-compare ${canCompare ? '' : 'disabled'}>${ICONS.radar}<span>เปรียบเทียบ</span></button>
      <button type="button" class="btn btn-sm btn-danger" data-test-del-picked>${ICONS.trash}<span>ลบที่เลือก</span></button>
      <button type="button" class="btn btn-sm" data-test-pick-clear>ยกเลิกการเลือก</button>
    </div>
  </div>`;
}

// 2–4 people side by side: a card each (robot, name, total, level), one radar with everyone,
// and a table of dimension means with the best score in each row marked.
export function compareHTML(a, rows) {
  const def = a.definition;
  const tk = takerSettings(def);
  const avg = (r, key) => (r.dims.find((x) => x.key === key) || {}).avg;
  const cards = rows.map((r, i) => `<div class="cmp-card" style="--c:${COMPARE_COLORS[i]}">
      ${r.level && hasAvatar(a.id) ? robotAvatar(r.level.index, { size: 64, cls: 'cmp-robot' }) : ''}
      <div class="cmp-who">
        <strong><span class="cmp-dot" aria-hidden="true"></span>${esc(r.takerName)}</strong>
        <span class="muted">${esc((tk.askType ? [r.takerCode, r.takerUnit] : [r.takerUnit]).filter(Boolean).join(' · ') || '–')}</span>
        <span class="cmp-total"><b class="mono">${r.total}</b> / ${r.max} คะแนน</span>
        ${levelPill(r.level)}
      </div>
    </div>`).join('');
  const series = rows.map((r, i) => ({ values: def.dimensions.map((d) => avg(r, d.key)), color: COMPARE_COLORS[i], dash: COMPARE_DASH[i] }));
  const best = (vals) => { const v = vals.filter((x) => x != null); return v.length ? Math.max(...v) : null; };
  const line = (label, vals, fmt) => { const b = best(vals); return `<tr><th scope="row">${label}</th>${vals.map((v) => `<td class="mono${v != null && v === b && rows.length > 1 ? ' cmp-best' : ''}">${fmt(v)}</td>`).join('')}</tr>`; };
  return `
    <div class="cmp-cards" style="--cols:${rows.length === 4 ? 2 : rows.length}">${cards}</div>
    <div class="cmp-split">
      <section class="assess-box">
        <h3>ผลรายด้าน (คะแนนเฉลี่ย 1–5)</h3>
        ${dimRadar(def.dimensions, series, { label: `กราฟเปรียบเทียบผลรายด้านของ ${rows.map((r) => r.takerName).join(', ')}` })}
        <div class="cmp-legend">${rows.map((r, i) => `<span><svg width="26" height="10" aria-hidden="true"><line x1="1" y1="5" x2="25" y2="5" stroke="${COMPARE_COLORS[i]}" stroke-width="3" stroke-dasharray="${COMPARE_DASH[i]}"/></svg>${esc(r.takerName)}</span>`).join('')}</div>
      </section>
      <section class="assess-box">
        <h3>คะแนนแต่ละด้าน</h3>
        <div style="overflow-x:auto"><table class="cmp-table">
          <thead><tr><th scope="col">ด้าน</th>${rows.map((r, i) => `<th scope="col"><span class="cmp-dot" style="--c:${COMPARE_COLORS[i]}" aria-hidden="true"></span>${esc(r.takerName)}</th>`).join('')}</tr></thead>
          <tbody>
            ${def.dimensions.map((d) => line(esc(d.name), rows.map((r) => avg(r, d.key)), fmtAvg)).join('')}
            ${line('คะแนนรวม', rows.map((r) => r.total), (v) => (v == null ? '–' : String(v)))}
          </tbody>
        </table></div>
        <p class="muted" style="font-size:12px;margin-top:8px">ช่องที่ไฮไลต์คือคะแนนสูงสุดของด้านนั้น</p>
      </section>
    </div>`;
}

// Departments to filter by:the test's list first, then any typed in under "อื่นๆ".
function unitsOf(def, rows) {
  const listed = takerSettings(def).units || [];
  const extra = [...new Set(rows.map((r) => r.takerUnit).filter((u) => u && !listed.includes(u)))].sort((x, y) => x.localeCompare(y, 'th'));
  return [...listed, ...extra];
}

// Number of people and mean total per department, every department in the list (0 if none yet).
function byUnitHTML(def, rows) {
  const tk = takerSettings(def);
  const groups = unitsOf(def, rows).map((u) => {
    const mine = rows.filter((r) => (r.takerUnit || '') === u);
    return { u, n: mine.length, avg: mean(mine.map((r) => r.total)), other: !(tk.units || []).includes(u) };
  });
  const none = rows.filter((r) => !r.takerUnit).length;
  if (none) groups.push({ u: 'ไม่ระบุ', n: none, avg: mean(rows.filter((r) => !r.takerUnit).map((r) => r.total)), other: true });
  // Highest mean first; ties go to the one with more people; departments nobody took it in stay last,
  // in list order (sort is stable).
  groups.sort((x, y) => (x.avg == null) - (y.avg == null) || (y.avg ?? 0) - (x.avg ?? 0) || y.n - x.n);
  const max = rows.length ? rows[0].max : def.questions.length * def.scale.max;
  return `<section class="panel">
    <h2>แยกตาม${esc(tk.unitLabel)}</h2>
    <p class="muted" style="font-size:13px">แถบคือคะแนนเฉลี่ยของ${esc(tk.unitLabel)}นั้น (เต็ม ${max}) เรียงจากคะแนนมากไปน้อย · กดชื่อเพื่อดูเฉพาะ${esc(tk.unitLabel)}นั้น</p>
    <div class="unit-bars">${groups.map((g) => `<div class="hbar${g.n ? '' : ' usage-idle'}">
      <div style="display:flex;justify-content:space-between;gap:12px">
        <span>${g.n && g.u !== 'ไม่ระบุ' ? `<button type="button" class="link-btn" data-test-unit-pick="${esc(g.u)}">${esc(g.u)}</button>` : `<strong>${esc(g.u)}</strong>`}${g.other && g.u !== 'ไม่ระบุ' ? ' <span class="muted" style="font-size:12px">(อื่นๆ)</span>' : ''}</span>
        <span>${g.n} คน · <strong class="mono">${g.avg == null ? '–' : g.avg.toFixed(1)}</strong></span>
      </div>
      <div class="hbar-track" aria-hidden="true"><div style="width:${g.avg == null ? 0 : (g.avg / max * 100).toFixed(1)}%;background:#5B3DF5"></div></div>
    </div>`).join('')}</div>
  </section>`;
}

function detailHTML(t) {
  const a = t.list.find((x) => x.id === t.open);
  const def = a.definition;
  const tk = takerSettings(def);
  const allRows = filteredResponses(t, { unit: false, search: false });
  const units = unitsOf(def, t.rows);
  const back = `<div class="usage-bar">
      <button type="button" class="btn btn-sm" data-test-back>← แบบทดสอบทั้งหมด</button>
      ${tk.askType ? `<div class="seg" role="group" aria-label="ผู้ทำแบบทดสอบ">${[['all', 'ทั้งหมด'], ['employee', 'พนักงาน'], ['candidate', 'ผู้สมัคร']].map(([k, l]) => `<button type="button" data-test-who="${k}" aria-pressed="${t.who === k}">${l}</button>`).join('')}</div>` : ''}
      ${units.length ? `<label class="sr-only" for="test-unit">${esc(tk.unitLabel)}</label>
      <select id="test-unit" class="input usage-acct" data-test-unit>
        <option value="">ทุก${esc(tk.unitLabel)}</option>
        ${units.map((u) => `<option value="${esc(u)}" ${t.unit === u ? 'selected' : ''}>${esc(u)}</option>`).join('')}
      </select>` : ''}
      <button type="button" class="btn btn-sm" data-test-csv ${t.rows.length ? '' : 'disabled'}>ดาวน์โหลด CSV</button>
    </div>`;
  const head = `<section class="panel"><h2>${esc(a.title)}${t.unit ? ` · ${esc(t.unit)}` : ''}</h2><p class="muted">${esc(def.subtitle || '')} · ${def.questions.length} ข้อ · คะแนนเต็ม ${def.questions.length * def.scale.max}</p></section>`;
  if (t.rowsLoading) return back + head + spinner;
  const rows = filteredResponses(t, { search: false });
  if (!rows.length) return `${back}${head}<section class="panel"><p class="muted">ยังไม่มีผู้ทำแบบทดสอบ${t.who === 'all' && !t.unit ? '' : 'ในกลุ่มนี้'} ส่งลิงก์หรือ QR Code ให้ผู้ทำแบบทดสอบได้จากปุ่ม "แชร์แบบทดสอบ"</p></section>`;

  const totals = rows.map((r) => r.total);
  const avgTotal = mean(totals);
  const counts = def.levels.map((_, i) => rows.filter((r) => r.level && r.level.index === i).length);
  const topLevel = counts.indexOf(Math.max(...counts));
  const dimAvg = def.dimensions.map((d) => ({ ...d, avg: mean(rows.map((r) => (r.dims.find((x) => x.key === d.key) || {}).avg).filter((v) => v != null)) }));
  const qAvg = def.questions.map((q, i) => ({ n: i + 1, text: q.text, avg: mean(rows.map((r) => Number(r.answers[q.id])).filter(Boolean)) }));
  const emp = rows.filter((r) => r.takerType === 'employee').length;
  const maxCount = Math.max(1, ...counts);
  const ranked = dimAvg.filter((d) => d.avg != null).slice().sort((x, y) => y.avg - x.avg);
  const list = filteredResponses(t);
  const picked = pickedResponses(t);
  const allPicked = list.length > 0 && picked.length === list.length;
  const somePicked = picked.length > 0 && !allPicked;

  const kpis = [
    { label: 'ผู้ทำแบบทดสอบ', v: rows.length, sub: tk.askType ? `พนักงาน ${emp} · ผู้สมัคร ${rows.length - emp}` : `จาก ${new Set(rows.map((r) => r.takerUnit).filter(Boolean)).size} ${tk.unitLabel}`, bg: '#C8F169', fg: '#111' },
    { label: 'คะแนนเฉลี่ย', v: avgTotal.toFixed(1), sub: `ต่ำสุด ${Math.min(...totals)} · สูงสุด ${Math.max(...totals)} จาก ${rows[0].max}`, bg: '#5B3DF5', fg: '#fff' },
    { label: 'ระดับที่พบมากที่สุด', v: `${counts[topLevel]} คน`, sub: def.levels[topLevel].name, bg: '#FF7A3D', fg: '#111' },
    { label: 'ด้านที่ต้องพัฒนามากที่สุด', v: fmtAvg(ranked[ranked.length - 1].avg), sub: ranked[ranked.length - 1].name, bg: '#8EC5FF', fg: '#111' }
  ];

  return `${back}${head}
    <section class="kpis" aria-label="ตัวเลขสรุปแบบทดสอบ">
      ${kpis.map((k) => `<div class="kpi" style="background:${k.bg};color:${k.fg}"><span class="kpi-label">${esc(k.label)}</span><span class="kpi-value">${esc(k.v)}</span><span class="kpi-sub">${esc(k.sub)}</span></div>`).join('')}
    </section>
    <div class="panels">
      <section class="panel">
        <h2>จำนวนคนในแต่ละระดับ</h2>
        ${def.levels.map((l, i) => `<div class="hbar">
          <div style="display:flex;justify-content:space-between;gap:12px"><span style="font-weight:600">${hasAvatar(a.id) ? robotAvatar(i, { size: 40, cls: 'lv-robot' }) : ''}${esc(l.name)} <span class="muted" style="font-weight:400">(${l.min}–${l.max})</span></span><strong>${counts[i]} คน · ${Math.round(counts[i] / rows.length * 100)}%</strong></div>
          <div class="hbar-track" aria-hidden="true"><div style="width:${(counts[i] / maxCount * 100).toFixed(1)}%;background:${i === 0 ? '#B9B6AD' : LEVEL_COLORS[i]};${i === 4 ? '' : `box-shadow:inset 0 0 0 1px ${LEVEL_TEXT[i]}22`}"></div></div>
        </div>`).join('')}
      </section>
      <section class="panel">
        <h2>คะแนนเฉลี่ยรายด้าน (1–5)</h2>
        ${dimRadar(dimAvg, [{ values: dimAvg.map((d) => d.avg), color: '#5B3DF5' }], { label: 'คะแนนเฉลี่ยรายด้านของกลุ่ม' })}
        <div class="assess-notes">
          <div><span class="assess-note-tag good">จุดแข็งของกลุ่ม</span>${ranked.slice(0, 2).map((d) => `${esc(d.name)} (${fmtAvg(d.avg)})`).join(', ')}</div>
          <div><span class="assess-note-tag grow">ควรพัฒนา</span>${ranked.slice(-2).reverse().map((d) => `${esc(d.name)} (${fmtAvg(d.avg)})`).join(', ')}</div>
        </div>
      </section>
    </div>
    ${byUnitHTML(def, allRows)}
    <section class="panel">
      <h2>คะแนนเฉลี่ยรายข้อ</h2>
      ${qAvg.map((q) => `<div class="hbar">
        <div style="display:flex;justify-content:space-between;gap:12px"><span><span class="mono" style="font-weight:600">${q.n}.</span> ${esc(q.text)}</span><strong class="mono">${fmtAvg(q.avg)}</strong></div>
        <div class="hbar-track" aria-hidden="true"><div style="width:${((q.avg || 0) / def.scale.max * 100).toFixed(1)}%;background:${q.avg < 2.5 ? '#FF7A3D' : q.avg >= 4 ? '#7FB800' : '#5B3DF5'}"></div></div>
      </div>`).join('')}
    </section>
    <section class="panel">
      <div class="test-card-head">
        <h2>รายชื่อผู้ทำแบบทดสอบ (${list.length})</h2>
        <label class="sr-only" for="test-q">ค้นหา</label>
        <input id="test-q" class="input" style="max-width:280px" placeholder="ค้นหาชื่อ รหัส หรือหน่วยงาน" value="${esc(t.q)}" data-test-q>
      </div>
      ${pickBarHTML(picked.length)}
      <div style="overflow-x:auto"><table class="usage-table test-table">
        <thead><tr><th scope="col" class="pick-cell"><label class="sr-only" for="test-pick-all">เลือกทั้งหมดที่แสดง</label><input type="checkbox" class="pick" id="test-pick-all" data-test-pick-all ${allPicked ? 'checked' : ''} ${somePicked ? 'data-mixed' : ''} ${list.length ? '' : 'disabled'} title="เลือกทั้งหมดที่แสดง ${list.length} คน"></th><th scope="col">ชื่อ</th>${tk.askType ? `<th scope="col">สถานะ</th><th scope="col">รหัส / หน่วยงาน</th>` : `<th scope="col">${esc(tk.unitLabel)}</th>`}<th scope="col">คะแนน</th><th scope="col">ระดับ</th><th scope="col">ส่งเมื่อ</th><th scope="col" aria-label="จัดการ"></th></tr></thead>
        <tbody>${list.map((r) => `<tr${t.sel.has(String(r.id)) ? ' class="is-picked"' : ''}>
          <td class="pick-cell"><label class="sr-only" for="test-pick-${r.id}">เลือก ${esc(r.takerName)}</label><input type="checkbox" class="pick" id="test-pick-${r.id}" data-test-pick="${r.id}" ${t.sel.has(String(r.id)) ? 'checked' : ''}></td>
          <th scope="row"><button type="button" class="link-btn" data-test-resp="${r.id}">${esc(r.takerName)}</button></th>
          ${tk.askType ? `<td>${esc(TAKER_TYPES[r.takerType] || r.takerType || "–")}</td>` : ""}
          <td>${esc((tk.askType ? [r.takerCode, r.takerUnit] : [r.takerUnit]).filter(Boolean).join(" · ") || "–")}</td>
          <td class="mono">${r.total} / ${r.max}</td>
          <td>${levelPill(r.level)}</td>
          <td>${esc(fmtDateTime(r.submittedAt))}</td>
          <td><button type="button" class="btn btn-sm" data-test-resp="${r.id}">ดูผล</button> <button type="button" class="btn btn-sm" data-test-del="${r.id}" aria-label="ลบคำตอบของ ${esc(r.takerName)}">ลบ</button></td>
        </tr>`).join('') || `<tr><td colspan="${tk.askType ? 8 : 7}" class="muted" style="text-align:left">ไม่พบรายชื่อที่ค้นหา</td></tr>`}</tbody>
      </table></div>
    </section>`;
}

// One person's result, as shown to them, with the level text taken from the test.
export function responseResultHTML(def, r) {
  const level = r.level ? { ...r.level, meaning: (def.levels[r.level.index] || {}).meaning || '' } : null;
  const who = [TAKER_TYPES[r.takerType], r.takerCode, r.takerUnit, `ส่งเมื่อ ${fmtDateTime(r.submittedAt)}`].filter(Boolean).map(esc).join(' · ');
  return resultHTML(def, { ...r, level }, { heading: `<div class="assess-head"><p class="muted">${who}</p></div>` });
}

export function downloadTestCsv(a, rows) {
  const def = a.definition;
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const ask = takerSettings(def).askType;
  const head = ['ส่งเมื่อ', 'ชื่อ-นามสกุล', ...(ask ? ['สถานะ', 'รหัสพนักงาน', 'หน่วยงาน / ตำแหน่ง'] : [takerSettings(def).unitLabel]), 'คะแนนรวม', 'คะแนนเต็ม', 'ระดับ',
    ...def.dimensions.map((d) => `ด้าน: ${d.name}`), ...def.questions.map((x, i) => `ข้อ ${i + 1}`)];
  const lines = [head.map(q).join(',')];
  rows.forEach((r) => lines.push([
    new Date(r.submittedAt).toLocaleString('th-TH'), r.takerName, ...(ask ? [TAKER_TYPES[r.takerType] || r.takerType, r.takerCode, r.takerUnit] : [r.takerUnit]),
    r.total, r.max, r.level ? r.level.name : '',
    ...def.dimensions.map((d) => (r.dims.find((x) => x.key === d.key) || {}).avg ?? ''),
    ...def.questions.map((x) => r.answers[x.id] ?? '')
  ].map(q).join(',')));
  const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `${a.id}-results.csv` });
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
