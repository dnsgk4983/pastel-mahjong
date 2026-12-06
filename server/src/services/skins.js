const supabase = require("../config/supabase");
const christmas_draw = require("./christmas_draw");
const { inventory_christmas, equip_christmas, clear_christmas_equipment } = require("./christmas");

function rpc_error(error) {
    const errors = {
        INVALID_PLAYER: [
            401,
            "유효하지 않은 사용자입니다."
        ],
        SKIN_NOT_OWNED_OR_INACTIVE: [
            400,
            "보유하지 않았거나 사용할 수 없는 스킨입니다."
        ],
        INSUFFICIENT_BALANCE: [
            400,
            "보유 포인트가 부족합니다."
        ],
        INVALID_DRAW_COUNT: [
            400,
            "올바르지 않은 뽑기 횟수입니다."
        ],
        INVALID_CATEGORY: [
            400,
            "올바르지 않은 스킨 카테고리입니다."
        ],
        INVALID_REQUEST_ID: [
            400,
            "올바르지 않은 요청입니다."
        ],
        REQUEST_CONFLICT: [
            409,
            "기존 요청 정보와 일치하지 않습니다."
        ],
        INVALID_REQUEST_STATE: [
            409,
            "이전 요청의 처리 상태를 확인할 수 없습니다."
        ],
        GACHA_HISTORY_NOT_FOUND: [
            500,
            "뽑기 기록을 찾을 수 없습니다."
        ],
        NO_AVAILABLE_SKINS: [
            503,
            "현재 획득할 수 있는 스킨이 없습니다."
        ]
    };

    const entry = errors[error.message] || [
        500,
        "스킨 처리 중 오류가 발생했습니다."
    ];

    if (entry[0] >= 500) {
        const raw_code = String(error.code || "UNKNOWN");
        const safe_code = /^[A-Z0-9_]{1,32}$/.test(raw_code)
            ? raw_code
            : "UNKNOWN";

        console.error("[SKIN RPC ERROR]", {
            code: safe_code,
            reason: Object.prototype.hasOwnProperty.call(errors, error.message)
                ? error.message
                : "UNMAPPED_DATABASE_ERROR",
            status: entry[0]
        });
    }

    return Object.assign(
        new Error(entry[1]),
        {
            status: entry[0]
        }
    );
}

async function get_skins(player) {
    const results = await Promise.all([
        supabase
            .from("players")
            .select("balance")
            .eq("id", player.id)
            .eq("token_version", player.token_version)
            .eq("is_active", true)
            .eq("must_change_password", false)
            .maybeSingle(),

        supabase
            .from("skins")
            .select(`
                id,
                name,
                category,
                rarity,
                image_path,
                is_default,
                is_active
            `)
            .eq("is_active", true)
            .order("id"),

        supabase
            .from("player_skins")
            .select("skin_id,acquired_at")
            .eq("player_id", player.id),

        supabase
            .from("equipped_skins")
            .select("skin_id,category,equipped_at")
            .eq("player_id", player.id)
    ]);

    for (const result of results) {
        if (result.error) {
            throw rpc_error(result.error);
        }
    }

    if (!results[0].data) {
        throw rpc_error({
            message: "INVALID_PLAYER"
        });
    }

    const [seasonal, paid] = await Promise.all([inventory_christmas(player.id), christmas_draw.inventory(player.id)]);
    const seasonal_equipped = [...new Map([...seasonal.equipped_skins, ...paid.equipped_skins].map((item) => [item.category, item])).values()];
    const seasonal_categories = new Set(seasonal_equipped.map((item) => item.category));
    return {
        success: true,
        balance: results[0].data.balance,
        skins: [...new Map([...results[1].data, ...seasonal.skins, ...paid.skins].map((skin) => [skin.id, skin])).values()],
        owned_skins: [...new Map([...results[2].data, ...seasonal.owned_skins, ...paid.owned_skins].map((skin) => [skin.skin_id, skin])).values()],
        equipped_skins: [...results[3].data.filter((item) => !seasonal_categories.has(item.category)), ...seasonal_equipped]
    };
}

async function equip_skin(player, skin_id) {
    if (
        typeof skin_id !== "string" ||
        !skin_id ||
        skin_id.length > 128
    ) {
        throw rpc_error({
            message: "SKIN_NOT_OWNED_OR_INACTIVE"
        });
    }

    if (skin_id.startsWith("christmas_")) {
        const paid = await christmas_draw.equip(player.id, skin_id);
        if (paid) return paid;
        const seasonal = await equip_christmas(player.id, skin_id);
        if (seasonal) {
            await christmas_draw.clear(player.id, seasonal.category);
            return seasonal;
        }
    }

    const { data, error } = await supabase.rpc(
        "equip_skin",
        {
            p_player_id: player.id,
            p_skin_id: skin_id,
            p_token_version: player.token_version
        }
    );

    if (error) {
        throw rpc_error(error);
    }

    const { data: current_skin, error: lookup_error } = await supabase.from("skins").select("category").eq("id", skin_id).maybeSingle();
    if (lookup_error || !current_skin?.category) throw rpc_error(lookup_error || { message: "SKIN_NOT_OWNED_OR_INACTIVE" });
    await Promise.all([clear_christmas_equipment(player.id, current_skin.category), christmas_draw.clear(player.id, current_skin.category)]);
    return data;
}

module.exports = {
    get_skins,
    equip_skin,
    rpc_error
};
