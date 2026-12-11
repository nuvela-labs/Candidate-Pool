-- Candidate Pool — แบบทดสอบ (assessments): a public test page and HRS's "แบบทดสอบ" tab.
-- Run AFTER 014_usage_log.sql. Safe to run more than once. Existing answers are kept. Run it again after
-- any change to this file (for example the department list) — answers already given stay.
--
-- People who take a test (employees or outside candidates) do not sign in. The public page
-- can only do three things, each through a function below:
--   assessment_public(id)        read one test's questions (never an answer key)
--   assessment_submit(id, …)     hand in one answer sheet; the database scores it
--   assessment_result(token)     read back that one result, by the secret token it returned
-- Nobody without an HRS sign-in can list tests, list answers or read anyone else's result.

create table if not exists public.assessments (
  id          text primary key check (id ~ '^[a-z0-9-]{2,60}$'),
  title       text not null check (char_length(title) between 1 and 200),
  definition  jsonb not null,            -- questions, scale, dimensions, levels (js/assessment.js)
  is_open     boolean not null default true,
  created_at  timestamptz not null default now()
);

create table if not exists public.assessment_responses (
  id            bigint generated always as identity primary key,
  assessment_id text not null references public.assessments(id) on delete cascade,
  taker_name    text not null check (char_length(taker_name) between 1 and 120),
  taker_type    text check (taker_type in ('employee', 'candidate')),  -- empty when the test doesn't ask
  taker_code    text check (taker_code is null or char_length(taker_code) <= 40),
  taker_unit    text check (taker_unit is null or char_length(taker_unit) <= 120),
  answers       jsonb not null,
  total         int not null,
  max_score     int not null,
  level_index   int not null,
  level_name    text not null,
  dims          jsonb not null,
  result_token  uuid not null default gen_random_uuid() unique,
  submitted_at  timestamptz not null default now()
);
create index if not exists assessment_responses_by_test on public.assessment_responses (assessment_id, submitted_at desc);
-- For a database where this file already ran once: tests may now skip "employee / candidate".
alter table public.assessment_responses alter column taker_type drop not null;

-- Only HRS reads tests and answers, opens/closes a test, or deletes an answer sheet.
alter table public.assessments enable row level security;
alter table public.assessment_responses enable row level security;
drop policy if exists assessments_admin_read on public.assessments;
create policy assessments_admin_read on public.assessments for select to authenticated using (public.is_admin());
drop policy if exists assessments_admin_update on public.assessments;
create policy assessments_admin_update on public.assessments for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists assessment_responses_admin_read on public.assessment_responses;
create policy assessment_responses_admin_read on public.assessment_responses for select to authenticated using (public.is_admin());
drop policy if exists assessment_responses_admin_delete on public.assessment_responses;
create policy assessment_responses_admin_delete on public.assessment_responses for delete to authenticated using (public.is_admin());

revoke all on public.assessments, public.assessment_responses from anon, authenticated;
grant select on public.assessments to authenticated;
grant update (is_open) on public.assessments to authenticated;
grant select, delete on public.assessment_responses to authenticated;

-- One test for the public page: everything except a future "answerKey" section.
create or replace function public.assessment_public(p_id text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', a.id, 'title', a.title, 'open', a.is_open, 'definition', a.definition - 'answerKey')
  from assessments a where a.id = p_id;
$$;

-- One result, by its token (the person who took the test keeps the link).
create or replace function public.assessment_result(p_token uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'token', r.result_token, 'assessmentId', a.id, 'title', a.title, 'definition', a.definition - 'answerKey',
    'takerName', r.taker_name, 'takerType', r.taker_type, 'submittedAt', r.submitted_at,
    'total', r.total, 'max', r.max_score, 'dims', r.dims,
    'level', jsonb_build_object('index', r.level_index, 'name', r.level_name,
                                'meaning', a.definition -> 'levels' -> r.level_index ->> 'meaning'))
  from assessment_responses r join assessments a on a.id = r.assessment_id
  where r.result_token = p_token;
$$;

-- Hands in one answer sheet. Scores it here (never trusts a score from the page):
-- likert = every question 1–5; total = sum; level = the band the total falls in;
-- each dimension = mean of its questions.
create or replace function public.assessment_submit(p_id text, p_taker jsonb, p_answers jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  a assessments;
  d jsonb;
  q jsonb;
  dim jsonb;
  v int;
  mn int;
  mx int;
  total int := 0;
  nq int := 0;
  clean jsonb := '{}'::jsonb;
  dims jsonb := '[]'::jsonb;
  lvl jsonb;
  lvl_i int;
  s numeric;
  t_name text := btrim(coalesce(p_taker ->> 'name', ''));
  t_type text := nullif(coalesce(p_taker ->> 'type', ''), '');
  ask_type boolean;
  t_code text := nullif(btrim(coalesce(p_taker ->> 'code', '')), '');
  t_unit text := nullif(btrim(coalesce(p_taker ->> 'unit', '')), '');
  tok uuid;
begin
  if pg_column_size(p_answers) > 8000 or pg_column_size(p_taker) > 2000 then
    raise exception 'ข้อมูลที่ส่งมามีขนาดใหญ่เกินไป';
  end if;
  select * into a from assessments where id = p_id;
  if not found then raise exception 'ไม่พบแบบทดสอบนี้'; end if;
  if not a.is_open then raise exception 'แบบทดสอบนี้ปิดรับคำตอบแล้ว'; end if;
  d := a.definition;
  if d ->> 'type' is distinct from 'likert' then raise exception 'ยังไม่รองรับแบบทดสอบประเภทนี้'; end if;
  if t_name = '' or char_length(t_name) > 120 then raise exception 'กรุณากรอกชื่อ-นามสกุล'; end if;
  -- definition.taker: askType false = no employee / candidate; units = the department must be one of
  -- them (or anything typed in, when unitOther is not false).
  ask_type := coalesce((d -> 'taker' ->> 'askType')::boolean, true);
  if ask_type then
    if t_type is null or t_type not in ('employee', 'candidate') then raise exception 'กรุณาเลือกสถานะผู้ทำแบบทดสอบ'; end if;
  else
    t_type := null;
    t_code := null;
  end if;
  if jsonb_typeof(d -> 'taker' -> 'units') = 'array' and jsonb_array_length(d -> 'taker' -> 'units') > 0 then
    if t_unit is null then raise exception 'กรุณาเลือก%', coalesce(d -> 'taker' ->> 'unitLabel', 'ฝ่าย / แผนก'); end if;
    if not (d -> 'taker' -> 'units') ? t_unit and (d -> 'taker' ->> 'unitOther') = 'false' then
      raise exception 'ไม่พบ% นี้ในรายการ', coalesce(d -> 'taker' ->> 'unitLabel', 'ฝ่าย / แผนก');
    end if;
  end if;
  if char_length(coalesce(t_code, '')) > 40 or char_length(coalesce(t_unit, '')) > 120 then
    raise exception 'รหัสพนักงานหรือหน่วยงานยาวเกินไป';
  end if;

  mn := (d -> 'scale' ->> 'min')::int;
  mx := (d -> 'scale' ->> 'max')::int;
  for q in select * from jsonb_array_elements(d -> 'questions') loop
    begin
      v := (p_answers ->> (q ->> 'id'))::int;
    exception when others then
      v := null;
    end;
    if v is null or v < mn or v > mx then raise exception 'กรุณาตอบให้ครบทุกข้อ'; end if;
    total := total + v;
    nq := nq + 1;
    clean := clean || jsonb_build_object(q ->> 'id', v);
  end loop;

  for dim in select * from jsonb_array_elements(d -> 'dimensions') loop
    select round(avg((clean ->> (x ->> 'id'))::numeric), 2) into s
      from jsonb_array_elements(d -> 'questions') x where x ->> 'dim' = dim ->> 'key';
    dims := dims || jsonb_build_array(jsonb_build_object('key', dim ->> 'key', 'name', dim ->> 'name', 'avg', s));
  end loop;

  select e, (o - 1)::int into lvl, lvl_i
    from jsonb_array_elements(d -> 'levels') with ordinality as t(e, o)
    where total between (e ->> 'min')::int and (e ->> 'max')::int
    order by o limit 1;
  if lvl is null then raise exception 'คะแนนไม่อยู่ในเกณฑ์แปลผล'; end if;

  insert into assessment_responses (assessment_id, taker_name, taker_type, taker_code, taker_unit,
                                    answers, total, max_score, level_index, level_name, dims)
  values (a.id, t_name, t_type, t_code, t_unit, clean, total, nq * mx, lvl_i, lvl ->> 'name', dims)
  returning result_token into tok;

  return public.assessment_result(tok);
end $$;

revoke all on function public.assessment_public(text) from public;
revoke all on function public.assessment_result(uuid) from public;
revoke all on function public.assessment_submit(text, jsonb, jsonb) from public;
grant execute on function public.assessment_public(text) to anon, authenticated;
grant execute on function public.assessment_result(uuid) to anon, authenticated;
grant execute on function public.assessment_submit(text, jsonb, jsonb) to anon, authenticated;

-- The first test: แบบประเมินตนเอง AI Competency (10 questions, 8 dimensions, 5 levels).
-- Running this file again updates its wording and levels; answers already given are kept.
insert into public.assessments (id, title, definition) values (
  'ai-competency',
  'แบบประเมินตนเอง AI Competency',
  $json${
    "type": "likert",
    "subtitle": "วันนี้...คุณอยู่ตรงไหนในโลก AI?",
    "intro": "ให้คะแนนตนเองตามความเป็นจริงในแต่ละข้อ ไม่มีคำตอบถูกหรือผิด ผลการประเมินใช้เพื่อวางแผนพัฒนาทักษะด้าน AI ไม่ได้ใช้ประเมินผลงาน",
    "taker": {
      "askType": false,
      "unitLabel": "ฝ่าย / แผนก",
      "units": ["INT", "ACF", "HRS", "OHS/DCC", "WHS", "DBD", "AMD", "PJT", "BCC", "EST", "ASM", "PRO", "ICT", "BIM"],
      "unitOther": true
    },
    "scale": { "min": 1, "max": 5, "labels": ["ยังทำไม่ได้", "ทำได้น้อย", "ทำได้บางส่วน", "ทำได้ดี", "ทำได้ดีมาก"] },
    "dimensions": [
      { "key": "literacy", "name": "AI Literacy" },
      { "key": "mindset", "name": "AI Mindset" },
      { "key": "tools", "name": "AI Tool Proficiency" },
      { "key": "prompt", "name": "Prompt Engineering" },
      { "key": "critical", "name": "Critical Thinking" },
      { "key": "application", "name": "AI Application" },
      { "key": "ethics", "name": "AI Ethics & Security" },
      { "key": "innovation", "name": "AI Innovation" }
    ],
    "questions": [
      { "id": "q1", "dim": "literacy", "text": "ฉันสามารถอธิบายความสามารถและข้อจำกัดของ AI ได้" },
      { "id": "q2", "dim": "mindset", "text": "ฉันเปิดรับและกล้าทดลองใช้ AI เพื่อพัฒนาวิธีการทำงาน" },
      { "id": "q3", "dim": "tools", "text": "ฉันสามารถเลือกเครื่องมือ AI ให้เหมาะสมกับลักษณะงานได้" },
      { "id": "q4", "dim": "prompt", "text": "ฉันสามารถเขียนคำสั่งให้ AI เข้าใจและสร้างผลลัพธ์ตรงตามความต้องการได้" },
      { "id": "q5", "dim": "critical", "text": "ฉันสามารถตรวจสอบข้อเท็จจริงและความน่าเชื่อถือของข้อมูลที่ได้รับจาก AI ได้" },
      { "id": "q6", "dim": "critical", "text": "ฉันสามารถปรับปรุงผลลัพธ์จาก AI ให้ถูกต้องและเหมาะสมกับงานได้" },
      { "id": "q7", "dim": "application", "text": "ฉันสามารถนำ AI มาใช้ลดขั้นตอนหรือระยะเวลาในการทำงานของตนเองได้" },
      { "id": "q8", "dim": "ethics", "text": "ฉันสามารถแยกแยะได้ว่าข้อมูลใดสามารถหรือไม่ควรนำเข้าสู่ระบบ AI" },
      { "id": "q9", "dim": "ethics", "text": "ฉันสามารถใช้ AI โดยคำนึงถึงลิขสิทธิ์ ความเป็นส่วนตัว และความรับผิดชอบต่อผลลัพธ์" },
      { "id": "q10", "dim": "innovation", "text": "ฉันสามารถใช้ AI สร้างแนวคิดใหม่หรือพัฒนากระบวนการทำงานให้ดีขึ้นได้" }
    ],
    "levels": [
      { "min": 1, "max": 10, "name": "Level 1: AI Beginner", "meaning": "เริ่มต้นเรียนรู้" },
      { "min": 11, "max": 20, "name": "Level 2: AI Learner", "meaning": "กำลังพัฒนาความสามารถ" },
      { "min": 21, "max": 30, "name": "Level 3: AI User", "meaning": "สามารถใช้งานได้ด้วยตนเอง" },
      { "min": 31, "max": 40, "name": "Level 4: AI Practitioner", "meaning": "ประยุกต์ใช้งานได้อย่างมีประสิทธิภาพ" },
      { "min": 41, "max": 50, "name": "Level 5: AI Innovator", "meaning": "มีความพร้อมในการต่อยอดนวัตกรรม" }
    ]
  }$json$::jsonb
)
on conflict (id) do update set title = excluded.title, definition = excluded.definition;

notify pgrst, 'reload schema';

-- Check: one row — tests = 1, rls_on = true, anon_can_read_answers = false.
select (select count(*) from public.assessments) as tests,
       (select relrowsecurity from pg_class where oid = 'public.assessment_responses'::regclass) as rls_on,
       has_table_privilege('anon', 'public.assessment_responses', 'select') as anon_can_read_answers;
