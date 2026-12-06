export const skin_generations = [
    { name: "에버리스", members: ["yuni", "huya"] },
    { name: "유니버스", members: ["hina", "mashiro", "lize", "tabi"] },
    { name: "클리셰", members: ["shibuki", "rin", "nana", "riko"] },
    { name: "4기생", members: ["toa", "rang", "hiyori", "mary"] }
];

const member_positions = new Map(skin_generations.flatMap((group) => group.members).map((id, position) => [id, position]));

export function group_skins(items) {
    const member_id = (skin) => skin.member || (skin.skin_id || skin.id).slice(skin.category.length + 1);
    const seasonal = items.filter((skin) => skin.season === "christmas_2026");
    const regular = items.filter((skin) => skin.season !== "christmas_2026");
    const groups = skin_generations.map((group) => ({
        name: group.name,
        items: group.members.flatMap((member) => regular.filter((skin) => member_id(skin) === member))
    }));
    const basic = regular.filter((skin) => !member_positions.has(member_id(skin)));

    if (basic.length) {
        groups.push({ name: "기본 스킨", items: basic });
    }

    if (seasonal.length) {
        const position = (skin) => member_positions.get(member_id(skin)) ?? member_positions.size;
        seasonal.sort((first, second) => position(first) - position(second));
        groups.push({ name: "크리스마스", items: seasonal });
    }
    return groups.filter((group) => group.items.length);
}

export function skin_display_name(skin) {
    if (skin.season) return skin.name;
    return (skin.skin_id || skin.id).endsWith("_huya") ? "사키하네 후야" : skin.name;
}
