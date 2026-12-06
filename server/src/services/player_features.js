const supabase = require("../config/supabase");
const { blocked_status } = require("../utils/status_filter");
const fields = "status_message, attendance_day, attendance_total, attendance_streak, equipped_title";
const titles = [
    { id: "first_star", name: "첫 번째 별빛", days: 1 },
    { id: "seven_stars", name: "일곱 번의 별빛", days: 7 },
    { id: "steady_star", name: "별빛의 동반자", days: 30 }
];
function today() {
    return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
async function read(id) {
    const { data, error } = await supabase.from("players").select(fields).eq("id", id).single();
    if (error) throw error;
    return { ...data, status_message: blocked_status(data.status_message) ? "" : data.status_message };
}
function fail(message) {
    throw Object.assign(new Error(message), { status: 400 });
}
async function get_features(id) {
    const data = await read(id);
    const [catalog, owned, history] = await Promise.all([
        supabase.from("skins").select("id,name,image_path").eq("category", "profile"),
        supabase.from("player_skins").select("skin_id").eq("player_id", id),
        supabase.from("player_attendance_days").select("day").eq("player_id", String(id)).order("day", { ascending: false }).limit(366)
    ]);
    for (const result of [catalog, owned, history]) {
        if (result.error) throw result.error;
    }
    const names = { yuni: "아르냥", huya: "바쿠", hina: "해둥이", mashiro: "마로", lize: "엥나", tabi: "뿡댕이", shibuki: "이나리", rin: "쿠리미", nana: "페토", riko: "치코", toa: "부마", rang: "호치", hiyori: "도리", mary: "단추" };
    const members = Object.keys(names);
    const owned_ids = new Set(owned.data.map(item => item.skin_id));
    const medals = catalog.data.filter(item => members.includes(item.id.replace(/^profile_/, ""))).map(item => ({ ...item, member: item.id.replace(/^profile_/, ""), id: `medal_${item.id}`, name: names[item.id.replace(/^profile_/, "")], unlocked: owned_ids.has(item.id) }));
    medals.sort((a, b) => members.indexOf(a.member) - members.indexOf(b.member));
    if (members.every(member => medals.some(item => item.member === member && item.unlocked))) {
        medals.push({ id: "hidden_potetang", name: "안산치카라 포테땅", unlocked: true, days: 0 });
    }
    return { ...data, today: today(), attendance_dates: history.data.map(item => item.day), titles: [...titles.map(title => ({ ...title, unlocked: data.attendance_total >= title.days })), ...medals] };
}
async function claim(id) {
    const { data, error } = await supabase.rpc("claim_daily_attendance", { p_player_id: String(id) });
    if (error) throw error;
    return { claimed: data, features: await get_features(id) };
}
async function update(id, body) {
    const patch = {};
    if (Object.hasOwn(body, "status_message")) {
        if (typeof body.status_message !== "string" || [...body.status_message].length > 40 || /[\u0000-\u001f\u007f]/.test(body.status_message)) fail("상태 메시지는 40자 이내로 입력해주세요.");
        if (blocked_status(body.status_message)) fail("부적절한 표현이 포함되어 있습니다.");
        patch.status_message = body.status_message.trim();
    }
    if (Object.hasOwn(body, "equipped_title")) {
        const data = await get_features(id);
        if (body.equipped_title !== null && !data.titles.some(title => title.id === body.equipped_title && title.unlocked)) fail("획득하지 않은 칭호입니다.");
        patch.equipped_title = body.equipped_title;
    }
    if (Object.keys(patch).length) {
        const { error } = await supabase.from("players").update(patch).eq("id", id);
        if (error) throw error;
    }
    return get_features(id);
}
async function public_profile(id) {
    const data = await get_features(id);
    return { status_message: data.status_message, title: data.titles.find(title => title.id === data.equipped_title && title.unlocked)?.name || null };
}
module.exports = { get_features, claim, update, public_profile };
