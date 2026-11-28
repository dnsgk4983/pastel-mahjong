const round_winds = [
    "east",
    "south",
    "west",
    "north"
];

const seat_winds = [
    "east",
    "south",
    "west",
    "north"
];

const default_rules = {
    starting_score: 25000,
    target_score: 30000,
    bankruptcy_enabled: true,
    extension_enabled: true,
    agari_yame_enabled: true,
    tenpai_yame_enabled: true
};

export function get_round_rules(game) {
    return {
        ...default_rules,
        ...(game.rules || {})
    };
}

export function get_game_mode(game) {
    return game.game_mode === "tonpuu"
        ? "tonpuu"
        : "hanchan";
}

export function get_dealer_index(game) {
    return game.players.findIndex(
        (player) => player.seat_wind === "east"
    );
}

export function get_rankings(game) {
    return game.players
        .map(
            (player, index) => ({
                player_id: player.id,
                player_index: index,
                nickname: player.nickname,
                oshi_mark: player.oshi_mark || "",
                score: player.score,
                initial_seat_index:
                    player.initial_seat_index ?? index,
                is_local: player.is_local,
                is_bot: player.is_bot
            })
        )
        .sort(
            (first, second) => {
                if (first.score !== second.score) {
                    return second.score - first.score;
                }

                return (
                    first.initial_seat_index -
                    second.initial_seat_index
                );
            }
        )
        .map(
            (player, index) => ({
                ...player,
                rank: index + 1
            })
        );
}

export function get_scheduled_final_wind(game) {
    return get_game_mode(game) === "tonpuu"
        ? "east"
        : "south";
}

export function get_extension_final_wind(game) {
    return get_game_mode(game) === "tonpuu"
        ? "south"
        : "west";
}

export function is_all_last(game) {
    const final_wind =
        get_scheduled_final_wind(game);

    const current_wind_index =
        round_winds.indexOf(game.round_wind);

    const final_wind_index =
        round_winds.indexOf(final_wind);

    return (
        current_wind_index > final_wind_index ||
        (
            current_wind_index === final_wind_index &&
            game.round_number === 4
        )
    );
}

export function is_extension_round(game) {
    const current_wind_index =
        round_winds.indexOf(game.round_wind);

    const final_wind_index =
        round_winds.indexOf(
            get_scheduled_final_wind(game)
        );

    return current_wind_index > final_wind_index;
}

export function is_extension_final_round(game) {
    return (
        game.round_wind ===
        get_extension_final_wind(game) &&
        game.round_number === 4
    );
}

export function has_bankrupt_player(game) {
    const rules = get_round_rules(game);

    if (!rules.bankruptcy_enabled) {
        return false;
    }

    return game.players.some(
        (player) => player.score < 0
    );
}

export function has_target_score_player(game) {
    const rules = get_round_rules(game);

    return game.players.some(
        (player) =>
            player.score >= rules.target_score
    );
}

export function get_dealer_continues(game) {
    const result = game.round_result;

    if (!result) {
        return false;
    }

    if (
        typeof result.dealer_continues === "boolean"
    ) {
        return result.dealer_continues;
    }

    const dealer_index =
        get_dealer_index(game);

    if (result.type === "abortive_draw") {
        return true;
    }

    if (result.type === "exhaustive_draw") {
        return (
            result.tenpai_indices || []
        ).includes(dealer_index);
    }

    if (
        result.type === "ron" ||
        result.type === "tsumo"
    ) {
        return (
            result.winners || []
        ).some(
            (winner) =>
                winner.player_index === dealer_index
        );
    }

    return false;
}

export function can_dealer_finish_match(game) {
    const rules = get_round_rules(game);

    const result = game.round_result;

    if (
        !result ||
        !is_all_last(game) ||
        !get_dealer_continues(game)
    ) {
        return false;
    }

    const dealer_index =
        get_dealer_index(game);

    const rankings =
        get_rankings(game);

    const first_player =
        rankings[0];

    if (
        !first_player ||
        first_player.player_index !== dealer_index ||
        first_player.score < rules.target_score
    ) {
        return false;
    }

    if (
        result.type === "ron" ||
        result.type === "tsumo"
    ) {
        return rules.agari_yame_enabled;
    }

    if (result.type === "exhaustive_draw") {
        return rules.tenpai_yame_enabled;
    }

    return false;
}

export function get_match_end_reason(game) {
    if (
        game.status !== "round_end" ||
        !game.round_result
    ) {
        return null;
    }

    const rules =
        get_round_rules(game);

    const dealer_continues =
        get_dealer_continues(game);

    if (has_bankrupt_player(game)) {
        return "bankruptcy";
    }

    if (can_dealer_finish_match(game)) {
        return "dealer_finish";
    }

    if (
        is_extension_final_round(game) &&
        !dealer_continues
    ) {
        return "extension_limit";
    }

    if (game.round_result.type === "abortive_draw") {
        return null;
    }

    if (dealer_continues) {
        return null;
    }

    if (is_extension_round(game)) {
        if (has_target_score_player(game)) {
            return "extension_target";
        }

        return null;
    }

    if (is_all_last(game)) {
        if (has_target_score_player(game)) {
            return "scheduled_finish";
        }

        if (!rules.extension_enabled) {
            return "scheduled_finish";
        }
    }

    return null;
}

export function get_next_round_information(game) {
    if (
        game.status !== "round_end" ||
        !game.round_result
    ) {
        return null;
    }

    const end_reason =
        get_match_end_reason(game);

    if (end_reason) {
        return {
            is_match_end: true,
            end_reason: end_reason
        };
    }

    const dealer_continues =
        get_dealer_continues(game);

    const dealer_index =
        get_dealer_index(game);

    const is_draw =
        game.round_result.type === "exhaustive_draw" ||
        game.round_result.type === "abortive_draw";

    let round_wind =
        game.round_wind;

    let round_number =
        game.round_number;

    let next_dealer_index =
        dealer_index;

    let honba = 0;

    if (
        dealer_continues ||
        is_draw
    ) {
        honba = game.honba + 1;
    }

    if (!dealer_continues) {
        next_dealer_index =
            (dealer_index + 1) % 4;

        round_number += 1;

        if (round_number > 4) {
            const current_wind_index =
                round_winds.indexOf(round_wind);

            round_wind =
                round_winds[current_wind_index + 1];

            round_number = 1;
        }
    }

    return {
        is_match_end: false,
        end_reason: null,
        round_wind: round_wind,
        round_number: round_number,
        dealer_index: next_dealer_index,
        dealer_continues: dealer_continues,
        honba: honba,
        riichi_sticks: game.riichi_sticks
    };
}

export function get_next_seat_wind(
    player_index,
    dealer_index
) {
    const relative_index =
        (
            player_index -
            dealer_index +
            4
        ) % 4;

    return seat_winds[relative_index];
}

export function finish_match(game) {
    const end_reason =
        get_match_end_reason(game);

    if (!end_reason) {
        return game;
    }

    const rankings =
        get_rankings(game);

    const first_player =
        rankings[0];

    const riichi_bonus =
        (game.riichi_sticks || 0) * 1000;

    const players = game.players.map(
        (player, index) => {
            if (
                index !== first_player.player_index
            ) {
                return player;
            }

            return {
                ...player,
                score: player.score + riichi_bonus
            };
        }
    );

    const final_game = {
        ...game,
        players: players,
        riichi_sticks: 0,
        status: "match_end",
        turn_phase: "finished",
        pending_riichi: null,
        last_action: null
    };

    return {
        ...final_game,
        match_result: {
            reason: end_reason,
            game_mode: get_game_mode(game),
            rankings: get_rankings(final_game),
            riichi_bonus: riichi_bonus,
            winner_player_id: first_player.player_id
        }
    };
}

export function get_round_display_name(game) {
    const wind_names = {
        east: "동",
        south: "남",
        west: "서",
        north: "북"
    };

    return (
        `${wind_names[game.round_wind]}` +
        `${game.round_number}국`
    );
}

export function get_match_end_name(reason) {
    const reason_names = {
        bankruptcy: "토비 종료",
        dealer_finish: "오라스 친 종료",
        extension_limit: "연장전 종료",
        extension_target: "목표 점수 달성",
        scheduled_finish: "정규 대국 종료"
    };

    return reason_names[reason] || "대국 종료";
}