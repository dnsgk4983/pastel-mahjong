export const cutin_palettes = {
    yuni: ["#665b96", "#aaa6df", "#e9e4ff"],
    huya: ["#51306c", "#9564b7", "#e7c9ff"],
    hina: ["#533442", "#a75d70", "#f5d9df"],
    mashiro: ["#414653", "#858b9c", "#e6e8f0"],
    lize: ["#652c40", "#ad4c60", "#ffc9d1"],
    tabi: ["#365b80", "#79b1d6", "#d9f2ff"],
    shibuki: ["#634579", "#ad88cf", "#f3d4ef"],
    rin: ["#304b89", "#7299dc", "#dceaff"],
    nana: ["#71384f", "#c76e91", "#ffd0e1"],
    riko: ["#376b63", "#83bda4", "#dcf6df"],
    toa: ["#50376f", "#a477e8", "#e9d7ff"],
    rang: ["#756039", "#c6a36a", "#fff0c7"],
    hiyori: ["#79516a", "#d99ab9", "#ffc4dd"],
    mary: ["#78604d", "#c9a78c", "#fff0df"]
};

// Stage accents belong to the member, not to their current outfit.
const stage_overrides = { shibuki: "#C9B5FF" };

export function get_member_palette(id) {
    if (!Object.hasOwn(cutin_palettes, id)) return null;
    const [dark, medium, pale] = cutin_palettes[id];
    return { dark, medium, pale, accent: stage_overrides[id] || medium };
}

export function get_skin_member_palette(skin) {
    const path = String(skin?.image_path || "").toLowerCase();
    const member = /(?:^|\/)skin\/([a-z]+)\//.exec(path)?.[1];
    if (member && get_member_palette(member)) {
        return get_member_palette(member);
    }
    const tokens = String(skin?.skin_id || skin?.id || "").toLowerCase().split("_");
    const id = tokens.find((token) => Object.hasOwn(cutin_palettes, token));
    return id ? get_member_palette(id) : null;
}
