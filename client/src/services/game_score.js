import {
    apply_dora
} from "./game_dora";

import {
    calculate_fu
} from "./game_fu";

function round_up_hundred(value) {
    return Math.ceil(value / 100) * 100;
}

function create_base_result(
    base_points,
    limit,
    limit_name
) {
    return {
        base_points: base_points,
        limit: limit,
        limit_name: limit_name
    };
}

export function calculate_base_points({
    han = 0,
    fu = 0,
    yakuman = 0,
    use_kazoe_yakuman = true,
    use_kiriage_mangan = false
} = {}) {
    if (yakuman > 0) {
        return create_base_result(
            8000 * yakuman,
            "yakuman",
            yakuman === 1
                ? "역만"
                : `${yakuman}배 역만`
        );
    }

    if (han <= 0 || fu <= 0) {
        return create_base_result(
            0,
            null,
            null
        );
    }

    if (han >= 13) {
        if (use_kazoe_yakuman) {
            return create_base_result(
                8000,
                "kazoe_yakuman",
                "헤아림 역만"
            );
        }

        return create_base_result(
            6000,
            "sanbaiman",
            "삼배만"
        );
    }

    if (han >= 11) {
        return create_base_result(
            6000,
            "sanbaiman",
            "삼배만"
        );
    }

    if (han >= 8) {
        return create_base_result(
            4000,
            "baiman",
            "배만"
        );
    }

    if (han >= 6) {
        return create_base_result(
            3000,
            "haneman",
            "하네만"
        );
    }

    const raw_base_points =
        fu * Math.pow(2, han + 2);

    const is_kiriage =
        use_kiriage_mangan &&
        (
            (han === 4 && fu === 30) ||
            (han === 3 && fu === 60)
        );

    if (
        han >= 5 ||
        raw_base_points >= 2000 ||
        is_kiriage
    ) {
        return create_base_result(
            2000,
            "mangan",
            "만관"
        );
    }

    return create_base_result(
        raw_base_points,
        null,
        null
    );
}

export function calculate_score({
    han = 0,
    fu = 0,
    yakuman = 0,
    is_dealer = false,
    win_type = "ron",
    honba = 0,
    riichi_sticks = 0,
    use_kazoe_yakuman = true,
    use_kiriage_mangan = false
} = {}) {
    if (
        !["ron", "tsumo"].includes(win_type)
    ) {
        return null;
    }

    const base_result = calculate_base_points({
        han: han,
        fu: fu,
        yakuman: yakuman,
        use_kazoe_yakuman:
            use_kazoe_yakuman,
        use_kiriage_mangan:
            use_kiriage_mangan
    });

    const base_points =
        base_result.base_points;

    if (base_points <= 0) {
        return null;
    }

    const riichi_bonus =
        riichi_sticks * 1000;

    let ron_payment = 0;

    let dealer_payment = 0;

    let non_dealer_payment = 0;

    let hand_points = 0;

    let honba_bonus = 0;

    if (win_type === "ron") {
        const multiplier =
            is_dealer ? 6 : 4;

        hand_points = round_up_hundred(
            base_points * multiplier
        );

        honba_bonus = honba * 300;

        ron_payment =
            hand_points + honba_bonus;
    }

    if (win_type === "tsumo") {
        const honba_payment =
            honba * 100;

        honba_bonus = honba_payment * 3;

        if (is_dealer) {
            const payment =
                round_up_hundred(
                    base_points * 2
                );

            hand_points = payment * 3;

            non_dealer_payment =
                payment + honba_payment;
        } else {
            const dealer_base_payment =
                round_up_hundred(
                    base_points * 2
                );

            const non_dealer_base_payment =
                round_up_hundred(
                    base_points
                );

            hand_points =
                dealer_base_payment +
                non_dealer_base_payment * 2;

            dealer_payment =
                dealer_base_payment +
                honba_payment;

            non_dealer_payment =
                non_dealer_base_payment +
                honba_payment;
        }
    }

    const payment_total =
        hand_points + honba_bonus;

    const total_points =
        payment_total + riichi_bonus;

    return {
        ...base_result,
        han: han,
        fu: fu,
        yakuman: yakuman,
        is_dealer: is_dealer,
        win_type: win_type,
        honba: honba,
        riichi_sticks: riichi_sticks,
        hand_points: hand_points,
        honba_bonus: honba_bonus,
        riichi_bonus: riichi_bonus,
        ron_payment: ron_payment,
        dealer_payment: dealer_payment,
        non_dealer_payment:
            non_dealer_payment,
        payment_total: payment_total,
        total_points: total_points
    };
}

export function evaluate_scored_win(
    game,
    candidate,
    options = {}
) {
    if (
        !candidate ||
        !candidate.evaluation?.valid ||
        !["ron", "tsumo"].includes(candidate.type)
    ) {
        return null;
    }

    const player =
        game.players[candidate.player_index];

    if (!player) {
        return null;
    }

    const evaluations =
        candidate.evaluation.evaluations?.length > 0
            ? candidate.evaluation.evaluations
            : [candidate.evaluation];

    const scored_evaluations = [];

    for (const evaluation of evaluations) {
        const dora_evaluation = apply_dora(
            game,
            player,
            candidate.winning_tile,
            evaluation
        );

        if (!dora_evaluation?.valid) {
            continue;
        }

        const fu_result = calculate_fu(
            game,
            player,
            dora_evaluation,
            candidate.type
        );

        const score = calculate_score({
            han: dora_evaluation.total_han,
            fu: fu_result.fu,
            yakuman: dora_evaluation.yakuman,
            is_dealer:
                player.seat_wind === "east",
            win_type: candidate.type,
            honba: game.honba ?? 0,
            riichi_sticks:
                game.riichi_sticks ?? 0,
            use_kazoe_yakuman:
                options.use_kazoe_yakuman ?? true,
            use_kiriage_mangan:
                options.use_kiriage_mangan ?? false
        });

        if (!score) {
            continue;
        }

        scored_evaluations.push({
            ...dora_evaluation,
            ...fu_result,
            score: score
        });
    }

    scored_evaluations.sort(
        (first, second) => {
            const score_difference =
                second.score.hand_points -
                first.score.hand_points;

            if (score_difference !== 0) {
                return score_difference;
            }

            const yakuman_difference =
                second.yakuman -
                first.yakuman;

            if (yakuman_difference !== 0) {
                return yakuman_difference;
            }

            const han_difference =
                second.total_han -
                first.total_han;

            if (han_difference !== 0) {
                return han_difference;
            }

            return second.fu - first.fu;
        }
    );

    if (scored_evaluations.length === 0) {
        return null;
    }

    return {
        ...candidate,
        evaluation: scored_evaluations[0],
        evaluations: scored_evaluations,
        score: scored_evaluations[0].score
    };
}

export function get_score_name(score) {
    if (!score) {
        return "";
    }

    if (score.limit_name) {
        return score.limit_name;
    }

    return `${score.fu}부 ${score.han}판`;
}