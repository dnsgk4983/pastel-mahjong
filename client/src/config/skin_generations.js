export const skin_generations = [
    { name: "에버리스", members: ["yuni", "huya"] },
    { name: "유니버스", members: ["hina", "mashiro", "lize", "tabi"] },
    { name: "클리셰", members: ["shibuki", "rin", "nana", "riko"] },
    { name: "4기생", members: ["toa", "rang", "hiyori", "mary"] }
];

export function group_skins(items) {
    const member_ids = new Set(skin_generations.flatMap((group) => group.members));
    const member_id = (skin) => (skin.skin_id || skin.id).slice(skin.category.length + 1);
    const groups = skin_generations.map((group) => ({
        name: group.name,
        items: group.members.flatMap((member) => items.filter((skin) => member_id(skin) === member))
    }));
    const basic = items.filter((skin) => !member_ids.has(member_id(skin)));

    if (basic.length) {
        groups.push({ name: "기본 스킨", items: basic });
    }

    return groups.filter((group) => group.items.length);
}

export function skin_display_name(skin) {
    return (skin.skin_id || skin.id).endsWith("_huya") ? "사키하네 후야" : skin.name;
}
