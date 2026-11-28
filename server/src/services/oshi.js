const supabase = require("../config/supabase");

function create_oshi_error(message, status = 400) {
    const error = new Error(message);

    error.status = status;

    return error;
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

async function select_oshi(player_id, oshi_id, token_version) {
    if (oshi_id !== null && typeof oshi_id !== "string") {
        throw create_oshi_error("유효하지 않은 오시 정보입니다.");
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

    const { data: player, error: update_error } = await supabase
        .from("players")
        .update({
            oshi_id: oshi_id,
            oshi_selected_at: new Date().toISOString()
        })
        .eq("id", player_id)
        .eq("token_version", token_version)
        .eq("is_active", true)
        .eq("must_change_password", false)
        .select("id, oshi_id, oshi_selected_at")
        .maybeSingle();

    if (update_error) {
        throw update_error;
    }

    if (!player) {
        throw create_oshi_error(
            "계정 상태가 변경되었습니다. 다시 로그인해주세요.",
            401
        );
    }

    return {
        success: true,
        message: "오시 선택 정보가 저장되었습니다.",
        oshi_id: player.oshi_id,
        oshi_selected_at: player.oshi_selected_at,
        oshi: selected_oshi
    };
}

module.exports = {
    get_oshi_members,
    select_oshi
};