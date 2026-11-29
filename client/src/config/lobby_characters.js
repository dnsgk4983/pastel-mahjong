const character_images = import.meta.glob(
    ["../assets/images/skins/*/lobby_character_*.png", "../assets/images/skins/*/loby_character_*.png"],
    { eager: true, query: "?url", import: "default" }
);

const palettes = ["#dcd3f3", "#d3e6f5", "#f4d9e7"];

export const lobby_characters = Object.entries(character_images)
    .filter(([path]) => ["yuni", "huya", "hina", "mashiro", "lize", "tabi", "shibuki", "rin", "nana", "riko"].includes(path.split("/").at(-2)))
    .sort(([first], [second]) => first.localeCompare(second))
    .map(([path, image], index) => ({
        id: path.split("/").at(-2),
        image,
        color: palettes[index % palettes.length]
    }));

if (!lobby_characters.length) {
    lobby_characters.push({
        id: "preview",
        image: null,
        color: palettes[0]
    });
}
