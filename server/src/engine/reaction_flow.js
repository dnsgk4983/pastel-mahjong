const { execute_kakan, validate_kakan, execute_ankan, validate_ankan } = require("./kan");
const { sort_hand } = require("./game");

const {
    create_reaction_window,
    submit_reaction,
    is_reaction_ready,
    resolve_reactions
} = require("./reactions");

const {
    resolve_abortive_draw
} = require("./abortive_draw");

function resolve_reaction_flow(game) {
    if (game.status !== "playing") {
        throw new Error("진행 중인 국이 아닙니다.");
    }

    if (game.turn_phase !== "reaction") {
        throw new Error("행동 선택 단계가 아닙니다.");
    }

    if (!game.reaction_window) {
        throw new Error("행동 선택 정보가 없습니다.");
    }

    if (!is_reaction_ready(game)) {
        throw new Error("행동 선택이 완료되지 않았습니다.");
    }

    if (game.pending_kakan) {
        const pending = game.pending_kakan;
        const has_ron = game.reaction_window.participants.some(
            (participant) => participant.response.type === "ron"
        );
        if (has_ron) {
            const result = resolve_abortive_draw(game);
            if (result) {
                game.pending_kakan = null;
                game.last_discard = null;
                return result;
            }
            const result_ron = resolve_reactions(game);
            const player = game.players[game.current_player_index];
            player.hand = [...player.hand, player.drawn_tile].filter(
                (tile) => tile && tile.id !== pending.robbed_tile_id
            );
            sort_hand(player.hand);
            player.drawn_tile = null;
            game.pending_kakan = null;
            return result_ron;
        }
        game.pending_kakan = null;
        game.reaction_window = null;
        game.last_discard = null;
        game.turn_phase = "discard";
        return {
            type: pending.type ?? "kakan",
            meld: (pending.type === "ankan" ? execute_ankan : execute_kakan)(game, pending.player_id, pending.tile_ids)
        };
    }

    const result = resolve_abortive_draw(game);

    if (result) {
        return result;
    }

    return resolve_reactions(game);
}

function open_reaction_flow(game, can_win) {
    if (typeof can_win !== "function") {
        throw new Error("화료 판정 함수가 필요합니다.");
    }

    create_reaction_window(game, can_win);

    if (is_reaction_ready(game)) {
        return {
            is_resolved: true,
            result: resolve_reaction_flow(game)
        };
    }

    return {
        is_resolved: false,
        result: null
    };
}

function submit_reaction_flow(
    game,
    player_id,
    type,
    tile_ids = []
) {
    submit_reaction(
        game,
        player_id,
        type,
        tile_ids
    );

    if (!is_reaction_ready(game)) {
        return {
            is_resolved: false,
            result: null
        };
    }

    return {
        is_resolved: true,
        result: resolve_reaction_flow(game)
    };
}

function open_kakan_flow(game, player_id, tile_ids, can_win) {
    const candidate = validate_kakan(game, player_id, tile_ids);
    const tile = candidate.tiles.find((item) => item.id === tile_ids[0]);
    game.pending_kakan = { player_id, tile_ids: [...tile_ids], type: "kakan", robbed_tile_id: tile.id };
    game.last_discard = {
        player_id,
        player_index: game.current_player_index,
        tile
    };
    game.turn_phase = "reaction";
    return open_reaction_flow(game, can_win);
}

function open_ankan_flow(game, player_id, tile_ids, can_win) {
    const candidate = validate_ankan(game, player_id, tile_ids);
    const tile = candidate.tiles.find((item) => item.id === game.players[game.current_player_index].drawn_tile.id) ?? candidate.tiles[0];
    game.pending_kakan = {
        player_id,
        tile_ids: [...tile_ids],
        type: "ankan",
        robbed_tile_id: tile.id
    };
    game.last_discard = {
        player_id,
        player_index: game.current_player_index,
        tile
    };
    game.turn_phase = "reaction";
    return open_reaction_flow(game, can_win);
}

module.exports = {
    open_ankan_flow,
    open_kakan_flow,
    resolve_reaction_flow,
    open_reaction_flow,
    submit_reaction_flow
};