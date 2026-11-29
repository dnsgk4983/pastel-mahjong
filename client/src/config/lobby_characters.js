const character_images = import.meta.glob(
    ["../assets/images/skin/*/lobby_character_*.png", "../assets/images/skin/*/loby_character_*.png"],
    { eager: true, query: "?url", import: "default" }
);

const palettes = ["#dcd3f3", "#d3e6f5", "#f4d9e7"];
const member_order = ["yuni", "huya", "hina", "mashiro", "lize", "tabi", "shibuki", "rin", "nana", "riko"];
const entries = Object.entries(character_images).sort(([first], [second]) => first.localeCompare(second));

export const lobby_characters = member_order.flatMap((id, index) => {
    const matches = entries.filter(([path]) => path.split("/").at(-2) === id);
    const match = matches.find(([path]) => path.split("/").at(-1).startsWith("lobby_character_")) || matches[0];

    return match ? [{ id, image: match[1], color: palettes[index % palettes.length] }] : [];
});

if (!lobby_characters.length) {
    lobby_characters.push({ id: "preview", image: null, color: palettes[0] });
}
