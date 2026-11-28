import {
    get_tile_order
} from "./tile";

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

const orphan_indices = [
    0, 8,
    9, 17,
    18, 26,
    27, 28, 29, 30,
    31, 32, 33
];

export function create_tile_from_index(index) {
    if (
        !Number.isInteger(index) ||
        index < 0 ||
        index >= 34
    ) {
        return null;
    }

    if (index < 27) {
        return {
            type: suit_types[Math.floor(index / 9)],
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

export function create_tile_counts(tiles) {
    const counts = Array(34).fill(0);

    for (const tile of tiles) {
        if (!tile) {
            return null;
        }

        const index = get_tile_order(tile);

        if (
            !Number.isInteger(index) ||
            index < 0 ||
            index >= 34
        ) {
            return null;
        }

        counts[index]++;

        if (counts[index] > 4) {
            return null;
        }
    }

    return counts;
}

function get_tile_total(counts) {
    return counts.reduce(
        (total, count) => total + count,
        0
    );
}

function can_form_melds(
    counts,
    remaining_melds,
    cache
) {
    const cache_key = [
        remaining_melds,
        counts.join("")
    ].join("_");

    if (cache.has(cache_key)) {
        return cache.get(cache_key);
    }

    const first_index = counts.findIndex(
        (count) => count > 0
    );

    if (first_index === -1) {
        return remaining_melds === 0;
    }

    if (remaining_melds <= 0) {
        return false;
    }

    if (counts[first_index] >= 3) {
        counts[first_index] -= 3;

        const result = can_form_melds(
            counts,
            remaining_melds - 1,
            cache
        );

        counts[first_index] += 3;

        if (result) {
            cache.set(cache_key, true);

            return true;
        }
    }

    const can_form_sequence =
        first_index < 27 &&
        first_index % 9 <= 6 &&
        counts[first_index + 1] > 0 &&
        counts[first_index + 2] > 0;

    if (can_form_sequence) {
        counts[first_index]--;
        counts[first_index + 1]--;
        counts[first_index + 2]--;

        const result = can_form_melds(
            counts,
            remaining_melds - 1,
            cache
        );

        counts[first_index]++;
        counts[first_index + 1]++;
        counts[first_index + 2]++;

        if (result) {
            cache.set(cache_key, true);

            return true;
        }
    }

    cache.set(cache_key, false);

    return false;
}

export function is_standard_hand(
    counts,
    meld_count = 0
) {
    if (
        !counts ||
        !Number.isInteger(meld_count) ||
        meld_count < 0 ||
        meld_count > 4
    ) {
        return false;
    }

    const required_melds = 4 - meld_count;

    const required_tiles =
        required_melds * 3 + 2;

    if (
        get_tile_total(counts) !== required_tiles
    ) {
        return false;
    }

    const working_counts = [...counts];

    const cache = new Map();

    for (
        let index = 0;
        index < 34;
        index++
    ) {
        if (working_counts[index] < 2) {
            continue;
        }

        working_counts[index] -= 2;

        const result = can_form_melds(
            working_counts,
            required_melds,
            cache
        );

        working_counts[index] += 2;

        if (result) {
            return true;
        }
    }

    return false;
}

export function is_seven_pairs(counts) {
    if (
        !counts ||
        get_tile_total(counts) !== 14
    ) {
        return false;
    }

    const pair_count = counts.filter(
        (count) => count === 2
    ).length;

    return (
        pair_count === 7 &&
        counts.every(
            (count) => count === 0 || count === 2
        )
    );
}

export function is_thirteen_orphans(counts) {
    if (
        !counts ||
        get_tile_total(counts) !== 14
    ) {
        return false;
    }

    const has_all_orphans =
        orphan_indices.every(
            (index) => counts[index] >= 1
        );

    if (!has_all_orphans) {
        return false;
    }

    const pair_count = orphan_indices.filter(
        (index) => counts[index] === 2
    ).length;

    const has_invalid_tile = counts.some(
        (count, index) =>
            count > 0 &&
            !orphan_indices.includes(index)
    );

    return (
        pair_count === 1 &&
        !has_invalid_tile
    );
}

export function get_agari_types(
    tiles,
    melds = []
) {
    const meld_count = melds.length;

    if (meld_count > 4) {
        return [];
    }

    const counts = create_tile_counts(tiles);

    const owned_tiles = [
        ...tiles,
        ...melds.flatMap(
            (meld) => meld.tiles
        )
    ];

    if (
        !counts ||
        !create_tile_counts(owned_tiles)
    ) {
        return [];
    }

    const agari_types = [];

    if (
        is_standard_hand(
            counts,
            meld_count
        )
    ) {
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

export function is_agari(
    tiles,
    melds = []
) {
    return (
        get_agari_types(
            tiles,
            melds
        ).length > 0
    );
}

export function get_waiting_tiles(
    tiles,
    melds = []
) {
    if (melds.length > 4) {
        return [];
    }

    const required_tiles =
        (4 - melds.length) * 3 + 1;

    if (tiles.length !== required_tiles) {
        return [];
    }

    const owned_tiles = [
        ...tiles,
        ...melds.flatMap(
            (meld) => meld.tiles
        )
    ];

    const owned_counts =
        create_tile_counts(owned_tiles);

    if (!owned_counts) {
        return [];
    }

    const waiting_tiles = [];

    for (
        let index = 0;
        index < 34;
        index++
    ) {
        if (owned_counts[index] >= 4) {
            continue;
        }

        const candidate =
            create_tile_from_index(index);

        const completed_hand = [
            ...tiles,
            candidate
        ];

        if (
            is_agari(
                completed_hand,
                melds
            )
        ) {
            waiting_tiles.push(candidate);
        }
    }

    return waiting_tiles;
}

export function is_tenpai(
    tiles,
    melds = []
) {
    return (
        get_waiting_tiles(
            tiles,
            melds
        ).length > 0
    );
}

export function is_closed_hand(player) {
    return (player.melds || []).every(
        (meld) => meld.type === "ankan"
    );
}

export function get_riichi_candidates(
    game,
    player_index = 0
) {
    if (
        game.status !== "playing" ||
        game.turn_phase !== "discard" ||
        game.current_player_index !== player_index
    ) {
        return [];
    }

    const player = game.players[player_index];

    if (
        !player ||
        player.is_riichi ||
        player.score < 1000 ||
        !player.drawn_tile ||
        !is_closed_hand(player) ||
        game.live_wall.length < 4
    ) {
        return [];
    }

    const melds = player.melds || [];

    const available_tiles = [
        ...player.hand,
        player.drawn_tile
    ];

    const candidates = [];

    const waiting_cache = new Map();

    for (const tile of available_tiles) {
        const tile_index = get_tile_order(tile);

        const forbidden_indices =
            player.forbidden_discard_indices || [];

        if (
            forbidden_indices.includes(tile_index)
        ) {
            continue;
        }

        let waiting_tiles =
            waiting_cache.get(tile_index);

        if (!waiting_cache.has(tile_index)) {
            const remaining_tiles =
                available_tiles.filter(
                    (current_tile) =>
                        current_tile.id !== tile.id
                );

            waiting_tiles = get_waiting_tiles(
                remaining_tiles,
                melds
            );

            waiting_cache.set(
                tile_index,
                waiting_tiles
            );
        }

        if (waiting_tiles.length === 0) {
            continue;
        }

        candidates.push({
            type: "riichi",
            tile_id: tile.id,
            tile_ids: [tile.id],
            tile: tile,
            tiles: [tile],
            waiting_tiles: waiting_tiles
        });
    }

    return candidates;
}

export function can_riichi(
    game,
    player_index = 0
) {
    return (
        get_riichi_candidates(
            game,
            player_index
        ).length > 0
    );
}

export function get_tenpai_information(player) {
    const melds = player.melds || [];

    const waiting_tiles = get_waiting_tiles(
        player.hand,
        melds
    );

    return {
        is_tenpai: waiting_tiles.length > 0,
        waiting_tiles: waiting_tiles,
        waiting_type_count: waiting_tiles.length,
        is_closed: is_closed_hand(player)
    };
}