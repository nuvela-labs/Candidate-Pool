// Site configuration. This file is public on GitHub Pages: never put secrets here.
// The Supabase publishable key is designed to be public; access is enforced by the
// row-level security policies in supabase/*.sql.
export const CONFIG = {
  // 'demo'     — data lives in this browser only (localStorage); passwords are not checked.
  // 'supabase' — real sign-in and shared data.
  mode: 'supabase',
  supabaseUrl: 'https://esmrkunaaakebftfzfrt.supabase.co',
  supabaseAnonKey: 'sb_publishable_--WHEjolLcH779mubY6-ZA_5j1fHLDG',

  // Name of the recruiting team in messages (who screens candidates, confirms interviews …).
  hrsName: 'Recruiter',
  // Name of the back office and of its sign-in (typed username + password).
  adminName: 'Admin',

  // ฝ่าย › แผนก. Each แผนก (unit) is one login account and one candidate pool.
  // The live list is managed by HRS on the "ผู้ใช้และสิทธิ์" page and stored in the
  // database; this is only the starting set (demo mode, or before 005 is run).
  divisions: [
    { id: 'project', name: 'ฝ่ายโครงการ', units: ['PJT-PD-1', 'PJT-PD-2', 'PJT-PD-3', 'PJT-PD-4'] }
  ],

  // Units pick their account and type only a password; Admin types a username and password.
  // Supabase still needs an email per account, so each account has a fixed internal address
  // (never shown, never mailed): "<username or unit code in lower case>@<accountDomain>".
  // The Admin account is "admin-hr" (hrsAccount keeps its full address for older code).
  hrsAccount: 'admin-hr@candidate-pool.local',
  accountDomain: 'candidate-pool.local',
  minPasswordLength: 8,

  // A unit that picks a candidate must decide within this many hours, otherwise the
  // candidate goes back to the Candidate Pool. Keep in sync with supabase/004_*.sql.
  holdHours: 72,
  // Candidates added within this many days show a "New" badge.
  newDays: 3
};

export const accountEmail = (role, unit) =>
  role === 'admin' ? CONFIG.hrsAccount : `${String(unit).toLowerCase()}@${CONFIG.accountDomain}`;
// A typed username ("admin-hr") → its internal address. Only letters, digits, - . _ are allowed.
export const usernameEmail = (username) => `${String(username).trim().toLowerCase()}@${CONFIG.accountDomain}`;
export const validUsername = (username) => /^[a-z0-9][a-z0-9._-]{0,62}$/i.test(String(username).trim());
