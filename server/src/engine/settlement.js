const {
    calculate_score
} = require("../rules/score");

function get_total_points(game) {
    return game.players.reduce(
        (total, player) => total + player.score,
        0
    ) + game.riichi_sticks * 1000;
}

function settle_win(game, evaluations, from_player_id = null) {
    if (game.status !== "round_end") {
        throw new Error("종료된 국만 정산할 수 있습니다.");
    }

    if (game.is_settled) {
        throw new Error("이미 정산된 국입니다.");
    }

    if (
        !Array.isArray(evaluations) ||
        evaluations.length === 0
    ) {
        throw new Error("화료 결과가 존재하지 않습니다.");
    }

    const type = evaluations[0].type;

    if (type !== "ron" && type !== "tsumo") {
        throw new Error("잘못된 화료 방식입니다.");
    }

    if (
        evaluations.some(
            (item) => item.type !== type
        )
    ) {
        throw new Error("화료 방식이 일치하지 않습니다.");
    }

    const winner_ids = evaluations.map(
        (item) => item.player_id
    );

    if (new Set(winner_ids).size !== winner_ids.length) {
        throw new Error("화료자가 중복되었습니다.");
    }

    if (
        winner_ids.some(
            (id) => !game.players.some(
                (player) => player.id === id
            )
        )
    ) {
        throw new Error("존재하지 않는 화료자입니다.");
    }

    if (type === "tsumo" && evaluations.length !== 1) {
        throw new Error("쯔모 화료자는 한 명이어야 합니다.");
    }

    const source_index = game.players.findIndex(
        (player) => player.id === from_player_id
    );

    if (type === "ron") {
        if (source_index === -1) {
            throw new Error("방총자가 존재하지 않습니다.");
        }

        if (winner_ids.includes(from_player_id)) {
            throw new Error("방총자는 화료할 수 없습니다.");
        }
    }

    const ordered_evaluations = [...evaluations];

    if (type === "ron") {
        ordered_evaluations.sort((first, second) => {
            const first_index = game.players.findIndex(
                (player) => player.id === first.player_id
            );

            const second_index = game.players.findIndex(
                (player) => player.id === second.player_id
            );

            const first_distance =
                (first_index - source_index + 4) % 4;

            const second_distance =
                (second_index - source_index + 4) % 4;

            return first_distance - second_distance;
        });
    }

    const total_before = get_total_points(game);

    const changes = new Map(
        game.players.map(
            (player) => [player.id, 0]
        )
    );

    const winners = [];

    function add_change(player_id, points) {
        changes.set(
            player_id,
            changes.get(player_id) + points
        );
    }

    function transfer(from_id, to_id, points) {
        add_change(from_id, -points);

        add_change(to_id, points);
    }

    for (
        let index = 0;
        index < ordered_evaluations.length;
        index++
    ) {
        const evaluation = ordered_evaluations[index];

        const winner = game.players.find(
            (player) => player.id === evaluation.player_id
        );

        const is_dealer = winner.seat_wind === "east";

        const score = calculate_score({
            han: evaluation.total_han,
            fu: evaluation.fu,
            yakuman: evaluation.yakuman,
            is_dealer: is_dealer,
            type: type,
            honba: game.honba,
            riichi_sticks: index === 0
                ? game.riichi_sticks
                : 0,
            options: game.scoring_options ?? {}
        });

        if (type === "ron") {
            transfer(
                from_player_id,
                winner.id,
                score.ron_payment
            );
        } else {
            for (const player of game.players) {
                if (player.id === winner.id) {
                    continue;
                }

                const payment =
                    !is_dealer &&
                    player.seat_wind === "east"
                        ? score.dealer_payment
                        : score.non_dealer_payment;

                transfer(
                    player.id,
                    winner.id,
                    payment
                );
            }
        }

        add_change(
            winner.id,
            score.riichi_bonus
        );

        winners.push({
            ...evaluation,
            score: score
        });
    }

    const score_changes = game.players.map((player) => {
        const change = changes.get(player.id);

        return {
            player_id: player.id,
            previous_score: player.score,
            change: change,
            current_score: player.score + change
        };
    });

    const total_after = score_changes.reduce(
        (total, item) => total + item.current_score,
        0
    );

    if (total_before !== total_after) {
        throw new Error("정산 전후 총점이 일치하지 않습니다.");
    }

    for (const player of game.players) {
        player.score += changes.get(player.id);
    }

    game.riichi_sticks = 0;

    game.is_settled = true;

    game.round_result = {
        type: type,
        winners: winners,
        dealer_continues: winners.some((winner) => winner.player_id === game.players[game.dealer_index].id),
        from_player_id: from_player_id,
        score_changes: score_changes,
        total_before: total_before,
        total_after: total_after
    };

    return game.round_result;
}

module.exports = {
    get_total_points,
    settle_win
};