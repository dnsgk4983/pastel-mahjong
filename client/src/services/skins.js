import { get_player, get_token, request } from "./auth";
import { useSyncExternalStore } from "react";
import { lobby_characters } from "../config/lobby_characters";

export const skin_categories = [
    { id: "profile", name: "프로필", symbol: "✦" },
    { id: "table", name: "프레임", symbol: "東" },
    { id: "tile_back", name: "패 뒷면", symbol: "◇" }
];

const palettes = [
    { id: "default", name: "파스텔", color: "#b9cbed", surface: "#425d85", edge: "#7894c0", symbol: "✦", owned: true },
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

const images = import.meta.glob("../assets/images/skin/**/*.{png,jpg,jpeg,webp}", {
    eager: true,
    query: "?url",
    import: "default"
});

export function get_skin_image(path) {
    if (!path) return null;
    const relative = path.replace(/^\/+/, "").replace(/^skins\//, "skin/")
        .replace(/^(skin\/winter\/profile_[a-z]+_winter)_medallion\.png$/i, "$1.png");
    const winter_key = `../assets/images/${relative}`;
    const match = /^skin\/(default\/)?([^/]+)\/([^/]+)$/.exec(relative);
    if (!match || match[2] === "winter" || match[2] === "default") return images[winter_key] || null;

    const [, group, member, requested_name] = match;
    const directory = `../assets/images/skin/default/${member}`;
    const path_for = (name) => images[`${directory}/${name}`];
    // Old Shibuki catalog paths still resolve to the updated default portrait.
    if (member === "shibuki" && requested_name === "profile_shibuki_classic.png") {
        return path_for("profile_shibuki.png") || null;
    }
    if (!group && requested_name === `profile_${member}_classic.png`) {
        const legacy = path_for(`legacy/${requested_name}`);
        if (legacy) return legacy;
    }
    if (requested_name === `profile_${member}_2.png`) {
        return path_for(`profile_${member}.png`) || null;
    }
    if (requested_name === `frame_${member}.png`) {
        return path_for(`frame_${member}_classic.png`) || path_for(requested_name) || null;
    }
    return path_for(requested_name) || (requested_name === `profile_${member}.png` ? path_for(`profile_${member}_classic.png`) : null) || null;
}

function winter_profile_identity(skin) {
    if (skin.category !== "profile") return {};
    const matched = /^christmas_profile_([a-z]+)$/.exec(skin.id);
    const member = matched?.[1];
    if (!member || !lobby_characters.some((character) => character.id === member)) return {};
    const expected_path = `skin/winter/profile_${member}_winter`;
    if (skin.image_path !== expected_path + ".png" && skin.image_path !== expected_path + "_medallion.png") return {};
    return { member, season: "christmas_2026" };
}

function normalize_skin(skin) {
    return {
        color: "#c5b6e1",
        surface: "#746b94",
        edge: "#a79ac8",
        symbol: "✦",
        ...base_catalog.find((item) => item.id === skin.id),
        ...skin,
        ...winter_profile_identity(skin),
        image: get_skin_image(skin.image_path),
        get owned() {
            return get_rewards().owned.includes(skin.id);
        }
    };
}

export const skin_catalog = base_catalog.map(normalize_skin);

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
    skin_catalog.splice(0, skin_catalog.length, ...result.skins.map(normalize_skin));
    revision += 1;
    listeners.forEach((listener) => listener());
    return result;
}

export function refresh_skins() {
    return serial(refresh);
}

export function get_gacha_rates(category) {
    return serial(async () => {
        const result = await request(`rates?category=${encodeURIComponent(category)}`, undefined, true, "gacha");
        return {
            ...result,
            items: result.items.map((item) => ({ ...item, image: get_skin_image(item.image_path) }))
        };
    });
}

export function draw_skins(count, request_id, category, pool = "standard") {
    return serial(async (token, player_id) => {
        const result = await request(pool === "winter" ? "christmas" : "draw", { draw_count: count, request_id, category }, true, "gacha");
        if (token !== get_token() || player_id !== get_player()?.id) {
            throw new Error("계정이 변경되었습니다.");
        }
        if (current_inventory()) {
            inventory.balance = result.balance;
            const owned = new Set(inventory.owned_skins.map((item) => item.skin_id));
            for (const item of result.results) {
                if (!owned.has(item.skin_id)) {
                    inventory.owned_skins.push({ skin_id: item.skin_id });
                    owned.add(item.skin_id);
                }
            }
            revision += 1;
            listeners.forEach((listener) => listener());
        }
        return result.results.map((item) => ({
            skin: skin_catalog.find((skin) => skin.id === item.skin_id) || normalize_skin({ ...item, id: item.skin_id }),
            duplicate: item.is_duplicate,
            refund: item.refund
        }));
    });
}

export function get_equipped_skins() {
    const state = current_inventory();
    return Object.fromEntries(skin_categories.map(({ id }) => {
        const default_id = `${id}_default`;
        const equipped_id = state?.equipped_skins?.find((item) => item.category === id)?.skin_id;
        return [
            id,
            skin_catalog.find((skin) => skin.id === equipped_id)
                || skin_catalog.find((skin) => skin.id === default_id)
                || normalize_skin(base_catalog.find((skin) => skin.id === default_id) || { id: default_id, category: id })
        ];
    }));
}

const portrait_aliases = { ayatsunoyuni: "yuni", sakihanehuya: "huya", "후야": "huya", "유니": "yuni", "메리": "mary" };

export function resolve_profile_member(...values) {
    const normalize = (value) => String(value ?? "").toLowerCase().replace(/[\s_-]+/g, "");
    for (const value of values) {
        const id = normalize(value);
        const member = lobby_characters.find((entry) => normalize(entry.id) === id || normalize(entry.name) === id || entry.id === portrait_aliases[id]);
        if (member) return member;
    }
    return null;
}

export function get_member_profile(member) {
    if (!member) return null;
    const image_path = `skin/${member.id}/profile_${member.id}.png`;
    const image = get_skin_image(image_path);
    return image ? { member: member.id, name: member.name, image_path, image, composed_portrait: true } : null;
}

export function get_display_profile(player, equipped = get_equipped_skins().profile) {
    if (equipped?.image && equipped.id !== "profile_default") return equipped;
    const fallback = get_member_profile(resolve_profile_member(player?.oshi?.id, player?.oshi_id, player?.oshi?.name, player?.oshi_name));
    return fallback ?? equipped ?? null;
}

export function equip_skin(skin_id) {
    return serial(async (token, player_id) => {
        await request("equip", { skin_id }, true, "skins");
        const result = await refresh(token, player_id);
        const category = skin_catalog.find((skin) => skin.id === skin_id)?.category;
        if (!category || !result.equipped_skins.some((item) => item.category === category && item.skin_id === skin_id)) {
            throw new Error("장착 정보를 확인하지 못했습니다. 다시 시도해주세요.");
        }
        return get_equipped_skins();
    });
}
