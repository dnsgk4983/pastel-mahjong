const {
    get_ron_candidate,
    get_tsumo_candidate
} = require("../rules/win");

const {
    evaluate_win
} = require("../rules/evaluation");

const {
    cancel_riichi
} = require("./riichi");

const {
    settle_win
} = require("./settlement");

function get_valid_tsumo(game, player_id) {
    const candidate = get_tsumo_candidate(
        game,
        player_id
    );

    if (!candidate) {
        return null;
    }

    return evaluate_win(
        game,
        candidate
    );
}

function get_valid_ron(game, player_id) {
    const candidate = get_ron_candidate(
        game,
        player_id
    );

    if (!candidate) {
        return null;
    }

    return evaluate_win(
        game,
        candidate
    );
}

function execute_tsumo(game, player_id) {
    const evaluation = get_valid_tsumo(
        game,
        player_id
    );

    if (!evaluation) {
        throw new Error("쯔모 화료할 수 없습니다.");
    }

    game.status = "round_end";

    game.turn_phase = "finished";

    game.reaction_window = null;

    return settle_win(
        game,
        [evaluation]
    );
}

function execute_ron(game, player_ids) {
    if (
        game.status !== "playing" ||
        game.turn_phase !== "reaction" ||
        !game.last_discard
    ) {
        throw new Error("론 화료할 수 없는 상태입니다.");
    }

    if (
        !Array.isArray(player_ids) ||
        player_ids.length === 0 ||
        player_ids.length > 3
    ) {
        throw new Error("잘못된 화료자 목록입니다.");
    }

    if (new Set(player_ids).size !== player_ids.length) {
        throw new Error("화료자가 중복되었습니다.");
    }

    const evaluations = [];

    for (const player_id of player_ids) {
        const evaluation = get_valid_ron(
            game,
            player_id
        );

        if (!evaluation) {
            throw new Error("론 화료할 수 없는 플레이어입니다.");
        }

        evaluations.push(evaluation);
    }

    const from_player_id = game.last_discard.player_id;

    cancel_riichi(game);

    game.status = "round_end";

    game.turn_phase = "finished";

    game.reaction_window = null;

    return settle_win(
        game,
        evaluations,
        from_player_id
    );
}

module.exports = {
    get_valid_tsumo,
    get_valid_ron,
    execute_tsumo,
    execute_ron
};