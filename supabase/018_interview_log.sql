-- Candidate Pool — interview history (ประวัติการนัดหมาย) for the Admin.
-- Run AFTER 017_cancel_interview.sql. Safe to run more than once. Existing data is kept.
--
-- * public.interview_log: one row per change to a candidate's interview, written by the database
--   itself (triggers on public.candidates), so nothing is missed whichever page made the change.
-- * Each row keeps a copy of the candidate's ID, name, position and แผนก at that moment, so the
--   history stays complete after the candidate is deleted. Rows are kept for good (no clean-up).
-- * Only the Admin can read it. Nobody can add, change or delete rows through the API.
-- * Older activity already in usage_events (ขอนัด / ยืนยันนัด / ยกเลิกนัด) is copied in once,
--   with less detail (no interview date or mode).
--
-- action: request | request_edit | reschedule | schedule | confirm | edit | cancel
-- cause (cancel only): admin_cancel | return | decision | move | candidate_deleted

create table if not exists public.interview_log (
  id              bigint generated always as identity primary key,
  at              timestamptz not null default now(),
  actor_role      text,                 -- admin | pjt | null (run directly in the database)
  actor_unit      text,                 -- the แผนก account that did it
  action          text not null,
  candidate_id    text not null,        -- no foreign key: the row stays when the candidate is deleted
  candidate_name  text,
  position        text,
  unit            text,                 -- the Pool the candidate was in ('HR' = Candidate Pool)
  interview_at    timestamptz,
  interview_mode  text,
  interviewers    integer,
  cause           text,
  reason          text,
  source          text not null default 'live',   -- live | usage (copied from usage_events)
  usage_id        bigint unique                     -- the usage_events row it was copied from
);
create index if not exists interview_log_at_idx on public.interview_log (at desc);

alter table public.interview_log enable row level security;
drop policy if exists interview_log_admin_read on public.interview_log;
create policy interview_log_admin_read on public.interview_log for select to authenticated
  using (public.is_admin());
revoke all on public.interview_log from anon, authenticated;
grant select on public.interview_log to authenticated;

-- ---------- write a row when the interview changes ----------
create or replace function public.interview_log_write() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  o text; n text; act text; v_cause text; v_reason text;
  v_role text; v_unit text; src candidates;
begin
  select p.role, p.unit into v_role, v_unit from profiles p where p.id = auth.uid();

  if tg_op = 'DELETE' then
    if old.interview_status is null then return old; end if;
    insert into interview_log (actor_role, actor_unit, action, candidate_id, candidate_name, position, unit,
                               interview_at, interview_mode, interviewers, cause)
    values (v_role, v_unit, 'cancel', old.id, old.name, old.position, old.location,
            old.interview_at, old.interview_mode, jsonb_array_length(coalesce(old.interviewers, '[]')), 'candidate_deleted');
    return old;
  end if;

  o := old.interview_status; n := new.interview_status;
  if o is null and n is null then return new; end if;

  if o is null and n = 'requested' then act := 'request';
  elsif o is null and n = 'confirmed' then act := 'schedule';
  elsif o = 'requested' and n = 'confirmed' then act := 'confirm';
  elsif o = 'confirmed' and n = 'requested' then act := 'reschedule';
  elsif o is not null and n is null then act := 'cancel';
  elsif (old.interview_at, old.interview_mode, old.interviewers, old.interview_location, old.meeting_link)
        is distinct from
        (new.interview_at, new.interview_mode, new.interviewers, new.interview_location, new.meeting_link) then
    act := case when n = 'requested' then 'request_edit' else 'edit' end;
  else
    return new;   -- some other column changed; the interview itself did not
  end if;

  if act = 'cancel' then
    v_reason := nullif(current_setting('app.iv_reason', true), '');
    if v_reason is not null then v_cause := 'admin_cancel';
    elsif new.location is distinct from old.location then
      v_cause := case when v_role = 'pjt' and new.location = 'HR' then 'return' else 'move' end;
    else v_cause := 'decision';
    end if;
  end if;

  -- A cancelled interview is described by the old values; anything else by the new ones.
  if act = 'cancel' then src := old; else src := new; end if;
  insert into interview_log (actor_role, actor_unit, action, candidate_id, candidate_name, position, unit,
                             interview_at, interview_mode, interviewers, cause, reason)
  values (v_role, v_unit, act, src.id, src.name, src.position, old.location,
          src.interview_at, src.interview_mode, jsonb_array_length(coalesce(src.interviewers, '[]')), v_cause, v_reason);
  return new;
end $$;

drop trigger if exists interview_log_update on public.candidates;
create trigger interview_log_update after update on public.candidates
  for each row execute function public.interview_log_write();
drop trigger if exists interview_log_delete on public.candidates;
create trigger interview_log_delete before delete on public.candidates
  for each row execute function public.interview_log_write();

-- ---------- the Admin's cancel passes its reason to the log (same as 017, plus one line) ----------
create or replace function public.admin_cancel_interview(p_id text, p_reason text) returns public.candidates
language plpgsql security definer set search_path = public as $$
declare r candidates; v_reason text := trim(coalesce(p_reason, ''));
begin
  if not is_admin() then raise exception 'เฉพาะผู้ดูแลระบบเท่านั้น'; end if;
  if v_reason = '' then raise exception 'กรุณาระบุเหตุผลที่ยกเลิกนัด'; end if;
  if length(v_reason) > 500 then raise exception 'เหตุผลยาวเกิน 500 ตัวอักษร'; end if;
  perform set_config('app.iv_reason', v_reason, true);   -- new: read by interview_log_write
  update candidates set decision = 'รอพิจารณา',
         interview_at = null, interview_mode = null, interview_status = null, interviewers = '[]',
         interview_location = null, meeting_link = null,
         interview_requested_by = null, interview_requested_at = null,
         interview_confirmed_at = null, interview_confirm_note = null
   where id = p_id and interview_status is not null
  returning * into r;
  perform set_config('app.iv_reason', '', true);
  -- (checked with r.id, not FOUND: the perform above resets FOUND)
  if r.id is null then raise exception 'ผู้สมัคร % ไม่มีนัดสัมภาษณ์ที่ยกเลิกได้', p_id; end if;
  if r.location <> 'HR' then
    insert into notifications (recipient, kind, candidate_id, title, body)
    values (r.location, 'interview_cancelled', r.id, 'ยกเลิกนัดสัมภาษณ์ ' || r.id || ' ' || r.name,
            'เหตุผล: ' || v_reason);
  end if;
  return r;
end $$;
revoke execute on function public.admin_cancel_interview(text, text) from public, anon;
grant execute on function public.admin_cancel_interview(text, text) to authenticated;

-- ---------- copy earlier activity from the usage log (once) ----------
insert into public.interview_log (at, actor_role, actor_unit, action, candidate_id, candidate_name, position, unit,
                                  cause, reason, source, usage_id)
select e.at, e.role, e.unit,
       case e.action when 'interview_request' then 'request' when 'interview_set' then 'confirm' else 'cancel' end,
       e.candidate_id, c.name, c.position,
       case when e.role = 'pjt' then e.unit else c.location end,
       case when e.action = 'interview_cancel' then 'admin_cancel' end,
       nullif(e.meta->>'reason', ''),
       'usage', e.id
  from public.usage_events e
  left join public.candidates c on c.id = e.candidate_id
 where e.action in ('interview_request', 'interview_set', 'interview_cancel')
   and e.candidate_id is not null
on conflict (usage_id) do nothing;

notify pgrst, 'reload schema';

-- Check: rls_on = true, two triggers, and how many rows the history has.
select (select relrowsecurity from pg_class where oid = 'public.interview_log'::regclass) as rls_on,
       (select count(*) from pg_trigger where tgname in ('interview_log_update', 'interview_log_delete')) as triggers,
       (select count(*) from public.interview_log) as rows_in_history;
