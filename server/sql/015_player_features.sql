begin;
alter table public.players add column if not exists status_message text not null default '';
alter table public.players add column if not exists attendance_day date;
alter table public.players add column if not exists attendance_total integer not null default 0;
alter table public.players add column if not exists attendance_streak integer not null default 0;
alter table public.players add column if not exists equipped_title text;
create or replace function public.claim_daily_attendance(p_player_id text)
returns boolean language plpgsql security invoker set search_path = public as $$
declare
    today date := (now() at time zone 'Asia/Seoul')::date;
begin
    update public.players set
        attendance_streak = case when attendance_day = today - 1 then attendance_streak + 1 else 1 end,
        attendance_total = attendance_total + 1,
        attendance_day = today,
        balance = coalesce(balance, 0) + 200 + case when attendance_day = today - 1 and (attendance_streak + 1) % 7 = 0 then 500 else 0 end
    where id::text = p_player_id and is_active = true and (attendance_day is null or attendance_day < today);
    return found;
end;
$$;
revoke all on function public.claim_daily_attendance(text) from public, anon, authenticated;
grant execute on function public.claim_daily_attendance(text) to service_role;
commit;
