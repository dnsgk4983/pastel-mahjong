import {
    get_tile_order
} from "./tile";

import {
    get_discard_efficiency
} from "./game_ukeire";

import {
    get_dora_index
} from "./game_dora";

function get_tile_value(game, tile) {
    const tile_index = get_tile_order(tile);

    let value = 0;

    if (tile.is_red) {
        value += 10;
    }

    for (const indicator of game.dora_indicators || []) {
        const dora_index = get_dora_index(indicator);

        if (tile_index === dora_index) {
            value += 8;
        }
    }

    if (tile_index < 27) {
        value += Math.min(
            tile.number - 1,
            9 - tile.number
        );
    }

    return value;
}

export function get_ai_discard_candidates(
    game,
    player_index
) {
    const player = game.players[player_index];

    if (
        !player ||
        game.status !== "playing" ||
        game.turn_phase !== "discard" ||
        game.current_player_index !== player_index
    ) {
        return [];
    }

    const candidates = get_discard_efficiency(
        game,
        player_index
    );

    return candidates.map(
        (candidate) => ({
            ...candidate,
            tile_value: get_tile_value(
                game,
                candidate.tile
            )
        })
    ).sort(
        (first, second) => {
            if (first.shanten !== second.shanten) {
                return first.shanten - second.shanten;
            }

            if (first.ukeire !== second.ukeire) {
                return second.ukeire - first.ukeire;
            }

            if (first.tile_value !== second.tile_value) {
                return first.tile_value - second.tile_value;
            }

            if (
                first.effective_tile_count !==
                second.effective_tile_count
            ) {
                return (
                    second.effective_tile_count -
                    first.effective_tile_count
                );
            }

            return first.tile_index - second.tile_index;
        }
    );
}

export function get_ai_discard_tile(
    game,
    player_index
) {
    const candidates = get_ai_discard_candidates(
        game,
        player_index
    );

    return candidates[0]?.tile || null;
}