import {
    calculate_shanten
} from "./game_shanten";

import {
    get_discard_efficiency
} from "./game_ukeire";

import {
    can_declare_additional_kan
} from "./game_suukan_sanra";

import {
    get_available_actions,
    execute_meld
} from "./game_meld";

import {
    get_riichi_candidates
} from "./game_hand";

import {
    get_ron_candidate,
    get_tsumo_candidate
} from "./game_win";

import {
    get_tile_order
} from "./tile";

import {
    get_dora_index
} from "./game_dora";

const action_priorities = {
    ron: 3,
    pon: 2,
    daiminkan: 2,
    chi: 1
};

const dragon_types = [
    "white",
    "green",
    "red"
];

function get_action_priority(type) {
    return action_priorities[type] || 0;
}

function get_player_distance(
    game,
    player_index
) {
    if (!game.last_discard) {
        return 0;
    }

    return (
        player_index -
        game.last_discard.player_index +
        4
    ) % 4;
}

function get_action_value(
    game,
    player_index,
    candidate
) {
    const player = game.players[player_index];

    const target =
        candidate.target ||
        game.last_discard?.tile;

    let value = 0;

    if (candidate.type === "ron") {
        return 10000;
    }

    if (
        candidate.type === "pon" ||
        candidate.type === "daiminkan"
    ) {
        value += 4;

        if (target) {
            if (
                dragon_types.includes(target.type)
            ) {
                value += 10;
            }

            if (
                target.type === player.seat_wind
            ) {
                value += 8;
            }

            if (
                target.type === game.round_wind
            ) {
                value += 8;
            }
        }
    }

    if (candidate.type === "chi") {
        value += 2;
    }

    if (candidate.type === "daiminkan") {
        value += 3;
    }

    const red_count = (
        candidate.tiles || []
    ).filter(
        (tile) => tile.is_red
    ).length;

    value += red_count * 2;

    return value;
}

function create_reaction_candidate(
    game,
    player_index,
    candidate
) {
    return {
        ...candidate,
        candidate: candidate,
        player_index: player_index,
        priority: get_action_priority(
            candidate.type
        ),
        distance: get_player_distance(
            game,
            player_index
        ),
        value: get_action_value(
            game,
            player_index,
            candidate
        )
    };
}

function compare_reaction_candidates(
    first,
    second
) {
    if (first.priority !== second.priority) {
        return second.priority - first.priority;
    }

    if (first.distance !== second.distance) {
        return first.distance - second.distance;
    }

    return second.value - first.value;
}

function has_call_yaku(game, player, melds, tiles) {
    const has_yakuhai = melds.some(
        (meld) => {
            const tile = meld.tiles[0];

            return (
                meld.type !== "chi" &&
                tile &&
                (
                    dragon_types.includes(tile.type) ||
                    tile.type === player.seat_wind ||
                    tile.type === game.round_wind
                )
            );
        }
    );

    if (has_yakuhai) {
        return true;
    }

    return [
        ...tiles,
        ...melds.flatMap((meld) => meld.tiles)
    ].every(
        (tile) =>
            get_tile_order(tile) < 27 &&
            tile.number >= 2 &&
            tile.number <= 8
    );
}

function evaluate_ai_call(game, player_index, candidate) {
    const player = game.players[player_index];

    const current_shanten = calculate_shanten(
        player.hand,
        player.melds
    );

    if (candidate.type === "daiminkan") {
        if (!can_declare_additional_kan(game)) {
            return null;
        }

        const ids = new Set(candidate.tile_ids);

        const remaining_tiles = player.hand.filter(
            (tile) => !ids.has(tile.id)
        );

        const melds = [
            ...player.melds,
            {
                type: "daiminkan",
                tiles: [
                    ...player.hand.filter((tile) => ids.has(tile.id)),
                    game.last_discard.tile
                ]
            }
        ];

        const shanten = calculate_shanten(remaining_tiles, melds);

        if (
            shanten >= current_shanten ||
            !has_call_yaku(game, player, melds, remaining_tiles)
        ) {
            return null;
        }

        return (current_shanten - shanten) * 100;
    }

    const next_game = execute_meld(game, player_index, candidate);

    if (next_game === game) {
        return null;
    }

    const next_player = next_game.players[player_index];

    const results = get_discard_efficiency(next_game, player_index);

    const best = results.find(
        (result) => {
            const tiles = next_player.hand.filter(
                (tile) => tile.id !== result.tile_id
            );

            return (
                result.shanten < current_shanten &&
                has_call_yaku(game, player, next_player.melds, tiles)
            );
        }
    );

    if (!best) {
        return null;
    }

    return (current_shanten - best.shanten) * 100 + best.ukeire;
}

function get_player_reaction_candidates(
    game,
    player_index
) {
    const player = game.players[player_index];

    if (
        !player ||
        game.status !== "playing" ||
        game.turn_phase !== "reaction" ||
        !game.last_discard ||
        game.last_discard.player_index === player_index
    ) {
        return [];
    }

    const ron = get_ron_candidate(
        game,
        player_index
    );

    if (ron) {
        return [
            create_reaction_candidate(
                game,
                player_index,
                ron
            )
        ];
    }

    if (player.is_riichi) {
        return [];
    }

    const actions = get_available_actions(
        game,
        player_index
    );

    const candidates = [
        ...(actions.pon || []),
        ...(actions.daiminkan || []),
        ...(actions.chi || [])
    ];

    const evaluated = candidates.map(
        (candidate) => {
            const value = evaluate_ai_call(game, player_index, candidate);

            if (value === null) {
                return null;
            }

            return {
                ...create_reaction_candidate(game, player_index, candidate),
                value: value
            };
        }
    ).filter(Boolean).sort(
        (first, second) => second.value - first.value
    );

    return evaluated.slice(0, 1);
}

export function get_ai_reaction_candidates(game) {
    if (
        game.status !== "playing" ||
        game.turn_phase !== "reaction" ||
        !game.last_discard
    ) {
        return [];
    }

    const candidates = [];

    game.players.forEach(
        (player, player_index) => {
            if (
                !player.is_bot ||
                player_index === game.last_discard.player_index
            ) {
                return;
            }

            candidates.push(
                ...get_player_reaction_candidates(
                    game,
                    player_index
                )
            );
        }
    );

    return candidates.sort(
        compare_reaction_candidates
    );
}

export function get_ai_reaction(game) {
    const candidates =
        get_ai_reaction_candidates(game);

    return candidates[0] || null;
}

export function get_ai_ron_candidates(game) {
    if (
        game.status !== "playing" ||
        game.turn_phase !== "reaction" ||
        !game.last_discard
    ) {
        return [];
    }

    return game.players.map(
        (player, player_index) => {
            if (!player.is_bot) {
                return null;
            }

            return get_ron_candidate(
                game,
                player_index
            );
        }
    ).filter(Boolean).sort(
        (first, second) =>
            get_player_distance(
                game,
                first.player_index
            ) -
            get_player_distance(
                game,
                second.player_index
            )
    );
}

function has_same_tile_ids(first, second) {
    const first_ids = [
        ...(first.tile_ids || [])
    ].sort();

    const second_ids = [
        ...(second.tile_ids || [])
    ].sort();

    if (first_ids.length !== second_ids.length) {
        return false;
    }

    return first_ids.every(
        (id, index) =>
            id === second_ids[index]
    );
}

function validate_local_candidate(
    game,
    local_candidate
) {
    if (!local_candidate) {
        return null;
    }

    const player_index =
        game.players.findIndex(
            (player) => player.is_local
        );

    if (player_index === -1) {
        return null;
    }

    if (local_candidate.type === "ron") {
        const ron = get_ron_candidate(
            game,
            player_index
        );

        if (!ron) {
            return null;
        }

        return create_reaction_candidate(
            game,
            player_index,
            ron
        );
    }

    const actions = get_available_actions(
        game,
        player_index
    );

    const candidates =
        actions[local_candidate.type] || [];

    const valid_candidate = candidates.find(
        (candidate) =>
            candidate.type === local_candidate.type &&
            has_same_tile_ids(
                candidate,
                local_candidate
            )
    );

    if (!valid_candidate) {
        return null;
    }

    return create_reaction_candidate(
        game,
        player_index,
        valid_candidate
    );
}

export function resolve_call_priority(
    game,
    local_candidate = null
) {
    const candidates =
        get_ai_reaction_candidates(game);

    const valid_local_candidate =
        validate_local_candidate(
            game,
            local_candidate
        );

    if (valid_local_candidate) {
        candidates.push(
            valid_local_candidate
        );
    }

    candidates.sort(
        compare_reaction_candidates
    );

    return candidates[0] || null;
}

export function resolve_reaction_priority(
    game,
    local_candidate = null
) {
    if (
        game.status !== "playing" ||
        game.turn_phase !== "reaction" ||
        !game.last_discard
    ) {
        return null;
    }

    const candidates =
        get_ai_reaction_candidates(game);

    const valid_local_candidate =
        validate_local_candidate(
            game,
            local_candidate
        );

    if (valid_local_candidate) {
        candidates.push(
            valid_local_candidate
        );
    }

    candidates.sort(
        compare_reaction_candidates
    );

    const ron_candidates = candidates.filter(
        (candidate) =>
            candidate.type === "ron"
    );

    if (ron_candidates.length > 0) {
        return {
            type: "ron",
            candidates: ron_candidates,
            winner_indices: [
                ...new Set(
                    ron_candidates.map(
                        (candidate) =>
                            candidate.player_index
                    )
                )
            ]
        };
    }

    const call_candidate = candidates[0];

    if (call_candidate) {
        return {
            type: call_candidate.type,
            player_index:
                call_candidate.player_index,
            candidate:
                call_candidate.candidate
        };
    }

    return {
        type: "pass"
    };
}

function get_visible_tile_counts(
    game,
    player_index
) {
    const counts = Array(34).fill(0);

    const seen_ids = new Set();

    function add_tile(tile) {
        if (!tile) {
            return;
        }

        if (
            tile.id != null &&
            seen_ids.has(tile.id)
        ) {
            return;
        }

        const index = get_tile_order(tile);

        if (
            !Number.isInteger(index) ||
            index < 0 ||
            index >= 34
        ) {
            return;
        }

        if (tile.id != null) {
            seen_ids.add(tile.id);
        }

        counts[index]++;
    }

    const player = game.players[player_index];

    for (const tile of player.hand) {
        add_tile(tile);
    }

    add_tile(player.drawn_tile);

    for (const current_player of game.players) {
        for (const discard of current_player.discards || []) {
            if (!discard.is_called) {
                add_tile(discard.tile);
            }
        }

        for (const meld of current_player.melds || []) {
            for (const tile of meld.tiles) {
                add_tile(tile);
            }
        }
    }

    for (const indicator of game.dora_indicators || []) {
        add_tile(indicator);
    }

    return counts;
}

function get_remaining_wait_count(
    candidate,
    visible_counts
) {
    return candidate.waiting_tiles.reduce(
        (total, tile) => {
            const index = get_tile_order(tile);

            const remaining = Math.max(
                0,
                4 - visible_counts[index]
            );

            return total + remaining;
        },
        0
    );
}

export function get_ai_riichi_candidate(
    game,
    player_index
) {
    const player = game.players[player_index];

    if (
        !player ||
        !player.is_bot ||
        player.is_riichi
    ) {
        return null;
    }

    const candidates = get_riichi_candidates(
        game,
        player_index
    );

    const visible_counts = get_visible_tile_counts(
        game,
        player_index
    );

    const scored_candidates = candidates.map(
        (candidate) => {
            const remaining_wait_count =
                get_remaining_wait_count(
                    candidate,
                    visible_counts
                );

            const waiting_indices = new Set(
                candidate.waiting_tiles.map(
                    (tile) => get_tile_order(tile)
                )
            );

            const discard_index = get_tile_order(
                candidate.tile
            );

            const is_discard_furiten =
                player.discards.some(
                    (discard) =>
                        waiting_indices.has(
                            get_tile_order(discard.tile)
                        )
                ) ||
                waiting_indices.has(discard_index);

            let discard_penalty = 0;

            if (candidate.tile.is_red) {
                discard_penalty += 12;
            }

            for (const indicator of game.dora_indicators || []) {
                if (
                    get_dora_index(indicator) ===
                    discard_index
                ) {
                    discard_penalty += 12;
                }
            }

            const value =
                remaining_wait_count * 10 +
                waiting_indices.size * 3 -
                discard_penalty;

            return {
                ...candidate,
                value: value,
                remaining_wait_count:
                    remaining_wait_count,
                is_discard_furiten:
                    is_discard_furiten
            };
        }
    ).filter(
        (candidate) =>
            candidate.remaining_wait_count > 0 &&
            !candidate.is_discard_furiten
    ).sort(
        (first, second) =>
            second.value - first.value
    );

    return scored_candidates[0] || null;
}

export function get_ai_self_action(
    game,
    player_index
) {
    const player = game.players[player_index];

    if (
        !player ||
        !player.is_bot ||
        game.status !== "playing" ||
        game.turn_phase !== "discard" ||
        game.current_player_index !== player_index
    ) {
        return null;
    }

    const tsumo = get_tsumo_candidate(
        game,
        player_index
    );

    if (tsumo) {
        return tsumo;
    }

    if (player.is_riichi) {
        return null;
    }

    const riichi = get_ai_riichi_candidate(
        game,
        player_index
    );

    if (riichi) {
        return riichi;
    }

    const actions = get_available_actions(
        game,
        player_index
    );

    const kan_candidates = [
        ...(actions.ankan || []),
        ...(actions.kakan || [])
    ];

    if (!can_declare_additional_kan(game)) {
        return null;
    }

    const tiles = [
        ...player.hand,
        ...(player.drawn_tile ? [player.drawn_tile] : [])
    ];

    const current_shanten = calculate_shanten(tiles, player.melds);

    for (const candidate of kan_candidates) {
        const ids = new Set(candidate.tile_ids);

        const remaining_tiles = tiles.filter(
            (tile) => !ids.has(tile.id)
        );

        const melds = candidate.type === "ankan"
            ? [...player.melds, candidate]
            : player.melds;

        if (calculate_shanten(remaining_tiles, melds) <= current_shanten) {
            return candidate;
        }
    }

    return null;
}