-- Candidate Pool — database texts say "ผู้ดูแลระบบ" instead of "HRS", and the Admin's notification
-- inbox gets its own key so a แผนก named HRS no longer shares it.
-- Run AFTER 015_assessments.sql. Safe to run more than once. Existing data is kept.
--
-- 1. Admin inbox key: notifications for the Admin were stored with recipient = 'HRS'. Now that
--    "HRS" can be an ordinary แผนก, that account would see the Admin's notifications. The Admin
--    inbox becomes '#admin', which can never be a แผนก code (codes allow only A–Z, 0–9 and -).
-- 2. Texts users see: error and notification texts written by the database functions.
--    Each function that still says HRS is re-saved from its live definition with only these
--    texts swapped, so nothing else in it changes. Permissions on the functions are kept.

-- ---------- 1. Admin inbox ----------
-- Only "ขอนัด" and "ยกเลิกนัด" notifications ever went to the Admin; a แผนก named HRS only gets
-- "ยืนยันนัด" and "หมดเวลาพิจารณา", so those stay where they are.
update public.notifications set recipient = '#admin'
 where recipient = 'HRS' and kind in ('interview_requested', 'interview_cancelled');

drop policy if exists notifications_read on public.notifications;
create policy notifications_read on public.notifications for select to authenticated
  using ((public.is_admin() and recipient = '#admin') or recipient = public.my_unit());
drop policy if exists notifications_mark_read on public.notifications;
create policy notifications_mark_read on public.notifications for update to authenticated
  using ((public.is_admin() and recipient = '#admin') or recipient = public.my_unit())
  with check ((public.is_admin() and recipient = '#admin') or recipient = public.my_unit());

-- ---------- 2. Function texts ----------
do $$
declare
  f record;
  def text;
  swaps text[][] := array[
    -- Admin inbox key (pjt_return, pjt_set_decision, pjt_request_interview)
    array['values (''HRS'',', 'values (''#admin'','],
    -- errors
    array['เฉพาะ HRS เท่านั้น', 'เฉพาะผู้ดูแลระบบเท่านั้น'],
    array['สถานะนี้ตั้งได้เมื่อ HRS ยืนยันนัดเท่านั้น', 'สถานะนี้ตั้งได้เมื่อยืนยันนัดแล้วเท่านั้น'],
    -- notification sent to the แผนก when an interview is confirmed
    array['''HRS ยืนยันนัดสัมภาษณ์ '' || r.id || '' '' || r.name,',
          '''ยืนยันนัดสัมภาษณ์ '' || r.id || '' '' || r.name || '' แล้ว'','],
    -- a code comment, so the check below comes back empty
    array['re-stamps them with HRS.', 're-stamps them with the Admin account.']
  ];
  i int;
begin
  for f in
    select p.oid, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prosrc like '%HRS%'
  loop
    def := pg_get_functiondef(f.oid);
    for i in 1 .. array_length(swaps, 1) loop
      def := replace(def, swaps[i][1], swaps[i][2]);
    end loop;
    execute def;
    raise notice 'updated %', f.proname;
  end loop;
end $$;

-- Texts already shown in the แผนก's notification list.
update public.notifications
   set title = regexp_replace(title, '^HRS ยืนยันนัดสัมภาษณ์ (.*)$', 'ยืนยันนัดสัมภาษณ์ \1 แล้ว')
 where kind = 'interview_confirmed' and title like 'HRS ยืนยันนัดสัมภาษณ์ %';

-- Check: both counts should be 0, and no function name should be listed.
select (select count(*) from public.notifications where recipient = 'HRS' and kind in ('interview_requested', 'interview_cancelled')) as old_admin_rows,
       (select count(*) from public.notifications where title like 'HRS %') as old_titles,
       (select string_agg(p.proname, ', ') from pg_proc p join pg_namespace n on n.oid = p.pronamespace
         where n.nspname = 'public' and p.prosrc like '%HRS%') as functions_still_saying_hrs;
