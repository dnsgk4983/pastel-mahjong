const { randomInt } = require("node:crypto");

const tile_types = [
    "man",
    "pin",
    "sou"
];

const honor_types = [
    "east",
    "south",
    "west",
    "north",
    "white",
    "green",
    "red"
];

function create_tiles(use_red_dora = true) {
    const tiles = [];

    let tile_id = 0;

    for (const type of tile_types) {
        for (let number = 1; number <= 9; number++) {
            for (let copy = 0; copy < 4; copy++) {
                tiles.push({
                    id: tile_id++,
                    type: type,
                    number: number,
                    is_red: use_red_dora && number === 5 && copy === 0
                });
            }
        }
    }

    for (const type of honor_types) {
        for (let copy = 0; copy < 4; copy++) {
            tiles.push({
                id: tile_id++,
                type: type,
                number: null,
                is_red: false
            });
        }
    }

    return tiles;
}

function shuffle_tiles(tiles) {
    const shuffled_tiles = [...tiles];

    for (let index = shuffled_tiles.length - 1; index > 0; index--) {
        const random_index = randomInt(index + 1);

        [
            shuffled_tiles[index],
            shuffled_tiles[random_index]
        ] = [
            shuffled_tiles[random_index],
            shuffled_tiles[index]
        ];
    }

    return shuffled_tiles;
}

function create_wall(use_red_dora = true) {
    const tiles = shuffle_tiles(create_tiles(use_red_dora));

    const dead_wall = tiles.splice(-14);

    return {
        live_wall: tiles,
        dead_wall: dead_wall
    };
}

module.exports = {
    create_tiles,
    shuffle_tiles,
    create_wall
};