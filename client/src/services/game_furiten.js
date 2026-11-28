import {
    get_tile_order
} from "./tile";

import {
    get_waiting_tiles
} from "./game_hand";

export function is_discard_furiten(player) {
    const waiting_tiles = get_waiting_tiles(
        player.hand,
        player.melds || []
    );

    if (waiting_tiles.length === 0) {
        return false;
    }

    const waiting_indices = new Set(
        waiting_tiles.map(
            (tile) => get_tile_order(tile)
        )
    );

    return (player.discards || []).some(
        (discard) => {
            return waiting_indices.has(
                get_tile_order(discard.tile)
            );
        }
    );
}

export function is_temporary_furiten(player) {
    return player.is_temporary_furiten === true;
}

export function is_riichi_furiten(player) {
    return player.is_riichi_furiten === true;
}

export function is_furiten(player) {
    return (
        is_discard_furiten(player) ||
        is_temporary_furiten(player) ||
        is_riichi_furiten(player)
    );
}

export function get_furiten_status(player) {
    const discard = is_discard_furiten(player);

    const temporary = is_temporary_furiten(player);

    const riichi = is_riichi_furiten(player);

    return {
        discard: discard,
        temporary: temporary,
        riichi: riichi,
        active:
            discard ||
            temporary ||
            riichi
    };
}

export function register_ron_pass(
    game,
    player_index
) {
    if (
        game.status !== "playing" ||
        game.turn_phase !== "reaction" ||
        !game.last_discard ||
        !game.players[player_index] ||
        game.last_discard.player_index === player_index
    ) {
        return game;
    }

    const player = game.players[player_index];

    const waiting_tiles = get_waiting_tiles(
        player.hand,
        player.melds || []
    );

    const target_index = get_tile_order(
        game.last_discard.tile
    );

    const is_waiting_tile = waiting_tiles.some(
        (tile) => {
            return get_tile_order(tile) === target_index;
        }
    );

    if (!is_waiting_tile) {
        return game;
    }

    const next_players = game.players.map(
        (current_player, index) => {
            if (index !== player_index) {
                return current_player;
            }

            if (current_player.is_riichi) {
                return {
                    ...current_player,
                    is_riichi_furiten: true
                };
            }

            return {
                ...current_player,
                is_temporary_furiten: true
            };
        }
    );

    return {
        ...game,
        players: next_players
    };
}

export function clear_temporary_furiten(
    game,
    player_index
) {
    const player = game.players[player_index];

    if (
        !player ||
        !player.is_temporary_furiten
    ) {
        return game;
    }

    return {
        ...game,
        players: game.players.map(
            (current_player, index) => {
                if (index !== player_index) {
                    return current_player;
                }

                return {
                    ...current_player,
                    is_temporary_furiten: false
                };
            }
        )
    };
}

export function get_furiten_reason(player) {
    const status = get_furiten_status(player);

    if (status.riichi) {
        return "리치 후리텐";
    }

    if (status.temporary) {
        return "동순 후리텐";
    }

    if (status.discard) {
        return "버림패 후리텐";
    }

    return null;
}