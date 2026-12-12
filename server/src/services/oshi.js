const supabase = require("../config/supabase");

function create_oshi_error(message, status = 400) {
    const error = new Error(message);

    error.status = status;

    return error;
}

const OSHI_CHANGE_HOURS = 24;

function get_oshi_policy(selected_at, now = Date.now()) {
    const selected_time = Date.parse(selected_at);
    const available_time = selected_time + OSHI_CHANGE_HOURS * 60 * 60 * 1000;

    return {
        cooldown_hours: OSHI_CHANGE_HOURS,
        available_at: available_time > now ? new Date(available_time).toISOString() : null
    };
}

async function get_oshi_members() {
    const { data, error } = await supabase
        .from("oshi_members")
        .select(
            "id, name, generation, group_name, oshi_mark, twitter_handle, sort_order"
        )
        .eq("is_active", true)
        .order("sort_order", {
            ascending: true
        });

    if (error) {
        throw error;
    }

    return data;
}

async function select_oshi(current_player, oshi_id) {
    if (oshi_id !== null && typeof oshi_id !== "string") {
        throw create_oshi_error("유효하지 않은 오시 정보입니다.");
    }

    const now = Date.now();
    const policy = get_oshi_policy(current_player.oshi_selected_at, now);

    if (current_player.oshi_selected_at && current_player.oshi_id === oshi_id) {
        return {
            success: true,
            oshi_id: current_player.oshi_id,
            oshi_selected_at: current_player.oshi_selected_at,
            oshi: current_player.oshi,
            oshi_policy: policy
        };
    }

    if (policy.available_at) {
        throw Object.assign(create_oshi_error("아직 오시를 변경할 수 없어요.", 409), {
            oshi_policy: policy
        });
    }

    let selected_oshi = null;

    if (oshi_id !== null) {
        const { data, error } = await supabase
            .from("oshi_members")
            .select(
                "id, name, generation, group_name, oshi_mark, twitter_handle"
            )
            .eq("id", oshi_id)
            .eq("is_active", true)
            .maybeSingle();

        if (error) {
            throw error;
        }

        if (!data) {
            throw create_oshi_error("선택할 수 없는 오시입니다.");
        }

        selected_oshi = data;
    }

    if (current_player.starter_oshi_pending) {
        const { data, error } = await supabase.rpc("finish_starter_oshi", {
            p_player_id: current_player.id,
            p_token_version: current_player.token_version,
            p_oshi_id: oshi_id
        });
        if (error?.message === "STARTER_OSHI_ALREADY_FINISHED") {
            throw create_oshi_error("다른 화면에서 이미 선택했어요. 새로고침해 주세요.", 409);
        }
        if (error?.message === "STARTER_PROFILE_UNAVAILABLE") {
            throw create_oshi_error("이 멤버의 프로필을 지급할 수 없어요. 잠시 뒤 다시 시도해 주세요.", 503);
        }
        if (error) throw error;
        return { success: true, ...data, oshi: selected_oshi, oshi_policy: get_oshi_policy(data.oshi_selected_at, now) };
    }

    const update = supabase
        .from("players")
        .update({
            oshi_id: oshi_id,
            oshi_selected_at: new Date(now).toISOString()
        })
        .eq("id", current_player.id)
        .eq("token_version", current_player.token_version)
        .eq("is_active", true)
        .eq("must_change_password", false);

    // Guard the write against a simultaneous confirmation from another tab.
    const conditional_update = current_player.oshi_selected_at == null
        ? update.is("oshi_selected_at", null)
        : update.eq("oshi_selected_at", current_player.oshi_selected_at);
    const { data: player, error: update_error } = await conditional_update
        .select("id, oshi_id, oshi_selected_at")
        .maybeSingle();

    if (update_error) {
        throw update_error;
    }

    if (!player) {
        const { data: latest, error } = await supabase
            .from("players")
            .select("oshi_selected_at")
            .eq("id", current_player.id)
            .eq("token_version", current_player.token_version)
            .eq("is_active", true)
            .eq("must_change_password", false)
            .maybeSingle();

        if (error) {
            throw error;
        }

        if (latest) {
            throw Object.assign(create_oshi_error("다른 화면에서 오시 설정이 변경됐어요.", 409), {
                oshi_policy: get_oshi_policy(latest.oshi_selected_at)
            });
        }

        throw create_oshi_error("계정 상태가 변경되었습니다. 다시 로그인해주세요.", 401);
    }

    return {
        success: true,
        message: "오시 선택 정보가 저장되었습니다.",
        oshi_id: player.oshi_id,
        oshi_selected_at: player.oshi_selected_at,
        oshi: selected_oshi,
        oshi_policy: get_oshi_policy(player.oshi_selected_at, now)
    };
}

module.exports = {
    get_oshi_members,
    get_oshi_policy,
    select_oshi
};