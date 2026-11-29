const supabase = require("../config/supabase");
const { rpc_error } = require("./skins");

const valid_categories = [
    "profile",
    "table",
    "tile_back"
];

function validate_category(category) {
    if (!valid_categories.includes(category)) {
        throw Object.assign(
            new Error("올바르지 않은 뽑기 카테고리입니다."),
            { status: 400 }
        );
    }
}

async function draw_skins(
    player,
    draw_count,
    request_id,
    category
) {
    validate_category(category);

    if (![0, 1, 10].includes(draw_count)) {
        throw rpc_error({
            message: "INVALID_DRAW_COUNT"
        });
    }

    if (
        typeof request_id !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(request_id)
    ) {
        throw rpc_error({
            message: "INVALID_REQUEST_ID"
        });
    }

    const { data, error } = await supabase.rpc(
        "draw_skins_once",
        {
            p_player_id: player.id,
            p_draw_count: draw_count,
            p_token_version: player.token_version,
            p_request_id: request_id,
            p_category: category
        }
    );

    if (error) {
        throw rpc_error(error);
    }

    return data;
}

async function get_rates(category) {
    validate_category(category);

    const { data, error } = await supabase.rpc(
        "get_gacha_rates",
        {
            p_category: category
        }
    );

    if (error) {
        throw rpc_error(error);
    }

    return data;
}

async function get_history(player) {
    const { data, error } = await supabase
        .from("gacha_history")
        .select(`
            id,
            category,
            draw_count,
            total_cost,
            total_refund,
            created_at,
            gacha_results(
                skin_id,
                is_duplicate,
                refund
            )
        `)
        .eq("player_id", player.id)
        .order("created_at", {
            ascending: false
        })
        .order("id", {
            ascending: false
        })
        .limit(50);

    if (error) {
        throw rpc_error(error);
    }

    return {
        success: true,
        history: data
    };
}

module.exports = {
    draw_skins,
    get_rates,
    get_history
};