// Uniform winter corrections measured against each member's default sprite.
// Hair/ear silhouettes differ by outfit; this is an on-screen asset fit, not a height chart.
const winter_scale = {
    hina: 1.026,
    hiyori: 1.035,
    huya: 1.005,
    lize: 1.019,
    mary: 1.010,
    mashiro: 1.030,
    nana: 1.007,
    rang: 1.022,
    riko: 1.007,
    rin: 0.979,
    shibuki: 1.015,
    tabi: 0.982,
    toa: 1.008,
    yuni: 1.059
};

export function lobby_actor_scale(source) {
    const file = source?.split(/[?#]/, 1)[0].split("/").pop();
    const member = file?.match(/^lobby_character_([a-z]+)_winter(?:-[\w-]+)?\.png$/i)?.[1]?.toLowerCase();
    return winter_scale[member] ?? 1;
}
