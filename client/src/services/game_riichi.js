import {
    get_riichi_candidates
} from "./game_hand";

import {
    get_tile_order
} from "./tile";

export function get_riichi_discard_ids(
    game,
    player_index = 0
) {
    return get_riichi_candidates(
        game,
        player_index
    ).map(
        (candidate) => candidate.tile_id
    );
}

export function can_select_riichi_tile(
    game,
    player_index,
    tile_id
) {
    return get_riichi_discard_ids(
        game,
        player_index
    ).includes(tile_id);
}

export function declare_riichi(
    game,
    player_index,
    tile_id,
    execute_discard
) {
    if (
        game.status !== "playing" ||
        game.turn_phase !== "discard" ||
        game.current_player_index !== player_index ||
        game.pending_riichi
    ) {
        return game;
    }

    const candidates = get_riichi_candidates(
        game,
        player_index
    );

    const candidate = candidates.find(
        (current_candidate) =>
            current_candidate.tile_id === tile_id
    );

    if (!candidate) {
        return game;
    }

    const next_game = execute_discard(
        game,
        player_index,
        tile_id
    );

    if (
        next_game === game ||
        !next_game.last_discard ||
        next_game.turn_phase !== "reaction"
    ) {
        return game;
    }

    const discard_index =
        next_game.last_discard.discard_index;

    const next_players = next_game.players.map(
        (player, index) => {
            if (index !== player_index) {
                return player;
            }

            return {
                ...player,
                discards: player.discards.map(
                    (discard, current_index) => {
                        if (
                            current_index !== discard_index
                        ) {
                            return discard;
                        }

                        return {
                            ...discard,
                            is_riichi_declaration: true
                        };
                    }
                )
            };
        }
    );

    return {
        ...next_game,
        players: next_players,
        pending_riichi: {
            player_index: player_index,
            tile_id: tile_id,
            discard_index: discard_index,
            waiting_tiles: candidate.waiting_tiles
        },
        last_discard: {
            ...next_game.last_discard,
            is_riichi_declaration: true
        },
        last_action: {
            type: "riichi",
            player_index: player_index,
            tiles: [candidate.tile]
        }
    };
}

export function confirm_riichi(game) {
    const pending = game.pending_riichi;

    if (
        !pending ||
        game.status !== "playing" ||
        game.turn_phase !== "reaction"
    ) {
        return game;
    }

    const player =
        game.players[pending.player_index];

    if (
        !player ||
        player.is_riichi ||
        player.score < 1000 ||
        game.last_discard?.tile.id !== pending.tile_id ||
        game.last_discard?.player_index !== pending.player_index
    ) {
        return game;
    }

    const next_players = game.players.map(
        (current_player, index) => {
            if (
                index !== pending.player_index
            ) {
                return current_player;
            }

            return {
                ...current_player,
                score: current_player.score - 1000,
                is_riichi: true,
                is_ippatsu: true,
                riichi_turn: game.turn_number,
                riichi_discard_index:
                    pending.discard_index,
                riichi_waiting_tiles:
                    pending.waiting_tiles,
                riichi_waiting_indices:
                    pending.waiting_tiles.map(
                        (tile) => get_tile_order(tile)
                    )
            };
        }
    );

    return {
        ...game,
        players: next_players,
        riichi_sticks:
            game.riichi_sticks + 1,
        pending_riichi: null
    };
}

export function cancel_riichi(game) {
    const pending = game.pending_riichi;

    if (!pending) {
        return game;
    }

    const next_players = game.players.map(
        (player, index) => {
            if (
                index !== pending.player_index
            ) {
                return player;
            }

            return {
                ...player,
                discards: player.discards.map(
                    (discard, discard_index) => {
                        if (
                            discard_index !==
                            pending.discard_index
                        ) {
                            return discard;
                        }

                        return {
                            ...discard,
                            is_riichi_declaration: false
                        };
                    }
                )
            };
        }
    );

    const next_last_discard =
        game.last_discard?.tile.id === pending.tile_id
            ? {
                ...game.last_discard,
                is_riichi_declaration: false
            }
            : game.last_discard;

    return {
        ...game,
        players: next_players,
        pending_riichi: null,
        last_discard: next_last_discard,
        last_action: null
    };
}

export function cancel_ippatsu(game) {
    return {
        ...game,
        players: game.players.map(
            (player) => ({
                ...player,
                is_ippatsu: false
            })
        )
    };
}

export function get_riichi_information(player) {
    return {
        is_riichi:
            player.is_riichi === true,
        is_ippatsu:
            player.is_ippatsu === true,
        riichi_turn:
            player.riichi_turn ?? null,
        waiting_tiles:
            player.riichi_waiting_tiles || [],
        discard_index:
            player.riichi_discard_index ?? null
    };
}
function get_riichi_actor(players, event, fallback_index = event?.player_index) {
    if (event?.player_id != null) {
        const index = players.findIndex((player) => player.id === event.player_id);
        return index >= 0 ? index : null;
    }

    return Number.isInteger(fallback_index) && players[fallback_index] ? fallback_index : null;
}

export function get_riichi_presentation(game, action_index) {
    const { players, last_action: action, pending_riichi: pending, last_discard: discard } = game;
    const is_action = ["riichi", "double_riichi"].includes(action?.type);
    const action_actor = is_action ? get_riichi_actor(players, action, action_index ?? action.player_index) : null;
    const pending_actor = pending ? get_riichi_actor(players, pending) : null;
    // Server discard indices are table seats; the client has already moved the local player to index 0.
    const discard_actor = discard?.is_riichi_declaration ? get_riichi_actor(players, discard) : null;
    const actor = action_actor ?? pending_actor ?? discard_actor;

    if (actor === null) {
        return null;
    }

    return {
        player_index: actor,
        type: (action_actor === actor && action.type === "double_riichi") ||
            (pending_actor === actor && pending.is_double_riichi) ||
            players[actor].is_double_riichi
            ? "double_riichi"
            : "riichi"
    };
}
