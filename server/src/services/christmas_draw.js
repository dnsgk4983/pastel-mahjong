const supabase = require("../config/supabase");
const { skin_entry, window_config } = require("./christmas");
const rpc_error = (error) => require("./skins").rpc_error(error);

const categories = ["profile", "table", "tile_back"];
const unavailable = (error) => ["42P01", "PGRST205", "42883", "PGRST202"].includes(error?.code);
const seasonal_error = () => Object.assign(new Error("크리스마스 뽑기를 이용할 수 없습니다."), { status: 409 });

function rpc_args(player, body, config) {
    return {
        p_player_id: player.id,
        p_token_version: player.token_version,
        p_request_id: body.request_id,
        p_category: body.category,
        p_draw_count: body.draw_count,
        p_members: config.members,
        p_opens_at: config.opens_at,
        p_closes_at: config.closes_at
    };
}

async function status() {
    const config = window_config();
    const result = await supabase.rpc("draw_christmas_2026_once", {
        p_player_id: null, p_token_version: null, p_request_id: null,
        p_category: null, p_draw_count: null, p_members: null, p_opens_at: null, p_closes_at: null
    });
    const draw_ready = result.error?.message === "CHRISTMAS_NOT_OPEN" && config.available;
    return {
        success: true,
        available: false,
        draw_ready,
        opens_at: config.opens_at,
        closes_at: config.closes_at,
        items: config.members.flatMap((member) => categories.map((category) => skin_entry(member, category, 100 / config.members.length)))
    };
}

async function draw(player, body = {}) {
    if (!categories.includes(body.category)) throw rpc_error({ message: "INVALID_CATEGORY" });
    if (![1, 10].includes(body.draw_count)) throw rpc_error({ message: "INVALID_DRAW_COUNT" });
    if (typeof body.request_id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.request_id)) {
        throw rpc_error({ message: "INVALID_REQUEST_ID" });
    }
    const config = window_config();
    if (!config.opens_at || !config.closes_at) throw seasonal_error();
    const { data, error } = await supabase.rpc("draw_christmas_2026_once", rpc_args(player, body, config));
    if (unavailable(error) || error?.message === "CHRISTMAS_NOT_OPEN") throw seasonal_error();
    if (error) throw rpc_error(error);
    return { ...data, results: data.results.map((item) => ({ ...skin_entry(item.member, item.category), ...item })) };
}

async function rows(table, player_id) {
    const { data, error } = await supabase.from(table).select("member,category," + (table.endsWith("_owned") ? "acquired_at" : "equipped_at")).eq("player_id", player_id);
    if (unavailable(error)) return [];
    if (error) throw rpc_error(error);
    return data || [];
}

async function inventory(player_id) {
    const [owned, equipped] = await Promise.all([
        rows("christmas_2026_draw_owned", player_id), rows("christmas_2026_draw_equipment", player_id)
    ]);
    const skins = owned.map((item) => skin_entry(item.member, item.category));
    return {
        skins,
        owned_skins: owned.map((row, i) => ({ skin_id: skins[i].id, acquired_at: row.acquired_at })),
        equipped_skins: equipped.map((row) => ({ category: row.category, skin_id: skin_entry(row.member, row.category).id, equipped_at: row.equipped_at }))
    };
}

async function equip(player_id, id) {
    const [, category, member] = /^christmas_(profile|table|tile_back)_([a-z]+)$/.exec(id) || [];
    if (!category) return null;
    const lookup = await supabase.from("christmas_2026_draw_owned").select("member")
        .eq("player_id", player_id).eq("category", category).eq("member", member).maybeSingle();
    if (unavailable(lookup.error)) return null;
    if (lookup.error) throw rpc_error(lookup.error);
    if (!lookup.data) return null;
    const { error } = await supabase.from("christmas_2026_draw_equipment")
        .upsert({ player_id, category, member, equipped_at: new Date().toISOString() }, { onConflict: "player_id,category" });
    if (error) throw rpc_error(error);
    return { success: true, category, skin_id: id };
}

async function clear(player_id, category) {
    const { error } = await supabase.from("christmas_2026_draw_equipment").delete().eq("player_id", player_id).eq("category", category);
    if (error && !unavailable(error)) throw rpc_error(error);
}

async function profiles(ids) {
    if (!ids.length) return [];
    const { data, error } = await supabase.from("christmas_2026_draw_equipment")
        .select("player_id,member").eq("category", "profile").in("player_id", ids);
    if (unavailable(error)) return [];
    if (error) throw rpc_error(error);
    return data.map((row) => ({ player_id: row.player_id, skin_id: skin_entry(row.member, "profile").id }));
}

async function history(player_id) {
    const { data, error } = await supabase.from("christmas_2026_draw_receipts").select("id,category,draw_count,total_cost,total_refund,created_at,results")
        .eq("player_id", player_id).order("created_at", { ascending: false }).limit(50);
    if (unavailable(error)) return { success: true, history: [] };
    if (error) throw rpc_error(error);
    return { success: true, history: data.map(({ results, ...row }) => ({ ...row, gacha_results: results })) };
}

module.exports = { status, draw, inventory, equip, clear, profiles, history };
