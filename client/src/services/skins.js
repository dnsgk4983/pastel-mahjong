import { get_player, get_token, request } from "./auth";
import { useSyncExternalStore } from "react";

export const skin_categories = [
    { id: "profile", name: "프로필", symbol: "✦" },
    { id: "table", name: "마작판", symbol: "東" },
    { id: "tile_back", name: "패 뒷면", symbol: "◇" }
];

const palettes = [
    { id: "default", name: "파스텔", color: "#c5b6e1", surface: "#746b94", edge: "#9685b8", symbol: "✦", owned: true },
    { id: "sakura", name: "벚꽃", color: "#edb9ce", surface: "#98677e", edge: "#b97c99", symbol: "❀", owned: true },
    { id: "mint", name: "민트", color: "#b5ded4", surface: "#527e78", edge: "#76a99c", symbol: "✧", owned: false }
];

const base_catalog = skin_categories.flatMap((category) => palettes.map((palette) => ({
    ...palette,
    category: category.id,
    id: `${category.id}_${palette.id}`
})));

let inventory = null;
let owner = null;
let revision = 0;
const listeners = new Set();
let queue = Promise.resolve();

function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

export function use_skin_revision() {
    return useSyncExternalStore(subscribe, () => revision);
}

function current_inventory() {
    return owner === get_player()?.id ? inventory : null;
}

export function get_rewards() {
    const state = current_inventory();
    return { balance: state?.balance ?? get_player()?.balance ?? 0, owned: state?.owned_skins.map((item) => item.skin_id) ?? [], ready: Boolean(state) };
}

export const skin_catalog = base_catalog.map((skin) => ({
    ...skin,
    get owned() {
        return get_rewards().owned.includes(skin.id);
    }
}));

function serial(action) {
    const token = get_token();
    const player_id = get_player()?.id;
    const task = queue.then(async () => {
        if (!token || token !== get_token() || player_id !== get_player()?.id) {
            throw new Error("다시 로그인해주세요.");
        }
        return action(token, player_id);
    });
    queue = task.catch(() => {});
    return task;
}

async function refresh(token, player_id) {
    const result = await request("", undefined, true, "skins");
    if (token !== get_token() || player_id !== get_player()?.id) {
        throw new Error("계정이 변경되었습니다.");
    }
    inventory = result;
    owner = player_id;
    revision += 1;
    listeners.forEach((listener) => listener());
    return result;
}

export function refresh_skins() {
    return serial(refresh);
}

export function draw_skins(count, request_id) {
    return serial(async (token, player_id) => {
        const result = await request("draw", { draw_count: count, request_id }, true, "gacha");
        await refresh(token, player_id);
        return result.results.map((item) => ({
            skin: skin_catalog.find((skin) => skin.id === item.skin_id) || { ...item, id: item.skin_id, color: "#c5b6e1", surface: "#746b94", symbol: "✦" },
            duplicate: item.is_duplicate
        }));
    });
}

export function get_equipped_skins() {
    const state = current_inventory();
    return Object.fromEntries(skin_categories.map(({ id }) => [id, skin_catalog.find((skin) => skin.id === state?.equipped_skins.find((item) => item.category === id)?.skin_id) || skin_catalog.find((skin) => skin.id === `${id}_default`)]));
}

export function equip_skin(skin_id) {
    return serial(async (token, player_id) => {
        await request("equip", { skin_id }, true, "skins");
        await refresh(token, player_id);
        return get_equipped_skins();
    });
}
