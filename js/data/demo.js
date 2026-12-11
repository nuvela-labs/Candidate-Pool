// Demo store: everything lives in this browser's localStorage. Passwords are not
// checked. Use only to try the workflow — never with real candidate data.
import { SEED_CANDIDATES, SEED_USERS } from './seed.js';
import { POOL, UNITS, HRS, MODE_LABEL, candScore } from '../ui.js';
import * as rules from './rules.js';
import { CONFIG } from '../config.js';
import { AI_COMPETENCY, scoreLikert, takerSettings } from '../assessment.js';

const KEY = 'candidate-pool-demo-v3';
const SESSION_KEY = 'candidate-pool-demo-session';


// Sample usage log for the last 30 days, so the "การใช้งาน" tab has something to show in the demo.
// Interview history for the demo: about 14 months of made-up activity so the year / month / day
// pickers have something to show. Names come from the seed candidates.
function sampleIvLog() {
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const units = ['PJT-PD-1', 'PJT-PD-2', 'PJT-PD-3'];
  const reasons = ['ผู้สมัครแจ้งไม่สะดวกในวันดังกล่าว', 'ผู้สัมภาษณ์ติดภารกิจ', 'ผู้สมัครได้งานที่อื่นแล้ว'];
  const out = [];
  const day = 86400000, now = Date.now();
  for (let d = 420; d >= 1; d--) {
    const t0 = new Date(now - d * day); t0.setHours(0, 0, 0, 0);
    if ([0, 6].includes(t0.getDay()) || rnd() > 0.55) continue;
    const c = pick(SEED_CANDIDATES), unit = pick(units);
    const ivAt = new Date(t0.getTime() + (3 + Math.floor(rnd() * 6)) * day + (9 + Math.floor(rnd() * 8)) * 3600000).toISOString();
    const mode = rnd() < 0.6 ? 'online' : 'onsite', people = 1 + Math.floor(rnd() * 3);
    const row = (h, action, extra = {}) => out.push({
      at: new Date(t0.getTime() + h * 3600000).toISOString(), actorRole: action.startsWith('request') || action === 'reschedule' || extra.cause === 'return' ? 'pjt' : 'admin',
      actorUnit: action.startsWith('request') || action === 'reschedule' || extra.cause === 'return' ? unit : null,
      action, candidateId: c.id, candidateName: c.name, position: c.position, unit,
      interviewAt: ivAt, interviewMode: mode, interviewers: people, cause: null, reason: null, source: 'live', ...extra });
    row(9 + rnd() * 2, 'request');
    const r = rnd();
    if (r < 0.15) row(13, 'request_edit');
    if (r < 0.8) row(15 + rnd() * 2, 'confirm');
    if (r > 0.8 && r < 0.9) row(16, 'cancel', { cause: 'admin_cancel', reason: pick(reasons) });
    if (r > 0.9) row(16, 'cancel', { cause: 'return', actorRole: 'pjt', actorUnit: unit });
  }
  out.sort((a, b) => (a.at < b.at ? 1 : -1));
  return out.map((e, i) => ({ id: out.length - i, ...e }));
}

function sampleEvents() {
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const ids = SEED_CANDIDATES.map((c) => c.id);
  const who = [
    { userId: 'admin-hr', role: 'admin', unit: null, w: 1.4, acts: { login: 1, profile_view: 3, decision: 1, interview_set: 0.6, move: 0.5, candidate_add: 0.6, candidate_edit: 0.8, compare: 0.3, excel_export: 0.15, resume_import: 0.4 } },
    { userId: 'pjt-pd-1', role: 'pjt', unit: 'PJT-PD-1', w: 1.2, acts: { login: 1, profile_view: 2.5, pick: 0.6, return: 0.2, interview_request: 0.4, compare: 0.8 } },
    { userId: 'pjt-pd-2', role: 'pjt', unit: 'PJT-PD-2', w: 0.8, acts: { login: 0.8, profile_view: 1.6, pick: 0.4, return: 0.1, interview_request: 0.2, compare: 0.3 } },
    { userId: 'pjt-pd-3', role: 'pjt', unit: 'PJT-PD-3', w: 0.35, acts: { login: 0.5, profile_view: 0.8, pick: 0.15, interview_request: 0.05 } },
    { userId: 'pjt-pd-4', role: 'pjt', unit: 'PJT-PD-4', w: 0, acts: {} }
  ];
  const out = [];
  const day = 86400000, now = Date.now();
  for (let d = 30; d >= 1; d--) {
    const weekend = [0, 6].includes(new Date(now - d * day).getDay());
    for (const u of who) {
      if (weekend || rnd() > u.w) continue;
      for (const [action, rate] of Object.entries(u.acts)) {
        const n = Math.floor(rate * (0.5 + rnd() * 1.5) + rnd());
        for (let i = 0; i < n; i++) {
          const midnight = new Date(now - d * day); midnight.setHours(0, 0, 0, 0);
          const at = new Date(midnight.getTime() + (8.5 + rnd() * 9) * 3600000).toISOString();
          const withCand = !['login', 'compare', 'excel_export', 'resume_import'].includes(action);
          out.push({ at, userId: u.userId, role: u.role, unit: u.unit, action,
            candidateId: withCand ? ids[Math.floor(rnd() * ids.length)] : null,
            meta: action === 'compare' ? { count: 2 + Math.floor(rnd() * 3) } : {} });
        }
      }
    }
  }
  return out.sort((a, b) => (a.at < b.at ? 1 : -1)).map((e, i) => ({ id: i + 1, ...e }));
}
// Sample answer sheets for the AI Competency test, so the "แบบทดสอบ" tab has something to show.
function sampleResponses() {
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const def = AI_COMPETENCY.definition;
  const units = ["PJT", "ACF", "HRS", "ICT", "PJT", "EST", "BIM", "WHS", "INT", "PRO", "PJT", "ASM", "ICT", "DBD"];
  const first = ["สมชาย", "สุนิสา", "ธนพล", "วรรณา", "กิตติ", "พิมพ์ชนก", "ณัฐวุฒิ", "อรุณี", "ปกรณ์", "ศิริพร", "จิรายุ", "มณีรัตน์", "ชยพล", "กมลวรรณ"];
  const last = ["ใจดี", "ทองคำ", "ศรีสุข", "มั่นคง", "แก้วมณี", "บุญมา", "รุ่งเรือง"];
  const out = [];
  for (let i = 0; i < 26; i++) {
    const unit = i % 9 === 8 ? "ที่ปรึกษาโครงการ" : units[i % units.length];
    const base = 1.6 + rnd() * 3.2 + (unit === "ICT" || unit === "BIM" ? 0.6 : 0);
    const answers = {};
    def.questions.forEach((q) => {
      const tilt = q.dim === "ethics" ? -0.7 : q.dim === "mindset" ? 0.5 : 0;
      answers[q.id] = Math.max(1, Math.min(5, Math.round(base + tilt + (rnd() - 0.5) * 1.6)));
    });
    const r = scoreLikert(def, answers);
    out.push({
      id: i + 1, assessmentId: AI_COMPETENCY.id, token: `demo-${i + 1}`,
      takerName: `${first[i % first.length]} ${last[(i * 3) % last.length]}`,
      takerType: null, takerCode: "",
      takerUnit: unit,
      submittedAt: new Date(Date.now() - (26 - i) * 0.7 * 86400000 - rnd() * 3600000).toISOString(),
      ...r
    });
  }
  return out.reverse();
}

// Spread "entered the system" over the past weeks so a few sample rows show "New".
const fresh = () => ({
  candidates: structuredClone(SEED_CANDIDATES).map((c, i) => ({
    ...rules.CLEARED_INTERVIEW, holdUntil: null, ...c,
    createdAt: new Date(Date.now() - i * 1.5 * 86400000).toISOString()
  })),
  users: structuredClone(SEED_USERS),
  divisions: structuredClone(CONFIG.divisions),
  notifications: [],
  events: sampleEvents(),
  ivlog: sampleIvLog(),
  assessments: [{ ...structuredClone(AI_COMPETENCY), open: true, createdAt: new Date().toISOString() }],
  responses: sampleResponses(),
  nextNotif: 1
});
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw);
      if (!d.divisions) d.divisions = structuredClone(CONFIG.divisions);
      if (!d.events) d.events = sampleEvents();
      if (!d.ivlog) d.ivlog = sampleIvLog();
      // Admin notifications saved before the inbox was renamed.
      (d.notifications || []).forEach((n) => { if (n.recipient === 'HRS' && /^interview_(requested|cancelled)$/.test(n.kind)) n.recipient = '#admin'; });
      if (!d.assessments) { d.assessments = [{ ...structuredClone(AI_COMPETENCY), open: true, createdAt: new Date().toISOString() }]; d.responses = sampleResponses(); }
      // Keep the demo test in step with js/assessment.js (wording, department list).
      d.assessments = d.assessments.map((a) => (a.id === AI_COMPETENCY.id ? { ...a, title: AI_COMPETENCY.title, definition: structuredClone(AI_COMPETENCY.definition) } : a));
      return d;
    }
  } catch (e) { /* storage blocked: fall through to fresh data */ }
  return fresh();
}
let db = load();
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* in-memory only */ }
}
const stamp = (c) => ({ ...c, updatedAt: new Date().toISOString() });

function readSession() {
  try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null'); } catch (e) { return null; }
}
let session = readSession();

function requireSession(role) {
  if (!session) throw new Error('กรุณาเข้าสู่ระบบใหม่');
  const u = db.users.find((x) => x.id === session.userId);
  if (!u || !u.active) throw new Error('บัญชีนี้ถูกปิดใช้งาน');
  if (role && session.role !== role) throw new Error('ไม่มีสิทธิ์ทำรายการนี้');
  return session;
}
function find(id) {
  const c = db.candidates.find((x) => x.id === id);
  if (!c) throw new Error('ไม่พบผู้สมัคร ' + id);
  return c;
}
// ---- interview history (same rules as interview_log_write in supabase/018_interview_log.sql) ----
let ivReason = null;   // set by cancelInterview for the one update it makes
function ivEntry(action, src, unit, extra = {}) {
  const id = (db.ivlog[0] ? db.ivlog[0].id : 0) + 1;
  db.ivlog.unshift({ id, at: new Date().toISOString(), actorRole: session ? session.role : null,
    actorUnit: session && session.role === 'pjt' ? session.unit : null,
    action, candidateId: src.id, candidateName: src.name, position: src.position || '', unit,
    interviewAt: src.interviewAt || null, interviewMode: src.interviewMode || null,
    interviewers: (src.interviewers || []).length, cause: null, reason: null, source: 'live', ...extra });
}
const IV_FIELDS = ['interviewAt', 'interviewMode', 'interviewLocation', 'meetingLink'];
function logInterview(prev, next) {
  if (!db.ivlog) db.ivlog = [];
  const o = prev.interviewStatus || null;
  if (!next) { if (o) ivEntry('cancel', prev, prev.location, { cause: 'candidate_deleted' }); return; }
  const n = next.interviewStatus || null;
  if (!o && !n) return;
  let act;
  if (!o && n === 'requested') act = 'request';
  else if (!o && n === 'confirmed') act = 'schedule';
  else if (o === 'requested' && n === 'confirmed') act = 'confirm';
  else if (o === 'confirmed' && n === 'requested') act = 'reschedule';
  else if (o && !n) act = 'cancel';
  else if (IV_FIELDS.some((k) => (prev[k] || '') !== (next[k] || '')) || JSON.stringify(prev.interviewers || []) !== JSON.stringify(next.interviewers || [])) act = n === 'requested' ? 'request_edit' : 'edit';
  else return;
  if (act !== 'cancel') return ivEntry(act, next, prev.location);
  const cause = ivReason ? 'admin_cancel'
    : next.location !== prev.location ? (session && session.role === 'pjt' && next.location === POOL ? 'return' : 'move') : 'decision';
  ivEntry('cancel', prev, prev.location, { cause, reason: ivReason });
}
function put(next) {
  const prev = db.candidates.find((x) => x.id === next.id);
  if (prev) logInterview(prev, next);
  db.candidates = db.candidates.map((x) => (x.id === next.id ? stamp(next) : x));
  save();
  return next;
}
// recipient: ADMIN_INBOX or a unit code. '#admin' can never be a แผนก code, so a แผนก named HRS has its own inbox.
const ADMIN_INBOX = '#admin';
function notify(recipient, kind, c, title, body, link = '') {
  db.notifications.unshift({
    id: db.nextNotif++, recipient, kind, candidateId: c.id, title, body, link,
    createdAt: new Date().toISOString(), readAt: null
  });
  db.notifications = db.notifications.slice(0, 200);
}
const where = (c) => (c.interviewMode === 'onsite' ? `Onsite · ${c.interviewLocation}` : 'Online');

export const demoStore = {
  mode: 'demo',

  async listOrg() { return structuredClone(db.divisions); },
  async addDivision(name) {
    requireSession('admin');
    const clean = (name || '').trim();
    if (!clean) throw new Error('กรุณาระบุชื่อฝ่าย');
    if (db.divisions.some((d) => d.name === clean)) throw new Error(`มีฝ่ายชื่อ "${clean}" อยู่แล้ว`);
    db.divisions.push({ id: 'd' + Date.now(), name: clean, units: [] });
    save();
  },
  async renameDivision(id, name) {
    requireSession('admin');
    const clean = (name || '').trim();
    if (!clean) throw new Error('กรุณาระบุชื่อฝ่าย');
    if (db.divisions.some((d) => d.name === clean && d.id !== id)) throw new Error(`มีฝ่ายชื่อ "${clean}" อยู่แล้ว`);
    const d = db.divisions.find((x) => x.id === id);
    if (!d) throw new Error('ไม่พบฝ่ายนี้');
    d.name = clean;
    save();
  },
  async deleteDivision(id) {
    requireSession('admin');
    const d = db.divisions.find((x) => x.id === id);
    if (!d) throw new Error('ไม่พบฝ่ายนี้');
    if (d.units.length) throw new Error('ลบไม่ได้ เพราะฝ่ายนี้ยังมีแผนกอยู่');
    db.divisions = db.divisions.filter((x) => x.id !== id);
    save();
  },
  async updateUnit({ code, newCode, divisionId }) {
    requireSession('admin');
    const v = rules.validateUnitCode(newCode || code);
    const target = db.divisions.find((x) => x.id === divisionId);
    if (!target) throw new Error('ไม่พบฝ่ายนี้');
    if (v !== code && db.divisions.some((d) => d.units.includes(v))) throw new Error(`มีแผนก ${v} อยู่แล้ว`);
    db.divisions.forEach((d) => { d.units = d.units.filter((u) => u !== code); });
    target.units.push(v);
    if (v !== code) {
      const swap = (x) => (x === code ? v : x);
      db.candidates = db.candidates.map((c) => ({ ...c, location: swap(c.location), assignedBy: swap(c.assignedBy), requestedBy: swap(c.requestedBy) }));
      db.notifications = db.notifications.map((n) => ({ ...n, recipient: swap(n.recipient) }));
      db.users = db.users.map((u) => (u.unit === code ? { ...u, id: v.toLowerCase(), username: v.toLowerCase(), unit: v } : u));
    }
    save();
    return v;
  },
  async deleteUnit(code) {
    requireSession('admin');
    let n = 0;
    db.candidates = db.candidates.map((c) => {
      if (c.location !== code) return c.assignedBy === code ? { ...c, assignedBy: null } : c;
      n += 1;
      const next = stamp(rules.release(c));
      logInterview(c, next);
      return next;
    });
    db.divisions.forEach((d) => { d.units = d.units.filter((u) => u !== code); });
    db.users = db.users.filter((u) => u.unit !== code);
    db.notifications = db.notifications.filter((x) => x.recipient !== code);
    save();
    return n;
  },
  async addUnit({ code, divisionId, password }) {
    requireSession('admin');
    const v = rules.validateUnitCode(code);
    if (!password || password.length < CONFIG.minPasswordLength) throw new Error(`รหัสผ่านต้องมีอย่างน้อย ${CONFIG.minPasswordLength} ตัว`);
    if (db.divisions.some((d) => d.units.includes(v))) throw new Error(`มีแผนก ${v} อยู่แล้ว`);
    const d = db.divisions.find((x) => x.id === divisionId);
    if (!d) throw new Error('ไม่พบฝ่ายนี้');
    d.units.push(v);
    db.users.push({ id: v.toLowerCase(), username: v.toLowerCase(), role: 'pjt', unit: v, ownerName: '', active: true });
    save();
    return v;
  },

  async getSession() { return session; },

  async signIn({ role, unit, username }) {
    if (role === 'admin' && !String(username || '').trim()) throw new Error('กรุณาใส่ Username');
    const expected = role === 'admin' ? String(username).trim().toLowerCase() : String(unit).toLowerCase();
    const u = db.users.find((x) => x.id === expected);
    if (!u) throw new Error(role === 'admin' ? 'Username หรือรหัสผ่านไม่ถูกต้อง' : 'ไม่พบบัญชีนี้');
    if (role === 'admin' && u.role !== 'admin') throw new Error('บัญชีนี้ไม่ใช่บัญชีผู้ดูแลระบบ กรุณาเข้าสู่ระบบด้วยการเลือกฝ่ายและแผนก');
    if (!u.active) throw new Error(`บัญชีนี้ถูกปิดใช้งาน กรุณาติดต่อ ${HRS}`);
    session = { userId: u.id, username: u.username, role: u.role, unit: u.unit };
    try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch (e) { /* ignore */ }
    return session;
  },

  async signOut() {
    session = null;
    try { sessionStorage.removeItem(SESSION_KEY); } catch (e) { /* ignore */ }
  },

  // Visibility mirrors the server policy: HRS sees all, a unit sees the central pool and its own pool.
  async listCandidates() {
    const s = requireSession();
    // Same rule the server runs in release_expired_holds().
    const now = Date.now();
    db.candidates.filter((c) => rules.isExpired(c, now)).forEach((c) => {
      notify(c.location, 'hold_expired', c, `หมดเวลาพิจารณา ${c.id} ${c.name}`,
        `ครบ ${CONFIG.holdHours} ชม. โดยยังไม่ได้ตัดสินใจ ผู้สมัครถูกคืนเข้า Candidate Pool แล้ว`);
      put(rules.release(c));
    });
    const all = db.candidates.slice().sort((a, b) => (candScore(b) ?? -1) - (candScore(a) ?? -1));
    if (s.role === 'admin') return all.map((c) => ({ showSalary: false, ...c }));
    // Units never see email/phone, and see a salary only where HRS switched it on for that candidate.
    return all.filter((c) => c.location === POOL || c.location === s.unit)
      .map(({ email, phone, ...c }) => (c.showSalary ? c : { ...c, salaryCurrent: null, salaryExpected: null, showSalary: false }));
  },
  async setShowSalary(id, on) {
    requireSession('admin');
    db.candidates = db.candidates.map((x) => (x.id === id ? { ...x, showSalary: !!on } : x));
    save();
  },

  async pick(id) { const s = requireSession('pjt'); return put(rules.pjtPick(find(id), s.unit)); },
  async returnToPool(id) {
    const s = requireSession('pjt');
    const c = find(id);
    const next = put(rules.pjtReturn(c, s.unit));
    if (c.interviewStatus) notify(ADMIN_INBOX, 'interview_cancelled', c, `${s.unit} คืน ${c.id} ${c.name} กลับ Candidate Pool`, 'นัดสัมภาษณ์ที่มีอยู่ถูกยกเลิก');
    save();
    return next;
  },
  async setDecision(id, decision, note) {
    const s = requireSession();
    const c = find(id);
    if (s.role === 'admin') return put(rules.adminDecide(c, decision, note));
    const next = put(rules.pjtDecide(c, s.unit, decision));
    if (c.interviewStatus && !next.interviewStatus) {
      notify(ADMIN_INBOX, 'interview_cancelled', c, `${s.unit} ยกเลิกนัดสัมภาษณ์ ${c.id} ${c.name}`, `เปลี่ยนสถานะเป็น "${decision}"`);
      save();
    }
    return next;
  },
  async requestInterview(id, data) {
    const s = requireSession('pjt');
    const next = put(rules.pjtRequest(find(id), s.unit, data));
    notify(ADMIN_INBOX, 'interview_requested', next, `${s.unit} ขอนัดสัมภาษณ์ ${next.id} ${next.name}`,
      `${rules.whenText(next.interviewAt)} · ${where(next)} · ผู้สัมภาษณ์ ${next.interviewers.length} คน`);
    save();
    return next;
  },

  // ---- HRS only ----
  async cancelInterview(id, reason) {
    requireSession('admin');
    ivReason = String(reason || '').trim();
    let next;
    try { next = put(rules.adminCancelInterview(find(id), reason)); } finally { ivReason = null; }
    if (next.location !== POOL) {
      notify(next.location, 'interview_cancelled', next, `ยกเลิกนัดสัมภาษณ์ ${next.id} ${next.name}`, `เหตุผล: ${String(reason).trim()}`);
      save();
    }
    return next;
  },
  async setInterview(id, data) {
    requireSession('admin');
    const next = put(rules.hrsSetInterview(find(id), data));
    if (next.location !== POOL) {
      notify(next.location, 'interview_confirmed', next, `ยืนยันนัดสัมภาษณ์ ${next.id} ${next.name} แล้ว`,
        `${rules.whenText(next.interviewAt)} · ${MODE_LABEL[next.interviewMode]}${next.interviewMode === 'onsite' ? ' · ' + next.interviewLocation : ''}${next.confirmNote ? ' · ' + next.confirmNote : ''}`,
        next.meetingLink);
      save();
    }
    return next;
  },
  async moveTo(id, location) {
    requireSession('admin');
    if (location !== POOL && !UNITS.includes(location)) throw new Error('ปลายทางไม่ถูกต้อง');
    return put(rules.adminMove(find(id), location));
  },
  async saveCandidate(record, isNew) {
    requireSession('admin');
    if (!record.id || !record.name) throw new Error('ต้องมี Candidate ID และชื่อ-นามสกุล');
    rules.assertDecision(record.decision);
    const exists = db.candidates.some((x) => x.id === record.id);
    if (isNew && exists) throw new Error(`Candidate ID ${record.id} มีอยู่แล้ว`);
    if (isNew) db.candidates.push(stamp({ ...rules.CLEARED_INTERVIEW, holdUntil: null, ...record, createdAt: new Date().toISOString() }));
    else put(record);
    save();
    return record;
  },
  async deleteCandidate(id) {
    requireSession('admin');
    const gone = db.candidates.find((x) => x.id === id);
    if (gone) logInterview(gone, null);
    db.candidates = db.candidates.filter((x) => x.id !== id);
    save();
  },
  async importCandidates(records) {
    requireSession('admin');
    const byId = new Map(db.candidates.map((c) => [c.id, c]));
    const now = new Date().toISOString();
    records.forEach((r) => {
      const old = byId.get(r.id);
      byId.set(r.id, stamp({ ...rules.CLEARED_INTERVIEW, holdUntil: null, createdAt: now, ...(old || {}), ...r }));
    });
    db.candidates = [...byId.values()];
    save();
    return records.length;
  },
  async listUsers() { requireSession('admin'); return db.users.slice(); },
  async setUserActive(id, active) {
    const s = requireSession('admin');
    if (id === s.userId && !active) throw new Error('ปิดใช้งานบัญชีที่กำลังใช้อยู่ไม่ได้');
    db.users = db.users.map((u) => (u.id === id ? { ...u, active } : u));
    save();
  },
  async updateUser(id, patch) {
    requireSession('admin');
    db.users = db.users.map((u) => (u.id === id ? { ...u, ...patch } : u));
    save();
  },
  async setPassword(user) {
    requireSession('admin');
    return 'โหมดสาธิตไม่ตรวจรหัสผ่าน จึงไม่ได้บันทึกรหัสผ่านของ ' + user.username;
  },

  // ---- notifications ----
  async listNotifications() {
    const s = requireSession();
    const me = s.role === 'admin' ? ADMIN_INBOX : s.unit;
    return db.notifications.filter((n) => n.recipient === me).slice(0, 50);
  },
  async markNotificationsRead(ids) {
    requireSession();
    const set = new Set(ids);
    const now = new Date().toISOString();
    db.notifications = db.notifications.map((n) => (set.has(n.id) && !n.readAt ? { ...n, readAt: now } : n));
    save();
  },


  // ---- interview history (Admin only) ----
  async listInterviewLog({ from, to } = {}) {
    requireSession('admin');
    return (db.ivlog || []).filter((e) => (!from || e.at >= from) && (!to || e.at < to));
  },
  async interviewLogFirstAt() {
    requireSession('admin');
    const l = db.ivlog || [];
    return l.length ? l[l.length - 1].at : null;
  },
  // ---- usage log ----
  async logEvent({ action, candidateId = null, meta = {} }) {
    if (!session) return;
    const id = (db.events[0] ? db.events[0].id : 0) + 1;
    db.events.unshift({ id, at: new Date().toISOString(), userId: session.userId, role: session.role, unit: session.unit,
      action, candidateId, meta });
    db.events.length = Math.min(db.events.length, 5000);
    save();
  },
  async listEvents({ since } = {}) {
    requireSession('admin');
    return db.events.filter((e) => !since || e.at >= since);
  },
  // ---- แบบทดสอบ: the public test page (no sign-in) ----
  async assessmentPublic(id) {
    const a = db.assessments.find((x) => x.id === id);
    return a ? { id: a.id, title: a.title, open: a.open, definition: structuredClone(a.definition) } : null;
  },
  async assessmentSubmit(id, taker, answers) {
    const a = db.assessments.find((x) => x.id === id);
    if (!a) throw new Error('ไม่พบแบบทดสอบนี้');
    if (!a.open) throw new Error('แบบทดสอบนี้ปิดรับคำตอบแล้ว');
    const name = String(taker.name || '').trim();
    if (!name) throw new Error('กรุณากรอกชื่อ-นามสกุล');
    const tk = takerSettings(a.definition);
    if (tk.askType && !['employee', 'candidate'].includes(taker.type)) throw new Error('กรุณาเลือกสถานะผู้ทำแบบทดสอบ');
    const unit = String(taker.unit || '').trim();
    if (tk.units && !unit) throw new Error(`กรุณาเลือก${tk.unitLabel}`);
    if (tk.units && !tk.unitOther && !tk.units.includes(unit)) throw new Error(`ไม่พบ${tk.unitLabel}นี้ในรายการ`);
    const r = scoreLikert(a.definition, answers);
    const row = {
      id: (db.responses[0] ? db.responses[0].id : 0) + 1, assessmentId: id,
      token: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random()),
      takerName: name, takerType: tk.askType ? taker.type : null, takerCode: tk.askType ? String(taker.code || '').trim() : '', takerUnit: unit,
      submittedAt: new Date().toISOString(), ...r
    };
    db.responses.unshift(row);
    save();
    return this.assessmentResult(row.token);
  },
  async assessmentResult(token) {
    const r = db.responses.find((x) => x.token === token);
    if (!r) return null;
    const a = db.assessments.find((x) => x.id === r.assessmentId);
    return { token: r.token, assessmentId: a.id, title: a.title, definition: structuredClone(a.definition), takerName: r.takerName,
      takerType: r.takerType, submittedAt: r.submittedAt, total: r.total, max: r.max, dims: r.dims, level: r.level };
  },
  // ---- แบบทดสอบ: HRS ----
  async listAssessments() {
    requireSession('admin');
    return db.assessments.map((a) => {
      const rs = db.responses.filter((r) => r.assessmentId === a.id);
      return { ...structuredClone(a), count: rs.length, lastAt: rs.length ? rs[0].submittedAt : null };
    });
  },
  async listAssessmentResponses(id) {
    requireSession('admin');
    return structuredClone(db.responses.filter((r) => r.assessmentId === id));
  },
  async setAssessmentOpen(id, open) {
    requireSession('admin');
    db.assessments = db.assessments.map((a) => (a.id === id ? { ...a, open: !!open } : a));
    save();
  },
  async deleteAssessmentResponse(rid) {
    requireSession('admin');
    db.responses = db.responses.filter((r) => r.id !== rid);
    save();
  },
  async resetDemoData() { db = fresh(); save(); }
};
