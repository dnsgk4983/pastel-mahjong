import { get_skin_image } from "../services/skins";

const members = Object.entries({
    yuni: "아야츠노 유니", huya: "사키하네 후야", hina: "시라유키 히나", mashiro: "네네코 마시로",
    lize: "아카네 리제", tabi: "아라하시 타비", shibuki: "텐코 시부키", rin: "아오쿠모 린",
    nana: "하나코 나나", riko: "유즈하 리코", toa: "시즈키 토아", rang: "코가네 랑",
    hiyori: "하나요 히요리", mary: "토키노 메리"
});

const formats = { profile: "profile", table: "frame", tile_back: "tile_back" };

// Previews do not represent grants or available members.
export const winter_samples = members.flatMap(([member, name]) => {
    const items = Object.entries(formats).map(([category, prefix]) => {
        const image_path = `skin/winter/${prefix}_${member}_winter.png`;
        const id = `christmas_${category}_${member}`;
        const image = get_skin_image(image_path);
        return { id, skin_id: id, member, category, name: `${name} · 크리스마스`, image_path, image, season: "christmas_2026" };
    });
    return items.every((item) => item.image) ? items : [];
});
