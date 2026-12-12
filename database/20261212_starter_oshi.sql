begin;

-- Existing accounts keep their current state. Only new accounts start pending.
alter table public.players add column if not exists starter_oshi_pending boolean not null default false;
alter table public.players alter column starter_oshi_pending set default true;

create or replace function public.finish_starter_oshi(
    p_player_id uuid, p_token_version integer, p_oshi_id text
) returns jsonb language plpgsql security invoker set search_path = '' as $starter$
declare
    v_player public.players%rowtype;
    v_member_id public.oshi_members.id%type;
    v_skin_id text;
    v_now timestamptz := statement_timestamp();
begin
    select * into v_player
        from public.players
        where id = p_player_id and token_version = p_token_version
            and is_active and not must_change_password
        for update;

    if not found or not v_player.starter_oshi_pending or v_player.oshi_selected_at is not null then
        raise exception 'STARTER_OSHI_ALREADY_FINISHED';
    end if;

    if p_oshi_id is not null then
        select id into v_member_id from public.oshi_members where id = p_oshi_id and is_active;
        if not found then raise exception 'STARTER_PROFILE_UNAVAILABLE'; end if;

        select id into v_skin_id from public.skins
            where id = 'profile_' || case v_member_id when 'uni' then 'yuni' when 'fuya' then 'huya' else v_member_id end
                and category = 'profile' and is_active;
        if not found then raise exception 'STARTER_PROFILE_UNAVAILABLE'; end if;

        insert into public.player_skins (player_id, skin_id, acquired_at)
            values (p_player_id, v_skin_id, v_now)
            on conflict (player_id, skin_id) do nothing;
    end if;

    update public.players
        set oshi_id = v_member_id, oshi_selected_at = v_now, starter_oshi_pending = false
        where id = p_player_id;

    return jsonb_build_object(
        'oshi_id', v_member_id,
        'oshi_selected_at', v_now,
        'starter_oshi_pending', false,
        'granted_profile_id', v_skin_id
    );
end;
$starter$;

revoke execute on function public.finish_starter_oshi(uuid, integer, text) from public, anon, authenticated;
grant execute on function public.finish_starter_oshi(uuid, integer, text) to service_role;

commit;
