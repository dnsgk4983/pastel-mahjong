const {
    create_player,
    sort_hand
} = require("./game");

const {
    create_wall
} = require("./tiles");

const {
    get_total_points
} = require("./settlement");

const seat_winds = [
    "east",
    "south",
    "west",
    "north"
];

const round_winds = [
    "east",
    "south",
    "west",
    "north"
];

function initialize_match(game, options = {}) {
    if (game.match_initialized) {
        throw new Error("이미 초기화된 대국입니다.");
    }

    if (
        game.game_mode !== "hanchan" &&
        game.game_mode !== "tonpuu"
    ) {
        throw new Error("잘못된 대국 방식입니다.");
    }

    game.initial_dealer_index = game.dealer_index;

    game.match_options = {
        target_score: 30000,
        bankruptcy: true,
        agari_yame: true,
        tenpai_yame: true,
        use_red_dora: true,
        ...options
    };

    game.round_history = [];

    game.match_result = null;

    game.match_initialized = true;

    return game;
}

function get_rankings(game) {
    return game.players.map((player, index) => {
        return {
            player_id: player.id,
            nickname: player.nickname,
            score: player.score,
            initial_order: (
                index -
                game.initial_dealer_index +
                4
            ) % 4
        };
    }).sort((first, second) => {
        const score_difference =
            second.score - first.score;

        if (score_difference !== 0) {
            return score_difference;
        }

        return first.initial_order -
            second.initial_order;
    }).map((player, index) => {
        return {
            ...player,
            rank: index + 1
        };
    });
}

function get_dealer_continues(game) {
    const result = game.round_result;

    const dealer = game.players[game.dealer_index];

    if (result.type === "abortive_draw") {
        return true;
    }

    if (result.type === "exhaustive_draw") {
        return result.dealer_continues === true;
    }

    if (
        result.type === "ron" ||
        result.type === "tsumo"
    ) {
        return result.winners.some(
            (winner) => winner.player_id === dealer.id
        );
    }

    throw new Error("지원하지 않는 국 종료 방식입니다.");
}

function get_round_progression(game) {
    const dealer_continues =
        get_dealer_continues(game);

    const is_draw =
        game.round_result.type === "exhaustive_draw" ||
        game.round_result.type === "abortive_draw";

    let dealer_index = game.dealer_index;

    let round_number = game.round_number;

    let round_wind = game.round_wind;

    let honba = game.honba;

    if (dealer_continues || is_draw) {
        honba += 1;
    } else {
        honba = 0;
    }

    if (!dealer_continues) {
        dealer_index = (dealer_index + 1) % 4;

        round_number += 1;

        if (round_number > 4) {
            round_number = 1;

            const wind_index = round_winds.indexOf(
                round_wind
            );

            round_wind =
                round_winds[wind_index + 1] ?? null;
        }
    }

    return {
        dealer_continues: dealer_continues,
        dealer_index: dealer_index,
        round_number: round_number,
        round_wind: round_wind,
        honba: honba
    };
}

function get_match_end_reason(game, progression) {
    const options = game.match_options;

    const rankings = get_rankings(game);

    const leader = rankings[0];

    const dealer = game.players[game.dealer_index];

    if (
        options.bankruptcy &&
        game.players.some(
            (player) => player.score < 0
        )
    ) {
        return "bankruptcy";
    }

    if (game.round_result.type === "abortive_draw") {
        return null;
    }

    const scheduled_wind = game.game_mode === "tonpuu"
        ? "east"
        : "south";

    const extension_wind = game.game_mode === "tonpuu"
        ? "south"
        : "west";

    const scheduled_index = round_winds.indexOf(
        scheduled_wind
    );

    const current_index = round_winds.indexOf(
        game.round_wind
    );

    const is_all_last =
        game.round_wind === scheduled_wind &&
        game.round_number === 4;

    const is_extension =
        current_index > scheduled_index;

    const reached_target =
        leader.score >= options.target_score;

    const dealer_is_leader =
        leader.player_id === dealer.id;

    const is_draw =
        game.round_result.type === "exhaustive_draw";

    if (is_all_last) {
        if (
            progression.dealer_continues &&
            dealer_is_leader &&
            reached_target
        ) {
            if (
                (!is_draw && options.agari_yame) ||
                (is_draw && options.tenpai_yame)
            ) {
                return "dealer_top_finish";
            }
        }

        if (
            !progression.dealer_continues &&
            reached_target
        ) {
            return "scheduled_finish";
        }
    }

    if (is_extension && reached_target) {
        return "extension_target_reached";
    }

    if (
        game.round_wind === extension_wind &&
        game.round_number === 4 &&
        !progression.dealer_continues
    ) {
        return "extension_limit";
    }

    if (progression.round_wind === null) {
        return "round_limit";
    }

    return null;
}

function finish_match(game, reason) {
    const total_before = get_total_points(game);

    const rankings = get_rankings(game);

    const leader = game.players.find(
        (player) => player.id === rankings[0].player_id
    );

    const remaining_riichi_bonus =
        game.riichi_sticks * 1000;

    leader.score += remaining_riichi_bonus;

    game.riichi_sticks = 0;

    const total_after = get_total_points(game);

    if (total_before !== total_after) {
        throw new Error("대국 종료 전후 총점이 일치하지 않습니다.");
    }

    game.status = "match_end";

    game.turn_phase = "finished";

    game.match_result = {
        reason: reason,
        game_mode: game.game_mode,
        rankings: get_rankings(game),
        remaining_riichi_bonus: remaining_riichi_bonus,
        total_before: total_before,
        total_after: total_after,
        rounds_played: game.round_history.length
    };

    return game.match_result;
}

function start_next_round(game, progression) {
    const wall = create_wall(
        game.match_options.use_red_dora
    );

    const players = game.players.map((previous, index) => {
        const seat_index = (
            index -
            progression.dealer_index +
            4
        ) % 4;

        const player = create_player(
            previous.id,
            previous.nickname,
            seat_winds[seat_index]
        );

        player.score = previous.score;

        return player;
    });

    for (let round = 0; round < 13; round++) {
        for (let offset = 0; offset < 4; offset++) {
            const player_index = (
                progression.dealer_index + offset
            ) % 4;

            players[player_index].hand.push(
                wall.live_wall.pop()
            );
        }
    }

    for (const player of players) {
        sort_hand(player.hand);
    }

    players[progression.dealer_index].drawn_tile =
        wall.live_wall.pop();

    game.players = players;

    game.status = "playing";

    game.round_wind = progression.round_wind;

    game.round_number = progression.round_number;

    game.honba = progression.honba;

    game.dealer_index = progression.dealer_index;

    game.current_player_index = progression.dealer_index;

    game.turn_phase = "discard";

    game.turn_number = 0;

    game.live_wall = wall.live_wall;

    game.dead_wall = wall.dead_wall;

    game.dora_indicators = [
        wall.dead_wall[4]
    ];

    game.ura_dora_indicators = [
        wall.dead_wall[5]
    ];

    game.kan_count = 0;

    game.last_discard = null;

    game.pending_riichi = null;

    game.reaction_window = null;

    game.round_result = null;

    game.winner = null;

    game.is_settled = false;

    return game;
}

function advance_round(game) {
    if (!game.match_initialized) {
        throw new Error("대국이 초기화되지 않았습니다.");
    }

    if (game.status !== "round_end") {
        throw new Error("종료된 국만 전환할 수 있습니다.");
    }

    if (!game.is_settled) {
        throw new Error("점수 정산이 완료되지 않았습니다.");
    }

    if (!game.round_result) {
        throw new Error("국 종료 결과가 존재하지 않습니다.");
    }

    const progression = get_round_progression(game);

    const end_reason = get_match_end_reason(
        game,
        progression
    );

    game.round_history.push({
        round_wind: game.round_wind,
        round_number: game.round_number,
        honba: game.honba,
        dealer_index: game.dealer_index,
        result: structuredClone(game.round_result)
    });

    if (end_reason) {
        return finish_match(
            game,
            end_reason
        );
    }

    return start_next_round(
        game,
        progression
    );
}

module.exports = {
    initialize_match,
    get_rankings,
    get_dealer_continues,
    get_round_progression,
    get_match_end_reason,
    finish_match,
    start_next_round,
    advance_round
};