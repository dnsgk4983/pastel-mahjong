const {
    evaluate_yaku
} = require("./yaku");

const {
    calculate_dora
} = require("./dora");

const {
    get_winning_patterns
} = require("./decomposition");

const {
    evaluate_advanced_yaku
} = require("./advanced_yaku");

const {
    calculate_fu
} = require("./fu");

const {
    calculate_score
} = require("./score");

function merge_yaku(base, advanced, pattern) {
    if (base.yakuman > 0 || advanced.yakuman > 0) {
        const yakuman_yaku = [
            ...base.yaku,
            ...advanced.yaku
        ].filter(
            (item) => item.yakuman > 0
        );

        return {
            yaku: yakuman_yaku,
            han: 0,
            yakuman: yakuman_yaku.reduce(
                (total, item) =>
                    total + item.yakuman,
                0
            )
        };
    }

    const base_yaku = base.yaku.filter((item) => {
        if (
            item.id === "chiitoitsu" &&
            pattern.type !== "seven_pairs"
        ) {
            return false;
        }

        return true;
    });

    const yaku = [
        ...base_yaku,
        ...advanced.yaku
    ];

    return {
        yaku: yaku,
        han: yaku.reduce(
            (total, item) => total + item.han,
            0
        ),
        yakuman: 0
    };
}

function evaluate_win_patterns(game, candidate) {
    if (!candidate) {
        return [];
    }

    if (
        candidate.type !== "ron" &&
        candidate.type !== "tsumo"
    ) {
        return [];
    }

    const player = game.players.find(
        (item) => item.id === candidate.player_id
    );

    if (!player) {
        return [];
    }

    const patterns = get_winning_patterns(
        player.hand,
        candidate.winning_tile,
        player.melds,
        candidate.type
    );

    if (patterns.length === 0) {
        return [];
    }

    const base = evaluate_yaku(
        game,
        candidate
    );

    const calculated_dora = calculate_dora(
        game,
        player,
        candidate.winning_tile
    );

    const results = [];

    for (const pattern of patterns) {
        const advanced = evaluate_advanced_yaku(
            game,
            player,
            pattern
        );

        const merged = merge_yaku(
            base,
            advanced,
            pattern
        );

        if (
            merged.han === 0 &&
            merged.yakuman === 0
        ) {
            continue;
        }

        const dora = merged.yakuman > 0
            ? {
                dora: 0,
                red_dora: 0,
                ura_dora: 0,
                total: 0
            }
            : calculated_dora;

        const result = {
            type: candidate.type,
            player_id: player.id,
            winning_tile: candidate.winning_tile,
            pattern: pattern,
            yaku: merged.yaku,
            yaku_han: merged.han,
            dora: dora,
            total_han: merged.han + dora.total,
            yakuman: merged.yakuman
        };

        const fu_result = calculate_fu(
            game,
            player,
            result
        );

        result.fu = fu_result.fu;

        result.raw_fu = fu_result.raw_fu;

        result.fu_details = fu_result.details;

        result.score = calculate_score({
            han: result.total_han,
            fu: result.fu,
            yakuman: result.yakuman,
            is_dealer: player.seat_wind === "east",
            type: candidate.type,
            honba: game.honba ?? 0,
            riichi_sticks: game.riichi_sticks ?? 0,
            options: game.scoring_options ?? {}
        });

        results.push(result);
    }

    return results;
}

function evaluate_win(game, candidate) {
    const results = evaluate_win_patterns(
        game,
        candidate
    );

    if (results.length === 0) {
        return null;
    }

    results.sort((first, second) => {
        const score_difference =
            second.score.hand_points -
            first.score.hand_points;

        if (score_difference !== 0) {
            return score_difference;
        }

        const yakuman_difference =
            second.yakuman - first.yakuman;

        if (yakuman_difference !== 0) {
            return yakuman_difference;
        }

        const han_difference =
            second.total_han - first.total_han;

        if (han_difference !== 0) {
            return han_difference;
        }

        return second.fu - first.fu;
    });

    return results[0];
}

function can_win(game, candidate) {
    return evaluate_win(
        game,
        candidate
    ) !== null;
}

module.exports = {
    evaluate_win_patterns,
    evaluate_win,
    can_win
};