const {
    is_tenpai
} = require("../rules/hand");

const {
    get_total_points
} = require("./settlement");

function get_tenpai_players(game) {
    return game.players.filter((player) => {
        return is_tenpai(
            player.hand,
            player.melds
        );
    });
}

function settle_exhaustive_draw(game) {
    if (game.status !== "round_end") {
        throw new Error("종료된 국만 정산할 수 있습니다.");
    }

    if (game.is_settled) {
        throw new Error("이미 정산된 국입니다.");
    }

    if (
        game.round_result?.type !== "exhaustive_draw"
    ) {
        throw new Error("유국 상태가 아닙니다.");
    }

    if (game.live_wall.length !== 0) {
        throw new Error("일반 패산이 남아 있습니다.");
    }

    const total_before = get_total_points(game);

    const tenpai_players = get_tenpai_players(game);

    const tenpai_ids = tenpai_players.map(
        (player) => player.id
    );

    const noten_players = game.players.filter(
        (player) => !tenpai_ids.includes(player.id)
    );

    const noten_ids = noten_players.map(
        (player) => player.id
    );

    const tenpai_count = tenpai_players.length;

    const noten_count = noten_players.length;

    let tenpai_payment = 0;

    let noten_payment = 0;

    if (
        tenpai_count > 0 &&
        noten_count > 0
    ) {
        tenpai_payment = 3000 / tenpai_count;

        noten_payment = 3000 / noten_count;
    }

    const score_changes = game.players.map((player) => {
        const is_player_tenpai = tenpai_ids.includes(
            player.id
        );

        const change = is_player_tenpai
            ? tenpai_payment
            : -noten_payment;

        return {
            player_id: player.id,
            is_tenpai: is_player_tenpai,
            previous_score: player.score,
            change: change === 0 ? 0 : change,
            current_score: player.score + change
        };
    });

    const total_after = score_changes.reduce(
        (total, item) => total + item.current_score,
        0
    ) + game.riichi_sticks * 1000;

    if (total_before !== total_after) {
        throw new Error("유국 정산 전후 총점이 일치하지 않습니다.");
    }

    for (const player of game.players) {
        const result = score_changes.find(
            (item) => item.player_id === player.id
        );

        player.score = result.current_score;
    }

    const dealer = game.players[game.dealer_index];

    const dealer_continues = tenpai_ids.includes(
        dealer.id
    );

    game.is_settled = true;

    game.turn_phase = "finished";

    game.reaction_window = null;

    game.round_result = {
        type: "exhaustive_draw",
        tenpai_ids: tenpai_ids,
        tenpai_indices: game.players.flatMap((player, index) => tenpai_ids.includes(player.id) ? [index] : []),
        noten_ids: noten_ids,
        tenpai_count: tenpai_count,
        noten_count: noten_count,
        tenpai_payment: tenpai_payment,
        noten_payment: noten_payment,
        dealer_continues: dealer_continues,
        score_changes: score_changes,
        carried_riichi_sticks: game.riichi_sticks,
        total_before: total_before,
        total_after: total_after
    };

    return game.round_result;
}

module.exports = {
    get_tenpai_players,
    settle_exhaustive_draw
};