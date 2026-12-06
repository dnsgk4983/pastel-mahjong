// Center-rail geometry measured from the transparent frame PNGs.
const geometry = {
    frame_mashiro: [-0.28, 5.8, 3.84, 4.82, 4.03],
    frame_shibuki: [0.86, 5.07, 3.15, 4.3, 3.15],
    frame_hiyori: [0.71, 5.32, 3.39, 4.16, 3.39],
    frame_hina: [0.81, 4.64, 3.3, 4.26, 3.3],
    frame_huya: [-0.17, 5.5, 3.74, 3.93, 3.74],
    frame_lize: [-0.76, 4.59, 3.4, 3.99, 3.4],
    frame_mary: [-0.71, 5.03, 3.84, 5.03, 3.84],
    frame_nana: [-1.09, 8.49, 3.9, 5.3, 3.9],
    frame_rang: [-1.76, 6.54, 3.5, 5.32, 3.5],
    frame_riko: [-0.44, 4.48, 3.1, 5.07, 3.1],
    frame_tabi: [0.61, 4.84, 3.68, 6.0, 3.68],
    frame_yuni: [0.86, 4.88, 3.15, 4.5, 3.15],
    frame_rin: [1.12, 4.92, 2.63, 5.11, 3.01],
    frame_toa: [1.62, 4.24, 3.48, 5.56, 3.48],
};

export function get_frame_layout(source) {
    if (!source) return {};
    // The winter rail has a square opening at 9.6% of its canvas.
    // Expand the transparent canvas so that edge lands at 2.6% of the felt,
    // just outside the hands instead of running through them.
    if (/\/frame_[a-z]+_winter(?:[.-]|$)/i.test(source)) {
        return { "--frame_art_offset": "-8.66%", "--frame_felt_inset": ".8%", "--frame_felt_radius": "5%", "--frame_felt_fit": ".8%" };
    }
    if (/\/frame_[a-z]+_classic(?:[.-]|$)/i.test(source)) {
        // Classic rails flare around a different opening: their straight inner edge
        // reaches 6.75% of the artwork. With the enlarged PNG this sits outside
        // the board box. Fill beneath the rail without changing the rail or hands.
        return { "--frame_art_offset": "-8.66%", "--frame_felt_inset": "-1.7%", "--frame_felt_fit": "-1.7%", "--frame_felt_radius": "5%" };
    }
    const entry = Object.entries(geometry).find(([name]) => source.includes("/" + name + ".") || source.includes("/" + name + "-"));
    if (!entry) return {};
    const [, [offset, ...inside]] = entry;
    return {
        "--frame_art_offset": offset + "%",
        "--frame_felt_inset": inside.map((value) => value + "%").join(" ")
    };
}
