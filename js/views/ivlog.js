// Admin "ประวัติการนัดหมาย" (inside the ปฏิทินสัมภาษณ์ tab): every change to an interview, from
// supabase/018_interview_log.sql (or the demo store). Read-only. Pick a period by year (ค.ศ.),
// month and day; filter by activity and แผนก; search by name or Candidate ID; download CSV.
import { esc, ADMIN, POOL, MODE_LABEL, unitFullLabel } from '../ui.js';

export const IV_ACTIONS = {
  request: { label: 'ขอนัด', bg: '#FFF1E8', fg: '#5E2400' },
  request_edit: { label: 'แก้ไขคำขอนัด', bg: '#FFF1E8', fg: '#5E2400' },
  reschedule: { label: 'ขอเปลี่ยนนัด', bg: '#FFF1E8', fg: '#5E2400' },
  schedule: { label: 'จัดนัด', bg: '#EFEAFF', fg: '#3B23C9' },
  confirm: { label: 'ยืนยันนัด', bg: '#EFEAFF', fg: '#3B23C9' },
  edit: { label: 'แก้ไขนัด', bg: '#EFEAFF', fg: '#3B23C9' },
  cancel: { label: 'ยกเลิกนัด', bg: '#FDECEA', fg: '#8A1C12' }
};
const CAUSES = {
  admin_cancel: 'ผู้ดูแลระบบยกเลิก',
  return: 'แผนกส่งคืน Candidate Pool',
  decision: 'เปลี่ยนสถานะผู้สมัคร',
  move: 'ย้ายแผนก / ดึงกลับ Candidate Pool',
  candidate_deleted: 'ลบผู้สมัคร'
};
export const MONTHS_TH = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const MAX_ROWS = 500;   // rows drawn on screen; the CSV has them all

const p2 = (n) => String(n).padStart(2, '0');
const daysIn = (y, m) => new Date(y, m, 0).getDate();   // m: 1–12
const ymd = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const parseYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

// Period: ตั้งแต่ (from) – ถึง (to), YYYY-MM-DD, both days included. Opens on the current month.
export function newIvState() {
  const now = new Date();
  return {
    from: ymd(new Date(now.getFullYear(), now.getMonth(), 1)), to: ymd(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
    action: '', unit: '', q: '', rows: [], loading: true, error: '', firstYear: now.getFullYear()
  };
}
// ถึง must not be before ตั้งแต่.
export const ivRangeOk = (h) => h.from <= h.to;
// Period → [from, to) as ISO strings for the store.
export function ivRange(h) {
  const end = parseYmd(h.to);
  return { from: parseYmd(h.from).toISOString(), to: new Date(end.getFullYear(), end.getMonth(), end.getDate() + 1).toISOString() };
}
const dayLabel = (s) => { const d = parseYmd(s); return `${d.getDate()} ${MONTHS_TH[d.getMonth()]} ${d.getFullYear()}`; };
export const ivPeriodLabel = (h) => (h.from === h.to ? dayLabel(h.from) : `${dayLabel(h.from)} – ${dayLabel(h.to)}`);
// Change the ปี / เดือน / วันที่ of ตั้งแต่ or ถึง. The day is kept inside the month; for ถึง,
// a month's last day stays the last day (31 ธ.ค. → ก.พ. gives 28 ก.พ.).
export function ivSetPart(h, side, part, value) {
  const d = parseYmd(h[side]);
  let y = d.getFullYear(), m = d.getMonth() + 1, day = d.getDate();
  const wasLast = day === daysIn(y, m);
  if (part === 'y') y = value; else if (part === 'm') m = value; else day = value;
  if (part !== 'd' && side === 'to' && wasLast) day = daysIn(y, m);
  day = Math.min(day, daysIn(y, m));
  h[side] = `${y}-${p2(m)}-${p2(day)}`;
}

const who = (e) => (e.actorRole === 'admin' ? ADMIN : e.actorRole === 'pjt' ? (e.actorUnit || 'แผนก') : 'ระบบ');
const unitText = (u) => (!u ? '—' : u === POOL ? 'Candidate Pool' : u);
const timeOf = (iso) => { const d = new Date(iso); return `${p2(d.getHours())}:${p2(d.getMinutes())}`; };
const dateOf = (iso) => { const d = new Date(iso); return `${d.getDate()} ${MONTHS_TH[d.getMonth()]} ${d.getFullYear()}`; };
const dayKey = (iso) => { const d = new Date(iso); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
// CSV date-time in ค.ศ., e.g. 2026-12-11 17:04
const csvTime = (iso) => { const d = new Date(iso); return `${dayKey(iso)} ${p2(d.getHours())}:${p2(d.getMinutes())}`; };
function interviewText(e) {
  if (!e.interviewAt) return '';
  const d = new Date(e.interviewAt);
  const parts = [`${d.getDate()}/${p2(d.getMonth() + 1)}/${d.getFullYear()} ${d.getHours()}:${p2(d.getMinutes())} น.`];
  if (e.interviewMode) parts.push(MODE_LABEL[e.interviewMode] || e.interviewMode);
  if (e.interviewers) parts.push(`ผู้สัมภาษณ์ ${e.interviewers} คน`);
  return parts.join(' · ');
}
function detailText(e) {
  const out = [];
  if (e.action === 'cancel' && e.cause) out.push(CAUSES[e.cause] || e.cause);
  if (e.reason) out.push(`เหตุผล: ${e.reason}`);
  if (e.source === 'usage') out.push('จากบันทึกการใช้งานเดิม');
  return out.join(' · ');
}

export function filteredIvRows(h) {
  const q = h.q.trim().toLowerCase();
  return h.rows.filter((e) =>
    (!h.action || e.action === h.action) &&
    (!h.unit || e.unit === h.unit || e.actorUnit === h.unit) &&
    (!q || `${e.candidateId} ${e.candidateName}`.toLowerCase().includes(q)));
}

// exists(id): the candidate is still in the system (name opens the profile).
export function ivlogHTML(h, { exists = () => false } = {}) {
  const thisYear = new Date().getFullYear();
  const years = [];
  const oldest = Math.min(h.firstYear, Number(h.from.slice(0, 4)), Number(h.to.slice(0, 4)));
  for (let y = Math.max(thisYear, Number(h.to.slice(0, 4))); y >= oldest; y--) years.push(y);
  const units = [...new Set(h.rows.flatMap((e) => [e.unit, e.actorUnit]).filter((u) => u && u !== POOL))].sort();
  const bad = !ivRangeOk(h);
  // ตั้งแต่ / ถึง: ปี (ค.ศ.) · เดือน · วันที่, each a dropdown.
  const pick = (side, title) => {
    const d = parseYmd(h[side]), y = d.getFullYear(), m = d.getMonth() + 1, day = d.getDate();
    const inv = bad ? ' aria-invalid="true" aria-describedby="iv-range-warn"' : '';
    return `<fieldset class="ivlog-when"><legend>${title}</legend><div class="ivlog-when-row">
      <div class="field"><label for="iv-${side}-y">ปี (ค.ศ.)</label><select id="iv-${side}-y" class="input" data-iv-side="${side}" data-iv-part="y"${inv}>${years.map((v) => `<option value="${v}"${v === y ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
      <div class="field"><label for="iv-${side}-m">เดือน</label><select id="iv-${side}-m" class="input" data-iv-side="${side}" data-iv-part="m"${inv}>${MONTHS_TH.map((n, i) => `<option value="${i + 1}"${i + 1 === m ? ' selected' : ''}>${n}</option>`).join('')}</select></div>
      <div class="field"><label for="iv-${side}-d">วันที่</label><select id="iv-${side}-d" class="input" data-iv-side="${side}" data-iv-part="d"${inv}>${Array.from({ length: daysIn(y, m) }, (_, i) => `<option value="${i + 1}"${i + 1 === day ? ' selected' : ''}>${i + 1}</option>`).join('')}</select></div>
    </div></fieldset>`;
  };
  const bar = `
    <div class="ivlog-bar" role="group" aria-label="เลือกช่วงเวลาและตัวกรอง">
      <div class="ivlog-row ivlog-period" role="group" aria-label="ช่วงเวลา">
        ${pick('from', 'ตั้งแต่')}
        ${pick('to', 'ถึง')}
      </div>
      <span id="iv-range-warn" class="field-warn" role="alert"${bad ? '' : ' hidden'}>วันที่ "ถึง" ต้องไม่ก่อนวันที่ "ตั้งแต่" กรุณาเลือกใหม่</span>
      <div class="ivlog-row" role="group" aria-label="ตัวกรอง">
        <div class="field"><label for="iv-a">กิจกรรม</label><select id="iv-a" class="input" data-iv="action"><option value="">ทุกกิจกรรม</option>${Object.entries(IV_ACTIONS).map(([k, a]) => `<option value="${k}"${h.action === k ? ' selected' : ''}>${a.label}</option>`).join('')}</select></div>
        <div class="field"><label for="iv-u">แผนก</label><select id="iv-u" class="input" data-iv="unit"><option value="">ทุกแผนก</option>${units.map((u) => `<option value="${esc(u)}"${h.unit === u ? ' selected' : ''}>${esc(unitFullLabel(u))}</option>`).join('')}</select></div>
        <div class="field ivlog-q"><label for="iv-q">ค้นหา</label><input id="iv-q" class="input" type="search" placeholder="ชื่อ หรือ Candidate ID" value="${esc(h.q)}" autocomplete="off"></div>
        <button type="button" class="btn btn-sm" data-iv-csv ${h.loading || !h.rows.length || bad ? 'disabled' : ''}>ดาวน์โหลด CSV</button>
      </div>
    </div>`;
  if (bad) return bar;
  if (h.loading) return `${bar}<div class="loading" style="min-height:200px"><div class="spinner" role="img" aria-label="กำลังโหลด"></div></div>`;
  if (h.error) return `${bar}<div class="error-box" role="alert">${esc(h.error)}</div>`;

  const rows = filteredIvRows(h);
  const n = (acts) => rows.filter((e) => acts.includes(e.action)).length;
  const kpis = [
    { label: 'ขอนัด', v: n(['request']), sub: `แก้ไขคำขอ / ขอเปลี่ยนนัด ${n(['request_edit', 'reschedule'])} ครั้ง`, bg: '#FF7A3D', fg: '#111' },
    { label: 'ยืนยัน / จัดนัด', v: n(['confirm', 'schedule']), sub: `แก้ไขนัด ${n(['edit'])} ครั้ง`, bg: '#5B3DF5', fg: '#fff' },
    { label: 'ยกเลิกนัด', v: n(['cancel']), sub: `ผู้ดูแลระบบยกเลิก ${rows.filter((e) => e.cause === 'admin_cancel').length} ครั้ง`, bg: '#FFB3D1', fg: '#111' },
    { label: 'ผู้สมัคร', v: new Set(rows.map((e) => e.candidateId)).size, sub: `กิจกรรมทั้งหมด ${rows.length} รายการ`, bg: '#8EC5FF', fg: '#111' }
  ];

  const shown = rows.slice(0, MAX_ROWS);
  const groups = [];
  shown.forEach((e) => {
    const k = dayKey(e.at);
    if (!groups.length || groups[groups.length - 1].k !== k) groups.push({ k, at: e.at, list: [] });
    groups[groups.length - 1].list.push(e);
  });
  const nameCell = (e) => (exists(e.candidateId)
    ? `<button type="button" class="name-btn" data-profile="${esc(e.candidateId)}">${esc(e.candidateName || e.candidateId)}</button>`
    : `<span>${esc(e.candidateName || '—')}</span> <span class="ivlog-gone">ลบแล้ว</span>`);
  const table = groups.length ? `
    <div class="ivlog-wrap"><table class="ivlog-table">
      <thead><tr><th scope="col">เวลา</th><th scope="col">กิจกรรม</th><th scope="col">ผู้สมัคร</th><th scope="col">แผนก</th><th scope="col">นัดสัมภาษณ์</th><th scope="col">ทำโดย</th><th scope="col">รายละเอียด</th></tr></thead>
      ${groups.map((g) => `<tbody>
        <tr class="ivlog-day"><th scope="rowgroup" colspan="7">${esc(dateOf(g.at))} · ${g.list.length} รายการ</th></tr>
        ${g.list.map((e) => { const a = IV_ACTIONS[e.action] || { label: e.action, bg: '#ECEBE7', fg: '#3D3C38' }; return `<tr>
          <td class="ivlog-time" data-l="เวลา">${timeOf(e.at)} น.</td>
          <td data-l="กิจกรรม"><span class="pill" style="background:${a.bg};color:${a.fg}">${esc(a.label)}</span></td>
          <td data-l="ผู้สมัคร"><span class="ivlog-cand">${nameCell(e)}<span class="muted">${esc(e.candidateId)}${e.position ? ` · ${esc(e.position)}` : ''}</span></span></td>
          <td data-l="แผนก">${esc(unitText(e.unit))}</td>
          <td data-l="นัดสัมภาษณ์">${esc(interviewText(e)) || '<span class="muted">—</span>'}</td>
          <td data-l="ทำโดย">${esc(who(e))}</td>
          <td data-l="รายละเอียด" class="ivlog-detail">${esc(detailText(e)) || '<span class="muted">—</span>'}</td>
        </tr>`; }).join('')}
      </tbody>`).join('')}
    </table></div>
    ${rows.length > MAX_ROWS ? `<p class="muted" style="font-size:14px">แสดง ${MAX_ROWS} รายการล่าสุดจาก ${rows.length} รายการ ดาวน์โหลด CSV เพื่อดูทั้งหมด หรือเลือกช่วงเวลาให้สั้นลง</p>` : ''}`
    : `<div class="panel" style="align-items:center;text-align:center;padding:40px 20px"><strong>ไม่มีกิจกรรมการนัดหมายใน${esc(ivPeriodLabel(h))}</strong><span class="muted" style="font-size:14px">ลองเลือกช่วงเวลาอื่น หรือล้างตัวกรอง</span></div>`;

  return `${bar}
    <p class="muted" style="font-size:14px;margin-top:-6px">${esc(ivPeriodLabel(h))} · เรียงจากล่าสุด · บันทึกอัตโนมัติทุกครั้งที่นัดเปลี่ยน</p>
    <section class="kpis" aria-label="ตัวเลขสรุปการนัดหมาย">
      ${kpis.map((k) => `<div class="kpi" style="background:${k.bg};color:${k.fg}"><span class="kpi-label">${esc(k.label)}</span><span class="kpi-value">${k.v}</span><span class="kpi-sub">${esc(k.sub)}</span></div>`).join('')}
    </section>
    ${table}`;
}

export function downloadIvCsv(h) {
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = ['วันเวลา', 'กิจกรรม', 'Candidate ID', 'ชื่อ', 'ตำแหน่ง', 'แผนก', 'วันเวลานัด', 'รูปแบบ', 'จำนวนผู้สัมภาษณ์', 'ทำโดย', 'สาเหตุ', 'เหตุผล', 'ที่มา'];
  const lines = [head.map(q).join(',')];
  filteredIvRows(h).forEach((e) => lines.push([
    csvTime(e.at), (IV_ACTIONS[e.action] || {}).label || e.action,
    e.candidateId, e.candidateName, e.position, unitText(e.unit),
    e.interviewAt ? csvTime(e.interviewAt) : '',
    e.interviewMode ? (MODE_LABEL[e.interviewMode] || e.interviewMode) : '', e.interviewers ?? '',
    who(e), e.action === 'cancel' ? (CAUSES[e.cause] || e.cause || '') : '', e.reason || '',
    e.source === 'usage' ? 'บันทึกการใช้งานเดิม' : 'บันทึกอัตโนมัติ'
  ].map(q).join(',')));
  const tag = h.from === h.to ? h.from : `${h.from}_to_${h.to}`;
  const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `candidate-pool-interview-history-${tag}.csv` });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
