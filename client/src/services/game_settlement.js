import { get_chankan_candidates, is_chankan_reaction } from "./game_chankan";
import { sort_tiles } from "./tile";

import {
    get_ron_candidate,
    get_tsumo_candidate
} from "./game_win";

import {
    evaluate_scored_win
} from "./game_score";

import {
    confirm_riichi,
    cancel_riichi
} from "./game_riichi";

import {
    is_tenpai
} from "./game_hand";

export function get_total_points(game) {
    const player_points = game.players.reduce(
        (total, player) =>
            total + player.score,
        0
    );

    return (
        player_points +
        (game.riichi_sticks || 0) * 1000
    );
}

function create_score_changes(game) {
    return game.players.map(
        () => 0
    );
}

function apply_score_changes(
    game,
    score_changes
) {
    return game.players.map(
        (player, index) => ({
            ...player,
            score:
                player.score +
                score_changes[index]
        })
    );
}

function create_round_result(
    game,
    type,
    winners,
    score_changes,
    extra = {}
) {
    const next_players = apply_score_changes(
        game,
        score_changes
    );

    const dealer_index = game.players.findIndex(
        (player) =>
            player.seat_wind === "east"
    );

    const dealer_continues = winners.some(
        (winner) =>
            winner.player_index === dealer_index
    );

    return {
        type: type,
        winners: winners,
        score_changes: score_changes,
        dealer_continues: dealer_continues,
        previous_scores: game.players.map(
            (player) => player.score
        ),
        current_scores: next_players.map(
            (player) => player.score
        ),
        ...extra
    };
}

function finish_round(
    game,
    result,
    score_changes,
    remaining_riichi_sticks
) {
    const next_game = {
        ...game,
        players: apply_score_changes(
            game,
            score_changes
        ),
        status: "round_end",
        turn_phase: "finished",
        pending_riichi: null,
        pending_kan: null,
        riichi_sticks:
            remaining_riichi_sticks,
        last_action: null,
        reaction_window: null,
        is_settled: true,
        round_result: result
    };

    if (
        get_total_points(game) !==
        get_total_points(next_game)
    ) {
        throw new Error(
            "점수 정산 오류: 전체 점수가 일치하지 않습니다."
        );
    }

    return next_game;
}

export function settle_tsumo(
    game,
    player_index
) {
    if (
        game.status !== "playing" ||
        game.is_settled
    ) {
        return game;
    }

    const candidate = get_tsumo_candidate(
        game,
        player_index
    );

    if (!candidate) {
        return game;
    }

    const winner = evaluate_scored_win(
        game,
        candidate
    );

    if (!winner) {
        return game;
    }

    const score_changes =
        create_score_changes(game);

    const score = winner.score;

    const is_dealer =
        game.players[player_index].seat_wind === "east";

    for (
        let index = 0;
        index < game.players.length;
        index++
    ) {
        if (index === player_index) {
            continue;
        }

        const player = game.players[index];

        let payment;

        if (is_dealer) {
            payment =
                score.non_dealer_payment;
        } else if (
            player.seat_wind === "east"
        ) {
            payment =
                score.dealer_payment;
        } else {
            payment =
                score.non_dealer_payment;
        }

        score_changes[index] -= payment;

        score_changes[player_index] += payment;
    }

    const riichi_bonus =
        (game.riichi_sticks || 0) * 1000;

    score_changes[player_index] +=
        riichi_bonus;

    const result = create_round_result(
        game,
        "tsumo",
        [winner],
        score_changes,
        {
            winner_indices: [player_index],
            riichi_bonus: riichi_bonus,
            honba: game.honba,
            winning_tile:
                winner.winning_tile
        }
    );

    return finish_round(
        game,
        result,
        score_changes,
        0
    );
}

export function settle_ron(
    game,
    winner_indices
) {
    if (
        game.status !== "playing" ||
        game.turn_phase !== "reaction" ||
        game.is_settled ||
        !game.last_discard
    ) {
        return game;
    }

    const source_index =
        game.last_discard.player_index;

    const unique_indices = [
        ...new Set(winner_indices)
    ];

    const candidates = is_chankan_reaction(game)
        ? get_chankan_candidates(game).filter((candidate) => unique_indices.includes(candidate.player_index))
        : unique_indices.map(
        (player_index) =>
            get_ron_candidate(
                game,
                player_index
            )
    ).filter(Boolean);

    if (candidates.length === 0) {
        return game;
    }

    const working_game =
        cancel_riichi(game);

    candidates.sort(
        (first, second) => {
            const first_distance =
                (
                    first.player_index -
                    source_index +
                    4
                ) % 4;

            const second_distance =
                (
                    second.player_index -
                    source_index +
                    4
                ) % 4;

            return first_distance - second_distance;
        }
    );

    const winners = [];

    const score_changes =
        create_score_changes(working_game);

    const riichi_bonus =
        (working_game.riichi_sticks || 0) * 1000;

    for (const candidate of candidates) {
        const is_first_winner =
            winners.length === 0;

        const scoring_game = {
            ...working_game,
            riichi_sticks:
                is_first_winner
                    ? working_game.riichi_sticks
                    : 0
        };

        const winner = evaluate_scored_win(
            scoring_game,
            candidate
        );

        if (!winner) {
            continue;
        }

        const payment =
            winner.score.ron_payment;

        score_changes[source_index] -= payment;

        score_changes[winner.player_index] +=
            payment;

        if (is_first_winner) {
            score_changes[winner.player_index] +=
                riichi_bonus;
        }

        winners.push(winner);
    }

    if (winners.length === 0) {
        return game;
    }

    const result = create_round_result(
        working_game,
        "ron",
        winners,
        score_changes,
        {
            winner_indices: winners.map(
                (winner) =>
                    winner.player_index
            ),
            from_player_index:
                source_index,
            winning_tile:
                game.last_discard.tile,
            riichi_bonus:
                riichi_bonus,
            riichi_bonus_player_index:
                winners[0].player_index,
            honba: working_game.honba
        }
    );

    let settlement_game = working_game;

    if (is_chankan_reaction(game)) {
        const tile_id = game.pending_kan.tile.id;

        settlement_game = {
            ...working_game,
            players: working_game.players.map((player, index) => {
                if (index !== source_index) {
                    return player;
                }

                return {
                    ...player,
                    hand: sort_tiles([
                        ...player.hand,
                        ...(player.drawn_tile ? [player.drawn_tile] : [])
                    ].filter((tile) => tile.id !== tile_id)),
                    drawn_tile: null
                };
            })
        };
    }

    return finish_round(
        settlement_game,
        result,
        score_changes,
        0
    );
}

export function settle_exhaustive_draw(game) {
    if (
        game.status !== "playing" ||
        game.live_wall.length > 0 ||
        game.is_settled ||
        !["reaction", "draw"].includes(
            game.turn_phase
        )
    ) {
        return game;
    }

    const working_game =
        confirm_riichi(game);

    const tenpai_indices = [];

    const noten_indices = [];

    const score_changes =
        create_score_changes(working_game);

    working_game.players.forEach(
        (player, player_index) => {
            const player_is_tenpai = is_tenpai(
                player.hand,
                player.melds || []
            );

            if (player_is_tenpai) {
                tenpai_indices.push(
                    player_index
                );
            } else {
                noten_indices.push(
                    player_index
                );
            }
        }
    );

    if (
        tenpai_indices.length > 0 &&
        noten_indices.length > 0
    ) {
        const total_payment = 3000;

        const tenpai_payment =
            total_payment /
            tenpai_indices.length;

        const noten_payment =
            total_payment /
            noten_indices.length;

        for (const player_index of tenpai_indices) {
            score_changes[player_index] +=
                tenpai_payment;
        }

        for (const player_index of noten_indices) {
            score_changes[player_index] -=
                noten_payment;
        }
    }

    const dealer_index =
        working_game.players.findIndex(
            (player) =>
                player.seat_wind === "east"
        );

    const dealer_continues =
        tenpai_indices.includes(
            dealer_index
        );

    const result = create_round_result(
        working_game,
        "exhaustive_draw",
        [],
        score_changes,
        {
            tenpai_indices:
                tenpai_indices,
            noten_indices:
                noten_indices,
            dealer_continues:
                dealer_continues,
            riichi_sticks:
                working_game.riichi_sticks,
            honba:
                working_game.honba
        }
    );

    return finish_round(
        working_game,
        result,
        score_changes,
        working_game.riichi_sticks || 0
    );
}

export function get_score_changes(game) {
    return (
        game.round_result?.score_changes ||
        create_score_changes(game)
    );
}

export function get_round_winners(game) {
    return game.round_result?.winners || [];
}

export function is_round_settled(game) {
    return (
        game.status === "round_end" &&
        game.is_settled === true
    );
}