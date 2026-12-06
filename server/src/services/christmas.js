const { randomInt } = require("node:crypto");
const supabase = require("../config/supabase");

// Only asset-complete members, explicitly enabled by the operator, can be granted.
const names = {
    yuni: "아야츠노 유니", huya: "사키하네 후야", hina: "시라유키 히나", mashiro: "네네코 마시로",
    lize: "아카네 리제", tabi: "아라하시 타비", shibuki: "텐코 시부키", rin: "아오쿠모 린",
    nana: "하나코 나나", riko: "유즈하 리코", toa: "시즈키 토아", rang: "코가네 랑",
    hiyori: "하나요 히요리", mary: "토키노 메리"
};
const categories = { profile: "profile", table: "frame", tile_back: "tile_back" };

const opening_defaults = {
    opens_at: "2026-12-06T00:00:00+09:00",
    closes_at: "2027-01-01T00:00:00+09:00",
    members: Object.keys(names).join(",")
};

function window_config(env = process.env, now = Date.now()) {
    const members = [...new Set((env.CHRISTMAS_MEMBER_IDS ?? opening_defaults.members).split(",").map((id) => id.trim()))]
        .filter((id) => Object.hasOwn(names, id));
    const opens = Date.parse(env.CHRISTMAS_OPENS_AT ?? opening_defaults.opens_at);
    const closes = Date.parse(env.CHRISTMAS_CLOSES_AT ?? opening_defaults.closes_at);
    const scheduled = Number.isFinite(opens) && Number.isFinite(closes) && closes > opens;
    return {
        members,
        opens_at: scheduled ? new Date(opens).toISOString() : null,
        closes_at: scheduled ? new Date(closes).toISOString() : null,
        available: scheduled && members.length > 0 && now >= opens && now < closes
    };
}

function skin_entry(member, category, probability = null) {
    const id = `christmas_${category}_${member}`;
    return {
        id, skin_id: id, season: "christmas_2026", member,
        name: `${names[member]} · 크리스마스`,
        category, probability,
        image_path: `skin/winter/${categories[category]}_${member}_winter.png`,
        is_active: true,
        is_default: false
    };
}

function missing_table(error) {
    return ["42P01", "PGRST205"].includes(error?.code);
}

function claim_function_missing(error) {
    return ["42883", "PGRST202"].includes(error?.code);
}

function service_error() {
    return Object.assign(new Error("크리스마스 스킨 정보를 불러오지 못했습니다."), { status: 503 });
}

async function get_claim(player_id) {
    const { data, error } = await supabase.from("christmas_2026_claims")
        .select("member,acquired_at").eq("player_id", player_id).maybeSingle();
    if (missing_table(error)) return { missing: true, claim: null };
    if (error) throw service_error();
    return { missing: false, claim: data };
}

function envelope(config, claim) {
    return {
        success: true,
        available: config.available,
        opens_at: config.opens_at,
        closes_at: config.closes_at,
        claimed: Boolean(claim),
        claimed_member: claim?.member ?? null,
        items: config.members.flatMap((member) =>
            Object.keys(categories).map((category) => skin_entry(member, category, 100 / config.members.length)))
    };
}

async function can_issue_christmas(player_id) {
    const { error: equipment_error } = await supabase.from("christmas_2026_equipment")
        .select("category").eq("player_id", player_id).limit(0);
    if (missing_table(equipment_error)) return false;
    if (equipment_error) throw service_error();

    // NULL dates always hit the guard before any insertion, even on production.
    const { error } = await supabase.rpc("claim_christmas_2026", {
        p_player_id: null, p_member: null, p_opens_at: null, p_closes_at: null
    });
    if (error?.message === "CHRISTMAS_NOT_OPEN") return true;
    if (!error || claim_function_missing(error)) return false;
    throw service_error();
}

async function get_christmas(player) {
    const config = window_config();
    const { claim, missing } = await get_claim(player.id);
    const available = !missing && config.available && await can_issue_christmas(player.id);
    return envelope({ ...config, available }, claim);
}

async function claim_christmas(player) {
    const config = window_config();
    const { claim, missing } = await get_claim(player.id);
    if (claim) return envelope(config, claim);
    if (missing || !config.available || !await can_issue_christmas(player.id)) {
        throw Object.assign(new Error("크리스마스 뽑기 기간이 아닙니다."), { status: 409 });
    }
    const member = config.members[randomInt(config.members.length)];
    const { data, error } = await supabase.rpc("claim_christmas_2026", {
        p_player_id: player.id, p_member: member, p_opens_at: config.opens_at, p_closes_at: config.closes_at
    });
    if (error?.message === "CHRISTMAS_NOT_OPEN" || claim_function_missing(error)) {
        throw Object.assign(new Error("크리스마스 뽑기 기간이 아닙니다."), { status: 409 });
    }
    if (error || !Object.hasOwn(names, data)) throw service_error();
    return envelope(config, { member: data });
}

async function inventory_christmas(player_id) {
    const { claim, missing } = await get_claim(player_id);
    const config = window_config();
    if (missing) return { skins: [], owned_skins: [], equipped_skins: [] };
    const members = [...new Set([...config.members, ...(claim ? [claim.member] : [])])];
    const skins = members.flatMap((member) => Object.keys(categories).map((category) => skin_entry(member, category)));
    if (!claim) return { skins, owned_skins: [], equipped_skins: [] };
    const owned_skins = Object.keys(categories).map((category) => ({
        skin_id: skin_entry(claim.member, category).id, acquired_at: claim.acquired_at
    }));
    const { data, error } = await supabase.from("christmas_2026_equipment")
        .select("category,member,equipped_at").eq("player_id", player_id);
    if (error) throw service_error();
    return { skins, owned_skins, equipped_skins: data.map((row) => ({
        category: row.category, skin_id: skin_entry(row.member, row.category).id, equipped_at: row.equipped_at
    })) };
}

async function equip_christmas(player_id, id) {
    const [, category, member] = /^christmas_(profile|table|tile_back)_([a-z]+)$/.exec(id) || [];
    if (!category || !Object.hasOwn(names, member)) return null;
    const { claim } = await get_claim(player_id);
    if (claim?.member !== member) return null;
    const { error } = await supabase.from("christmas_2026_equipment").upsert({
        player_id, category, member, equipped_at: new Date().toISOString()
    }, { onConflict: "player_id,category" });
    if (error) throw service_error();
    return { success: true, category, skin_id: id };
}

async function clear_christmas_equipment(player_id, category) {
    const { error } = await supabase.from("christmas_2026_equipment").delete().eq("player_id", player_id).eq("category", category);
    if (error && !missing_table(error)) throw service_error();
}

async function remote_christmas_profiles(ids) {
    if (!ids.length) return [];
    const { data, error } = await supabase.from("christmas_2026_equipment")
        .select("player_id,member").eq("category", "profile").in("player_id", ids);
    if (missing_table(error)) return [];
    if (error) throw service_error();
    return data.map((row) => ({ player_id: row.player_id, skin_id: skin_entry(row.member, "profile").id }));
}

module.exports = { get_christmas, claim_christmas, inventory_christmas, equip_christmas, clear_christmas_equipment, remote_christmas_profiles, skin_entry, window_config };
