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

const orphan_indices = [
    0, 8,
    9, 17,
    18, 26,
    27, 28, 29, 30, 31, 32, 33
];

function get_tile_index(tile) {
    const type_index = tile_types.indexOf(tile.type);

    if (type_index !== -1) {
        if (
            !Number.isInteger(tile.number) ||
            tile.number < 1 ||
            tile.number > 9
        ) {
            throw new Error("잘못된 수패입니다.");
        }

        return type_index * 9 + tile.number - 1;
    }

    const honor_index = honor_types.indexOf(tile.type);

    if (honor_index !== -1) {
        return 27 + honor_index;
    }

    throw new Error("잘못된 마작패입니다.");
}

function create_tile_from_index(index) {
    if (!Number.isInteger(index) || index < 0 || index > 33) {
        throw new Error("잘못된 마작패 인덱스입니다.");
    }

    if (index < 27) {
        return {
            type: tile_types[Math.floor(index / 9)],
            number: index % 9 + 1,
            is_red: false
        };
    }

    return {
        type: honor_types[index - 27],
        number: null,
        is_red: false
    };
}

function create_tile_counts(tiles) {
    const counts = Array(34).fill(0);

    for (const tile of tiles) {
        const index = get_tile_index(tile);

        counts[index] += 1;
    }

    return counts;
}

function is_valid_counts(counts) {
    return counts.every(
        (count) => count >= 0 && count <= 4
    );
}

function is_seven_pairs(counts) {
    return counts.filter(
        (count) => count === 2
    ).length === 7 &&
        counts.every(
            (count) => count === 0 || count === 2
        );
}

function is_thirteen_orphans(counts) {
    let pair_count = 0;

    for (let index = 0; index < 34; index++) {
        const count = counts[index];

        if (orphan_indices.includes(index)) {
            if (count === 0 || count > 2) {
                return false;
            }

            if (count === 2) {
                pair_count += 1;
            }
        } else if (count !== 0) {
            return false;
        }
    }

    return pair_count === 1;
}

function find_melds(counts, remaining_melds) {
    const index = counts.findIndex(
        (count) => count > 0
    );

    if (index === -1) {
        return remaining_melds === 0;
    }

    if (remaining_melds <= 0) {
        return false;
    }

    if (counts[index] >= 3) {
        counts[index] -= 3;

        const result = find_melds(
            counts,
            remaining_melds - 1
        );

        counts[index] += 3;

        if (result) {
            return true;
        }
    }

    const can_sequence =
        index < 27 &&
        index % 9 <= 6 &&
        counts[index + 1] > 0 &&
        counts[index + 2] > 0;

    if (can_sequence) {
        counts[index] -= 1;
        counts[index + 1] -= 1;
        counts[index + 2] -= 1;

        const result = find_melds(
            counts,
            remaining_melds - 1
        );

        counts[index] += 1;
        counts[index + 1] += 1;
        counts[index + 2] += 1;

        if (result) {
            return true;
        }
    }

    return false;
}

function is_standard_hand(counts, meld_count = 0) {
    const remaining_melds = 4 - meld_count;

    for (let index = 0; index < 34; index++) {
        if (counts[index] < 2) {
            continue;
        }

        counts[index] -= 2;

        const result = find_melds(
            counts,
            remaining_melds
        );

        counts[index] += 2;

        if (result) {
            return true;
        }
    }

    return false;
}

function get_agari_types(tiles, melds = []) {
    const meld_count = melds.length;

    if (meld_count > 4) {
        return [];
    }

    const expected_count = 14 - meld_count * 3;

    if (tiles.length !== expected_count) {
        return [];
    }

    const counts = create_tile_counts(tiles);

    const all_counts = create_tile_counts([
        ...tiles,
        ...melds.flatMap((meld) => meld.tiles)
    ]);

    if (!is_valid_counts(all_counts)) {
        return [];
    }

    const agari_types = [];

    if (is_standard_hand(counts, meld_count)) {
        agari_types.push("standard");
    }

    if (meld_count === 0) {
        if (is_seven_pairs(counts)) {
            agari_types.push("seven_pairs");
        }

        if (is_thirteen_orphans(counts)) {
            agari_types.push("thirteen_orphans");
        }
    }

    return agari_types;
}

function is_agari(tiles, melds = []) {
    return get_agari_types(
        tiles,
        melds
    ).length > 0;
}

function get_waiting_tiles(tiles, melds = []) {
    const expected_count = 13 - melds.length * 3;

    if (melds.length > 4 || tiles.length !== expected_count) {
        return [];
    }

    const counts = create_tile_counts([
        ...tiles,
        ...melds.flatMap((meld) => meld.tiles)
    ]);

    if (!is_valid_counts(counts)) {
        return [];
    }

    const waiting_tiles = [];

    for (let index = 0; index < 34; index++) {
        if (counts[index] >= 4) {
            continue;
        }

        const candidate = create_tile_from_index(index);

        if (is_agari([...tiles, candidate], melds)) {
            waiting_tiles.push(candidate);
        }
    }

    return waiting_tiles;
}

function is_tenpai(tiles, melds = []) {
    return get_waiting_tiles(
        tiles,
        melds
    ).length > 0;
}

module.exports = {
    get_tile_index,
    create_tile_from_index,
    create_tile_counts,
    is_standard_hand,
    is_seven_pairs,
    is_thirteen_orphans,
    get_agari_types,
    is_agari,
    get_waiting_tiles,
    is_tenpai
};