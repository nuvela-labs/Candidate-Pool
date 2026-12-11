-- Candidate Pool — the Admin cancels an interview (requested or confirmed) with a reason.
-- Run AFTER 016_admin_wording.sql. Safe to run more than once. Existing data is kept.
--
-- The interview details are cleared and the Executive Decision goes back to "รอพิจารณา".
-- The candidate stays in the same Pool, without a new 72-hour clock (candidates_hold keeps
-- hold_until as it is, and it was already cleared when the interview was requested).
-- The แผนก whose Pool the candidate is in gets an "ยกเลิกนัด" notification with the reason.

create or replace function public.admin_cancel_interview(p_id text, p_reason text) returns public.candidates
language plpgsql security definer set search_path = public as $$
declare r candidates; v_reason text := trim(coalesce(p_reason, ''));
begin
  if not is_admin() then raise exception 'เฉพาะผู้ดูแลระบบเท่านั้น'; end if;
  if v_reason = '' then raise exception 'กรุณาระบุเหตุผลที่ยกเลิกนัด'; end if;
  if length(v_reason) > 500 then raise exception 'เหตุผลยาวเกิน 500 ตัวอักษร'; end if;
  update candidates set decision = 'รอพิจารณา',
         interview_at = null, interview_mode = null, interview_status = null, interviewers = '[]',
         interview_location = null, meeting_link = null,
         interview_requested_by = null, interview_requested_at = null,
         interview_confirmed_at = null, interview_confirm_note = null
   where id = p_id and interview_status is not null
  returning * into r;
  if not found then raise exception 'ผู้สมัคร % ไม่มีนัดสัมภาษณ์ที่ยกเลิกได้', p_id; end if;
  if r.location <> 'HR' then
    insert into notifications (recipient, kind, candidate_id, title, body)
    values (r.location, 'interview_cancelled', r.id, 'ยกเลิกนัดสัมภาษณ์ ' || r.id || ' ' || r.name,
            'เหตุผล: ' || v_reason);
  end if;
  return r;
end $$;

revoke execute on function public.admin_cancel_interview(text, text) from public, anon;
grant execute on function public.admin_cancel_interview(text, text) to authenticated;

-- Check: should return one row, admin_cancel_interview.
select proname from pg_proc where proname = 'admin_cancel_interview';
