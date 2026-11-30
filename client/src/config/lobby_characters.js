const character_images = import.meta.glob(
    ["../assets/images/skin/*/lobby_character_*.png", "../assets/images/skin/*/loby_character_*.png"],
    { eager: true, query: "?url", import: "default" }
);

const palettes = ["#dcd3f3", "#d3e6f5", "#f4d9e7"];
const member_order = ["yuni", "huya", "hina", "mashiro", "lize", "tabi", "shibuki", "rin", "nana", "riko", "toa", "rang", "hiyori", "mary"];
const member_names = { yuni: "아야츠노 유니", huya: "후야", hina: "시라유키 히나", mashiro: "네네코 마시로", lize: "아카네 리제", tabi: "아라하시 타비", shibuki: "텐코 시부키", rin: "아오쿠모 린", nana: "하나코 나나", riko: "유즈하 리코", toa: "시즈키 토아", rang: "코가네 랑", hiyori: "하나요 히요리", mary: "토키노 메리" };
const entries = Object.entries(character_images).sort(([first], [second]) => first.localeCompare(second));

export const lobby_characters = member_order.flatMap((id, index) => {
    const matches = entries.filter(([path]) => path.split("/").at(-2) === id);
    const match = matches.find(([path]) => path.split("/").at(-1).startsWith("lobby_character_")) || matches[0];

    return match ? [{ id, name: member_names[id], image: match[1], color: palettes[index % palettes.length] }] : [];
});

if (!lobby_characters.length) {
    lobby_characters.push({ id: "preview", image: null, color: palettes[0] });
}
