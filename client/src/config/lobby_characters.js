import { get_member_palette } from "./member_palettes";

const character_images = import.meta.glob(
    [
        "../assets/images/skin/default/*/lobby_character_*.png",
        "../assets/images/skin/default/*/loby_character_*.png",
        "!../assets/images/skin/default/*/*_2.png",
        "!../assets/images/skin/default/*/*_birthday.png"
    ],
    { eager: true, query: "?url", import: "default" }
);

const palettes = ["#dcd3f3", "#d3e6f5", "#f4d9e7"];
const member_order = ["yuni", "huya", "hina", "mashiro", "lize", "tabi", "shibuki", "rin", "nana", "riko", "toa", "rang", "hiyori", "mary"];
const member_names = { yuni: "아야츠노 유니", huya: "사키하네 후야", hina: "시라유키 히나", mashiro: "네네코 마시로", lize: "아카네 리제", tabi: "아라하시 타비", shibuki: "텐코 시부키", rin: "아오쿠모 린", nana: "하나코 나나", riko: "유즈하 리코", toa: "시즈키 토아", rang: "코가네 랑", hiyori: "하나요 히요리", mary: "토키노 메리" };
export const lobby_characters = member_order.flatMap((id, index) => {
    const directory = `../assets/images/skin/default/${id}`;
    // Only the unsuffixed original belongs to the classic rotation.
    const image = character_images[`${directory}/lobby_character_${id}.png`]
        || character_images[`${directory}/loby_character_${id}.png`];

    const palette = get_member_palette(id);

    return image ? [{
        id,
        name: member_names[id],
        image,
        color: palette?.pale || palettes[index % palettes.length],
        stage_color: palette?.accent
    }] : [];
});

if (!lobby_characters.length) {
    lobby_characters.push({ id: "preview", image: null, color: palettes[0] });
}
