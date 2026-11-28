import {
    get_tile_order
} from "./tile";

export function is_terminal_or_honor(tile) {
    const tile_index = get_tile_order(tile);

    if (tile_index >= 27 && tile_index <= 33) {
        return true;
    }

    return (
        ["man", "pin", "sou"].includes(tile.type) &&
        (
            tile.number === 1 ||
            tile.number === 9
        )
    );
}

export function get_terminal_honor_count(player) {
    const tiles = [
        ...player.hand,
        ...(player.drawn_tile
            ? [player.drawn_tile]
            : [])
    ];

    const tile_indices = new Set(
        tiles
            .filter(is_terminal_or_honor)
            .map(get_tile_order)
    );

    return tile_indices.size;
}

export function can_kyuushu_kyuuhai(
    game,
    player_index
) {
    if (
        game.status !== "playing" ||
        game.turn_phase !== "discard" ||
        game.current_player_index !== player_index ||
        game.has_called
    ) {
        return false;
    }

    const player = game.players[player_index];

    if (
        !player ||
        !player.drawn_tile ||
        player.discards.length > 0 ||
        player.draw_count !== 1 ||
        player.melds.length > 0 ||
        player.is_riichi
    ) {
        return false;
    }

    return get_terminal_honor_count(player) >= 9;
}

export function get_kyuushu_candidate(
    game,
    player_index
) {
    if (
        !can_kyuushu_kyuuhai(
            game,
            player_index
        )
    ) {
        return null;
    }

    return {
        type: "kyuushu_kyuuhai",
        player_index: player_index,
        player_id: game.players[player_index].id,
        tile_ids: [],
        tiles: [],
        terminal_honor_count:
            get_terminal_honor_count(
                game.players[player_index]
            )
    };
}

export function get_abortive_draw_actions(
    game,
    player_index
) {
    const candidate = get_kyuushu_candidate(
        game,
        player_index
    );

    return {
        kyuushu_kyuuhai:
            candidate ? [candidate] : []
    };
}

export function settle_abortive_draw(
    game,
    reason,
    player_index = null
) {
    if (
        game.status !== "playing" ||
        game.is_settled
    ) {
        return game;
    }

    return {
        ...game,
        status: "round_end",
        turn_phase: "finished",
        is_settled: true,
        pending_riichi: null,
        last_action: null,
        round_result: {
            type: "abortive_draw",
            reason: reason,
            player_index: player_index,
            winners: [],
            tenpai_indices: [],
            score_changes: game.players.map(
                () => 0
            ),
            dealer_continues: true
        }
    };
}

export function declare_kyuushu_kyuuhai(
    game,
    player_index
) {
    if (
        !can_kyuushu_kyuuhai(
            game,
            player_index
        )
    ) {
        return game;
    }

    return settle_abortive_draw(
        game,
        "kyuushu_kyuuhai",
        player_index
    );
}

export function get_abortive_draw_name(reason) {
    const reason_names = {
        kyuushu_kyuuhai: "구종구패",
        suufon_renda: "사풍연타",
        suucha_riichi: "사가리치",
        suukan_sanra: "사깡산료",
        sanchahou: "삼가화"
    };

    return reason_names[reason] || "도중유국";
}