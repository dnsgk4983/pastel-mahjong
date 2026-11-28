const character_images = import.meta.glob(
    "../assets/images/characters/lobby/*.png",
    { eager: true, query: "?url", import: "default" }
);

const palettes = ["#dcd3f3", "#d3e6f5", "#f4d9e7"];

export const lobby_characters = Object.entries(character_images)
    .sort(([first], [second]) => first.localeCompare(second))
    .map(([path, image], index) => ({
        id: path,
        image,
        color: palettes[index % palettes.length]
    }));

if (!lobby_characters.length) {
    palettes.forEach((color, index) => {
        lobby_characters.push({
            id: `preview_${index}`,
            image: null,
            color
        });
    });
}
