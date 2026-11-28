const suit_types = [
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

const suit_names = {
    man: "만",
    pin: "통",
    sou: "삭"
};

const honor_names = {
    east: "동",
    south: "남",
    west: "서",
    north: "북",
    white: "백",
    green: "발",
    red: "중"
};

export function get_tile_name(tile) {
    if (!tile) {
        return "뒤집힌 패";
    }

    if (suit_types.includes(tile.type)) {
        const prefix = tile.is_red ? "적" : "";

        return `${prefix}${tile.number}${suit_names[tile.type]}`;
    }

    return honor_names[tile.type] || "알 수 없는 패";
}

export function get_tile_order(tile) {
    const suit_index = suit_types.indexOf(tile.type);

    if (suit_index !== -1) {
        return suit_index * 9 + tile.number - 1;
    }

    const honor_index = honor_types.indexOf(tile.type);

    if (honor_index !== -1) {
        return 27 + honor_index;
    }

    return 99;
}

export function sort_tiles(tiles) {
    return [...tiles].sort((first, second) => {
        const difference =
            get_tile_order(first) -
            get_tile_order(second);

        if (difference !== 0) {
            return difference;
        }

        return Number(second.is_red) -
            Number(first.is_red);
    });
}

export function create_preview_tiles() {
    const tiles = [];

    for (const type of suit_types) {
        for (let number = 1; number <= 9; number++) {
            tiles.push({
                id: `${type}_${number}`,
                type: type,
                number: number,
                is_red: false
            });
        }
    }

    for (const type of honor_types) {
        tiles.push({
            id: type,
            type: type,
            number: null,
            is_red: false
        });
    }

    for (const type of suit_types) {
        tiles.push({
            id: `${type}_5_red`,
            type: type,
            number: 5,
            is_red: true
        });
    }

    return tiles;
}