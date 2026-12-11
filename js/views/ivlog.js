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

// New state: the current month. custom = true when วันที่เริ่ม / วันที่สิ้นสุด were typed in;
// then from / to (YYYY-MM-DD, both days included) set the period instead of ปี / เดือน / วันที่.
export function newIvState() {
  const now = new Date();
  const h = { y: now.getFullYear(), m: now.getMonth() + 1, d: 0, custom: false, from: '', to: '', action: '', unit: '', q: '', rows: [], loading: true, error: '', firstYear: now.getFullYear() };
  ivSyncDates(h);
  return h;
}
// ปี / เดือน / วันที่ → [start, end) in local time. m = 0: whole year; d = 0: whole month.
function pickedSpan(h) {
  const start = new Date(h.y, h.m ? h.m - 1 : 0, h.d || 1);
  const end = h.d ? new Date(h.y, h.m - 1, h.d + 1) : h.m ? new Date(h.y, h.m, 1) : new Date(h.y + 1, 0, 1);
  return [start, end];
}
// Fill วันที่เริ่ม / วันที่สิ้นสุด from ปี / เดือน / วันที่.
export function ivSyncDates(h) {
  const [start, end] = pickedSpan(h);
  h.from = ymd(start);
  h.to = ymd(new Date(end.getFullYear(), end.getMonth(), end.getDate() - 1));
}
// The typed range is usable: both days set and the end not before the start.
export const ivRangeOk = (h) => !h.custom || (!!h.from && !!h.to && h.from <= h.to);
// Period → [from, to) as ISO strings for the store.
export function ivRange(h) {
  if (!h.custom) { const [start, end] = pickedSpan(h); return { from: start.toISOString(), to: end.toISOString() }; }
  const end = parseYmd(h.to);
  return { from: parseYmd(h.from).toISOString(), to: new Date(end.getFullYear(), end.getMonth(), end.getDate() + 1).toISOString() };
}
const dayLabel = (s) => { const d = parseYmd(s); return `${d.getDate()} ${MONTHS_TH[d.getMonth()]} ${d.getFullYear()}`; };
export function ivPeriodLabel(h) {
  if (h.custom) return h.from === h.to ? dayLabel(h.from) : `${dayLabel(h.from)} – ${dayLabel(h.to)}`;
  if (!h.m) return `ปี ${h.y}`;
  if (!h.d) return `${MONTHS_TH[h.m - 1]} ${h.y}`;
  return `${h.d} ${MONTHS_TH[h.m - 1]} ${h.y}`;
}
// Keep the day valid when the month or year changes.
export function ivClampDay(h) {
  if (!h.m) h.d = 0;
  else if (h.d > daysIn(h.y, h.m)) h.d = daysIn(h.y, h.m);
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
  for (let y = thisYear; y >= Math.min(h.firstYear, h.y); y--) years.push(y);
  const units = [...new Set(h.rows.flatMap((e) => [e.unit, e.actorUnit]).filter((u) => u && u !== POOL))].sort();
  const monthOpts = (h.custom ? '<option value="" selected disabled>กำหนดเอง</option>' : '') +
    `<option value="0"${!h.custom && !h.m ? ' selected' : ''}>ทั้งปี</option>` +
    MONTHS_TH.map((n, i) => `<option value="${i + 1}"${!h.custom && h.m === i + 1 ? ' selected' : ''}>${n}</option>`).join('');
  const dayOff = h.custom || !h.m;
  const bar = `
    <div class="ivlog-bar" role="group" aria-label="เลือกช่วงเวลาและตัวกรอง">
      <div class="ivlog-row" role="group" aria-label="ช่วงเวลา">
        <div class="field"><label for="iv-y">ปี (ค.ศ.)</label><select id="iv-y" class="input" data-iv="y">${years.map((y) => `<option value="${y}"${y === h.y ? ' selected' : ''}>${y}</option>`).join('')}</select></div>
        <div class="field"><label for="iv-m">เดือน</label><select id="iv-m" class="input" data-iv="m">${monthOpts}</select></div>
        <div class="field"><label for="iv-d">วันที่</label><select id="iv-d" class="input" data-iv="d"${dayOff ? ' disabled' : ''}><option value="0"${h.d && !h.custom ? '' : ' selected'}>ทั้งเดือน</option>${h.m && !h.custom ? Array.from({ length: daysIn(h.y, h.m) }, (_, i) => `<option value="${i + 1}"${h.d === i + 1 ? ' selected' : ''}>${i + 1}</option>`).join('') : ''}</select></div>
        <div class="ivlog-range">
        <span class="ivlog-or" aria-hidden="true">หรือ</span>
        <div class="field"><label for="iv-from">วันที่เริ่ม</label><input id="iv-from" class="input" type="date" data-iv="from" value="${esc(h.from)}"${ivRangeOk(h) ? '' : ' aria-invalid="true"'} aria-describedby="iv-range-warn"></div>
        <div class="field"><label for="iv-to">วันที่สิ้นสุด</label><input id="iv-to" class="input" type="date" data-iv="to" value="${esc(h.to)}"${ivRangeOk(h) ? '' : ' aria-invalid="true"'} aria-describedby="iv-range-warn"></div>
        </div>
      </div>
      <span id="iv-range-warn" class="field-warn" role="alert"${ivRangeOk(h) ? ' hidden' : ''}>วันที่สิ้นสุดต้องไม่ก่อนวันที่เริ่ม กรุณาเลือกใหม่</span>
      <div class="ivlog-row" role="group" aria-label="ตัวกรอง">
        <div class="field"><label for="iv-a">กิจกรรม</label><select id="iv-a" class="input" data-iv="action"><option value="">ทุกกิจกรรม</option>${Object.entries(IV_ACTIONS).map(([k, a]) => `<option value="${k}"${h.action === k ? ' selected' : ''}>${a.label}</option>`).join('')}</select></div>
        <div class="field"><label for="iv-u">แผนก</label><select id="iv-u" class="input" data-iv="unit"><option value="">ทุกแผนก</option>${units.map((u) => `<option value="${esc(u)}"${h.unit === u ? ' selected' : ''}>${esc(unitFullLabel(u))}</option>`).join('')}</select></div>
        <div class="field ivlog-q"><label for="iv-q">ค้นหา</label><input id="iv-q" class="input" type="search" placeholder="ชื่อ หรือ Candidate ID" value="${esc(h.q)}" autocomplete="off"></div>
        <button type="button" class="btn btn-sm" data-iv-csv ${h.loading || !h.rows.length || !ivRangeOk(h) ? 'disabled' : ''}>ดาวน์โหลด CSV</button>
      </div>
    </div>`;
  if (!ivRangeOk(h)) return bar;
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
  const tag = h.custom ? `${h.from}_to_${h.to}` : h.d ? `${h.y}-${p2(h.m)}-${p2(h.d)}` : h.m ? `${h.y}-${p2(h.m)}` : `${h.y}`;
  const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `candidate-pool-interview-history-${tag}.csv` });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
