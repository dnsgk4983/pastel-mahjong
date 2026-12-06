const declaration_voice_groups = {
    chi: [["call_nana_chi"]],
    pon: [["call_rize_pon"], ["call_nana_pon"]],
    daiminkan: [["call_nana_kan"]],
    ankan: [["call_nana_ankan"]],
    kakan: [["call_nana_kan"]],
    kan: [["call_nana_kan"]],
    riichi: [["call_rize_riichi_1", "call_rize_riichi_2"], ["call_mashiro_riichi"], ["call_nana_riichi"]],
    ron: [["call_rize_ron"], ["call_mashiro_ron"], ["call_nana_ron"]],
    tsumo: [["call_nana_tsumo"]]
};

export function choose_declaration_voice(type, resolve, random = Math.random) {
    const groups = (declaration_voice_groups[type] ?? [])
        .map((group) => group.map(resolve).filter(Boolean))
        .filter((group) => group.length);
    if (!groups.length) return null;

    const member = groups[Math.floor(random() * groups.length)];
    return member[Math.floor(random() * member.length)];
}
