const {
    can_kyuushu_kyuuhai,
    is_sancha_hou,
    get_abortive_draw_reason
} = require("../rules/abortive_draw");

const {
    confirm_riichi,
    cancel_riichi
} = require("./riichi");

function validate_abortive_draw(game) {
    if (game.status !== "playing") {
        throw new Error("진행 중인 국이 아닙니다.");
    }
}

function finish_abortive_draw(game, reason, player_index = null) {
    const result = {
        type: "abortive_draw",
        reason: reason,
        player_index: player_index,
        dealer_continues: true,
        score_changes: game.players.map((player) => ({
            player_id: player.id,
            before: player.score,
            after: player.score,
            delta: 0
        })),
        riichi_sticks: game.riichi_sticks,
        next_honba: game.honba + 1
    };

    game.pending_riichi = null;
    game.reaction_window = null;
    game.status = "round_end";
    game.turn_phase = "finished";
    game.round_result = result;

    return result;
}

function declare_kyuushu_kyuuhai(game, player_id) {
    validate_abortive_draw(game);

    if (!can_kyuushu_kyuuhai(game, player_id)) {
        throw new Error("구종구패를 선언할 수 없습니다.");
    }

    return finish_abortive_draw(
        game,
        "kyuushu_kyuuhai",
        game.players.findIndex((player) => player.id === player_id)
    );
}

function resolve_abortive_draw(game) {
    validate_abortive_draw(game);

    if (game.turn_phase !== "reaction") {
        throw new Error("도중유국을 확정할 수 없는 단계입니다.");
    }

    const reaction_window = game.reaction_window;

    if (!reaction_window) {
        throw new Error("행동 선택 정보가 없습니다.");
    }

    const participants = reaction_window.participants;

    if (participants.some((participant) => !participant.response)) {
        throw new Error("아직 행동 선택이 완료되지 않았습니다.");
    }

    const ron_player_ids = participants.filter((participant) => {
        return participant.response.type === "ron";
    }).map((participant) => {
        return participant.player_id;
    });

    if (ron_player_ids.length > 0) {
        if (is_sancha_hou(game, ron_player_ids)) {
            cancel_riichi(game);

            return finish_abortive_draw(
                game,
                "sancha_hou"
            );
        }

        return null;
    }

    if (game.pending_riichi) {
        confirm_riichi(game);
    }

    const reason = get_abortive_draw_reason(game);

    if (!reason) {
        return null;
    }

    return finish_abortive_draw(
        game,
        reason
    );
}

module.exports = {
    declare_kyuushu_kyuuhai,
    resolve_abortive_draw
};