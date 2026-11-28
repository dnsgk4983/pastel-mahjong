import {
    get_tile_order,
    sort_tiles
} from "./tile";

import {
    get_game_actions
} from "./game_actions";

function is_same_candidate(first, second) {
    return (
        first.type === second.type &&
        first.meld_index === second.meld_index &&
        first.tile_ids.length === second.tile_ids.length &&
        first.tile_ids.every(
            (id) => second.tile_ids.includes(id)
        )
    );
}

function get_forbidden_discards(candidate) {
    if (!candidate.target) {
        return [];
    }

    const target = candidate.target;

    const forbidden = [
        get_tile_order(target)
    ];

    if (candidate.type !== "chi") {
        return forbidden;
    }

    const numbers = candidate.tiles
        .map((tile) => tile.number)
        .sort((first, second) => first - second);

    let forbidden_number = null;

    if (target.number === numbers[0]) {
        forbidden_number = numbers[2] + 1;
    }

    if (target.number === numbers[2]) {
        forbidden_number = numbers[0] - 1;
    }

    if (
        forbidden_number !== null &&
        forbidden_number >= 1 &&
        forbidden_number <= 9
    ) {
        forbidden.push(
            get_tile_order({
                type: target.type,
                number: forbidden_number
            })
        );
    }

    return forbidden;
}

export function can_discard_tile(player, tile) {
    if (!tile) {
        return false;
    }

    if (
        player.is_riichi &&
        player.drawn_tile?.id !== tile.id
    ) {
        return false;
    }

    return !(
        player.forbidden_discard_indices || []
    ).includes(
        get_tile_order(tile)
    );
}

export function get_available_actions(
    game,
    player_index = 0
) {
    const actions = get_game_actions(
        game,
        player_index
    );

    const player = game.players[player_index];

    if (!player) {
        return actions;
    }

    for (const type of ["chi", "pon"]) {
        actions[type] = actions[type].filter(
            (candidate) => {
                const forbidden =
                    get_forbidden_discards(candidate);

                return player.hand.some(
                    (tile) =>
                        !candidate.tile_ids.includes(tile.id) &&
                        !forbidden.includes(
                            get_tile_order(tile)
                        )
                );
            }
        );
    }

    return actions;
}

export function has_reaction_actions(actions) {
    return (
        actions.chi.length > 0 ||
        actions.pon.length > 0 ||
        actions.daiminkan.length > 0
    );
}

function draw_rinshan_tile(game, player_index) {
    if (
        game.kan_count >= 4 ||
        game.live_wall.length === 0
    ) {
        return game;
    }

    const next_wall = [
        ...game.live_wall
    ];

    const next_dead_wall = [
        ...game.dead_wall
    ];

    const rinshan_index = game.kan_count;

    const rinshan_tile =
        next_dead_wall[rinshan_index];

    next_dead_wall[rinshan_index] =
        next_wall.shift();

    const next_kan_count =
        game.kan_count + 1;

    const next_players = game.players.map(
        (player, index) => {
            if (index !== player_index) {
                return player;
            }

            return {
                ...player,
                drawn_tile: rinshan_tile,
                is_rinshan: true
            };
        }
    );

    return {
        ...game,
        players: next_players,
        live_wall: next_wall,
        dead_wall: next_dead_wall,
        kan_count: next_kan_count,
        dora_indicators: [
            ...game.dora_indicators,
            next_dead_wall[
                4 + next_kan_count * 2
            ]
        ],
        current_player_index: player_index,
        turn_phase: "discard",
        last_discard: null
    };
}

export function execute_meld(
    game,
    player_index,
    requested_candidate
) {
    if (
        game.status !== "playing" ||
        !requested_candidate
    ) {
        return game;
    }

    const actions = get_available_actions(
        game,
        player_index
    );

    const candidates =
        actions[requested_candidate.type] || [];

    const candidate = candidates.find(
        (current_candidate) =>
            is_same_candidate(
                current_candidate,
                requested_candidate
            )
    );

    if (!candidate) {
        return game;
    }

    const player = game.players[player_index];

    const is_open_call = [
        "chi",
        "pon",
        "daiminkan"
    ].includes(candidate.type);

    const is_kan = [
        "daiminkan",
        "ankan",
        "kakan"
    ].includes(candidate.type);

    const source_discard = is_open_call
        ? game.last_discard
        : null;

    if (is_open_call) {
        if (!source_discard) {
            return game;
        }

        const original_discard =
            game.players[source_discard.player_index]
                .discards[source_discard.discard_index];

        if (
            !original_discard ||
            original_discard.is_called
        ) {
            return game;
        }
    }

    const available_tiles = [
        ...player.hand
    ];

    if (player.drawn_tile) {
        available_tiles.push(
            player.drawn_tile
        );
    }

    const next_hand = available_tiles.filter(
        (tile) =>
            !candidate.tile_ids.includes(tile.id)
    );

    const next_melds = [
        ...player.melds
    ];

    if (candidate.type === "kakan") {
        next_melds[candidate.meld_index] = {
            ...next_melds[candidate.meld_index],
            type: "kakan",
            tiles: [...candidate.tiles]
        };
    } else {
        next_melds.push({
            id: `meld_${game.turn_number}_${player_index}_${next_melds.length}`,
            type: candidate.type,
            tiles: sort_tiles(candidate.tiles),
            is_open: candidate.type !== "ankan",
            called_tile_id:
                source_discard?.tile.id || null,
            from_player_index:
                source_discard?.player_index ?? null
        });
    }

    const next_players = game.players.map(
        (current_player, index) => {
            if (index === player_index) {
                return {
                    ...current_player,
                    hand: sort_tiles(next_hand),
                    drawn_tile: null,
                    melds: next_melds,
                    forbidden_discard_indices:
                        get_forbidden_discards(candidate),
                    is_ippatsu: false,
                    is_rinshan: false
                };
            }

            if (
                source_discard &&
                index === source_discard.player_index
            ) {
                return {
                    ...current_player,
                    is_ippatsu: false,
                    discards: current_player.discards.map(
                        (discard, discard_index) => {
                            if (
                                discard_index !==
                                source_discard.discard_index
                            ) {
                                return discard;
                            }

                            return {
                                ...discard,
                                is_called: true
                            };
                        }
                    )
                };
            }

            return {
                ...current_player,
                is_ippatsu: false
            };
        }
    );

    const next_game = {
        ...game,
        players: next_players,
        current_player_index: player_index,
        turn_phase: "discard",
        last_discard: null,
        last_action: {
            type: candidate.type,
            player_index: player_index,
            tiles: candidate.tiles
        }
    };

    if (is_kan) {
        return draw_rinshan_tile(
            next_game,
            player_index
        );
    }

    return next_game;
}