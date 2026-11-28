const supabase = require("../config/supabase");

function rpc_error(error) {
    const errors = {
        INVALID_PLAYER: [401, "다시 로그인해주세요."],
        SKIN_NOT_OWNED_OR_INACTIVE: [400, "장착할 수 없는 스킨입니다."],
        INSUFFICIENT_BALANCE: [400, "재화가 부족합니다."],
        INVALID_DRAW_COUNT: [400, "잘못된 뽑기 횟수입니다."],
        INVALID_REQUEST_ID: [400, "잘못된 요청입니다."],
        REQUEST_CONFLICT: [409, "이미 사용된 요청 ID입니다."],
        NO_AVAILABLE_SKINS: [503, "뽑기 가능한 스킨이 없습니다."]
    };
    const entry = errors[error.message] || [500, "스킨 처리 중 오류가 발생했습니다."];
    return Object.assign(new Error(entry[1]), { status: entry[0] });
}

async function get_skins(player) {
    const results = await Promise.all([
        supabase.from("players").select("balance").eq("id", player.id).eq("token_version", player.token_version).eq("is_active", true).eq("must_change_password", false).maybeSingle(),
        supabase.from("skins").select("id,name,category,rarity,image_path,is_default,is_active").eq("is_active", true).order("id"),
        supabase.from("player_skins").select("skin_id,acquired_at").eq("player_id", player.id),
        supabase.from("equipped_skins").select("skin_id,category,equipped_at").eq("player_id", player.id)
    ]);
    for (const result of results) {
        if (result.error) {
            throw rpc_error(result.error);
        }
    }
    if (!results[0].data) {
        throw rpc_error({ message: "INVALID_PLAYER" });
    }
    return {
        success: true,
        balance: results[0].data.balance,
        skins: results[1].data,
        owned_skins: results[2].data,
        equipped_skins: results[3].data
    };
}

async function equip_skin(player, skin_id) {
    if (typeof skin_id !== "string" || !skin_id || skin_id.length > 128) {
        throw rpc_error({ message: "SKIN_NOT_OWNED_OR_INACTIVE" });
    }
    const { data, error } = await supabase.rpc("equip_skin", {
        p_player_id: player.id,
        p_skin_id: skin_id,
        p_token_version: player.token_version
    });
    if (error) {
        throw rpc_error(error);
    }
    return data;
}

module.exports = { get_skins, equip_skin, rpc_error };
