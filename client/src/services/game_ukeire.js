import {
    get_tile_order
} from "./tile";

import {
    calculate_shanten
} from "./game_shanten";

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

function create_analysis_tile(index) {
    if (index < 27) {
        return {
            id: `analysis_${index}`,
            type: suit_types[Math.floor(index / 9)],
            number: index % 9 + 1,
            is_red: false
        };
    }

    return {
        id: `analysis_${index}`,
        type: honor_types[index - 27],
        number: null,
        is_red: false
    };
}

function create_visible_counts(
    game,
    player_index
) {
    const counts = Array(34).fill(0);
    const counted_ids = new Set();

    function add_tile(tile) {
        if (!tile) {
            return;
        }

        if (counted_ids.has(tile.id)) {
            return;
        }

        const index = get_tile_order(tile);

        if (index < 0 || index >= 34) {
            return;
        }

        counted_ids.add(tile.id);

        counts[index] += 1;
    }

    const player = game.players[player_index];

    for (const tile of player.hand) {
        add_tile(tile);
    }

    add_tile(player.drawn_tile);

    for (const current_player of game.players) {
        for (const discard of current_player.discards) {
            if (!discard.is_called) {
                add_tile(discard.tile);
            }
        }

        for (const meld of current_player.melds) {
            for (const tile of meld.tiles) {
                add_tile(tile);
            }
        }
    }

    for (const tile of game.dora_indicators) {
        add_tile(tile);
    }

    return counts;
}

export function get_visible_tile_counts(
    game,
    player_index
) {
    return create_visible_counts(
        game,
        player_index
    );
}

export function get_effective_tiles(
    tiles,
    melds = [],
    visible_counts = null
) {
    const current_shanten = calculate_shanten(
        tiles,
        melds
    );

    const effective_tiles = [];

    if (current_shanten < 0) {
        return {
            shanten: current_shanten,
            effective_tiles: effective_tiles,
            effective_tile_count: 0,
            ukeire: 0
        };
    }

    const owned_counts = Array(34).fill(0);

    for (const tile of tiles) {
        const index = get_tile_order(tile);

        if (index >= 0 && index < 34) {
            owned_counts[index] += 1;
        }
    }

    for (const meld of melds) {
        for (const tile of meld.tiles) {
            const index = get_tile_order(tile);

            if (index >= 0 && index < 34) {
                owned_counts[index] += 1;
            }
        }
    }

    for (let index = 0; index < 34; index += 1) {
        const visible_count = Math.max(
            owned_counts[index],
            visible_counts?.[index] || 0
        );

        const remaining_count = Math.max(
            0,
            4 - visible_count
        );

        if (remaining_count === 0) {
            continue;
        }

        const tile = create_analysis_tile(index);

        const next_shanten = calculate_shanten(
            [
                ...tiles,
                tile
            ],
            melds
        );

        if (next_shanten >= current_shanten) {
            continue;
        }

        effective_tiles.push({
            tile: tile,
            tile_index: index,
            remaining_count: remaining_count,
            next_shanten: next_shanten,
            improvement:
                current_shanten - next_shanten
        });
    }

    const ukeire = effective_tiles.reduce(
        (total, information) =>
            total + information.remaining_count,
        0
    );

    return {
        shanten: current_shanten,
        effective_tiles: effective_tiles,
        effective_tile_count: effective_tiles.length,
        ukeire: ukeire
    };
}

export function get_discard_efficiency(
    game,
    player_index
) {
    const player = game.players[player_index];

    if (!player) {
        return [];
    }

    const available_tiles = [
        ...player.hand
    ];

    if (player.drawn_tile) {
        available_tiles.push(
            player.drawn_tile
        );
    }

    const visible_counts = create_visible_counts(
        game,
        player_index
    );

    const forbidden_indices =
        player.forbidden_discard_indices || [];

    const results = [];

    const analysis_cache = new Map();

    for (const tile of available_tiles) {
        const tile_index = get_tile_order(tile);

        if (
            player.is_riichi &&
            player.drawn_tile?.id !== tile.id
        ) {
            continue;
        }

        if (forbidden_indices.includes(tile_index)) {
            continue;
        }

        let information =
            analysis_cache.get(tile_index);

        if (!information) {
            const next_tiles = available_tiles.filter(
                (current_tile) =>
                    current_tile.id !== tile.id
            );

            information = get_effective_tiles(
                next_tiles,
                player.melds,
                visible_counts
            );

            analysis_cache.set(
                tile_index,
                information
            );
        }

        results.push({
            tile: tile,
            tile_id: tile.id,
            tile_index: tile_index,
            shanten: information.shanten,
            ukeire: information.ukeire,
            effective_tiles:
                information.effective_tiles,
            effective_tile_count:
                information.effective_tile_count
        });
    }

    return results.sort(
        (first, second) => {
            if (first.shanten !== second.shanten) {
                return first.shanten - second.shanten;
            }

            if (first.ukeire !== second.ukeire) {
                return second.ukeire - first.ukeire;
            }

            return (
                second.effective_tile_count -
                first.effective_tile_count
            );
        }
    );
}

export function get_best_discard(
    game,
    player_index
) {
    const results = get_discard_efficiency(
        game,
        player_index
    );

    return results[0] || null;
}