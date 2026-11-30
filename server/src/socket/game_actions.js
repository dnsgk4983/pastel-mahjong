const { declare_kyuushu_kyuuhai } = require("../engine/abortive_draw");
const { choose_discard } = require("./ai_discard");
const { draw_tile, discard_tile } = require("../engine/turn");
const { open_reaction_flow, submit_reaction_flow, open_kakan_flow, open_ankan_flow } = require("../engine/reaction_flow");
const { can_win, evaluate_win } = require("../rules/evaluation");
const { settle_win } = require("../engine/settlement");
const { settle_exhaustive_draw } = require("../engine/draw");
const { execute_tsumo, get_valid_tsumo } = require("../engine/win");
const { declare_riichi } = require("../engine/riichi");
const { advance_round } = require("../engine/round");

function record_score_changes(game, before) {
    if (game.status === "round_end" && game.round_result) {
        game.round_result.score_changes = game.players.map((player, index) => player.score - before[index]);
    }
}

function attach_win_details(game, evaluations) {
    for (const winner of game.round_result?.winners || []) {
        const player = game.players.find((item) => item.id === winner.player_id) ?? game.players[winner.player_index];
        const entry = evaluations.find((item) => item.player_id === player?.id);
        const detail = entry?.evaluation?.evaluation ?? entry?.evaluation;
        const existing = winner.evaluation;
        const evaluation = {
            ...detail,
            ...existing,
            yaku: existing?.yaku?.length ? existing.yaku : detail?.yaku ?? [],
            dora: {
                ...detail?.dora,
                ...existing?.dora,
                dora_indicators: game.dora_indicators ?? [],
                ura_dora_indicators: player?.is_riichi ? (game.ura_dora_indicators ?? []).slice(0, game.dora_indicators?.length ?? 0) : []
            }
        };
        winner.evaluation = evaluation;
    }
}

function finish_tsumo(game, id) {
    const before = game.players.map((player) => player.score);
    const player = game.players.find((item) => item.id === id);
    const candidate = { type: "tsumo", player_id: id, winning_tile: player.drawn_tile, is_rinshan: player.is_rinshan === true };
    const evaluation = evaluate_win(game, candidate);
    execute_tsumo(game, id);
    attach_win_details(game, [{ player_id: id, evaluation }]);
    record_score_changes(game, before);
}

function mark_riichi(game, id, tile_id) {
    declare_riichi(game, id, tile_id);
    game.last_action = { type: game.pending_riichi?.is_double_riichi ? "double_riichi" : "riichi", player_id: id, turn_number: game.turn_number };
}

function settle(game) {
    if (game.status !== "round_end" || game.is_settled) {
        return;
    }
    const before = game.players.map((player) => player.score);
    if (game.round_result.type === "exhaustive_draw") {
        settle_exhaustive_draw(game);
    } else if (game.round_result.type === "abortive_draw") {
        game.is_settled = true;
    } else if (game.round_result.type === "ron") {
        const result = game.round_result;
        const evaluations = result.winners.map(function(candidate) {
            return evaluate_win(game, candidate);
        });
        settle_win(game, evaluations, result.from_player_id);
        attach_win_details(game, evaluations.map((evaluation, index) => ({ player_id: result.winners[index].player_id, evaluation })));
    }
    record_score_changes(game, before);
}

function progress(game, members, limit = 300, normal_step = false) {
    for (let step = 0; step < limit; step++) {
        settle(game);
        if (game.status !== "playing") {
            return;
        }
        if (game.turn_phase === "reaction") {
            const participant = game.reaction_window.participants.find(function(item) {
                return !item.response && members.some(function(member) {
                    return member.id === item.player_id && member.is_ai;
                });
            });
            if (!participant) {
                return;
            }
            submit_reaction_flow(game, participant.player_id, participant.options.ron.length && (limit !== 1 || normal_step || members.find((member) => member.id === participant.player_id)?.original_ai) ? "ron" : "pass");
            continue;
        }
        const player = game.players[game.current_player_index];
        if (game.turn_phase === "draw") {
            game.last_action = null;
            draw_tile(game, player.id);
            continue;
        }
        if (game.turn_phase !== "discard" || !members.some(function(member) {
            return member.id === player.id && member.is_ai;
        })) {
            return;
        }
        if ((limit !== 1 || normal_step || members.find((member) => member.id === player.id)?.original_ai) && get_valid_tsumo(game, player.id)) {
            finish_tsumo(game, player.id);
        } else if ((limit !== 1 || normal_step)) {
            const action = choose_discard(game, player);
            if (action.type === "riichi") {
                mark_riichi(game, player.id, action.tile_id);
            } else {
                discard_tile(game, player.id, action.tile_id);
            }
            open_reaction_flow(game, can_win);
        } else {
            const { get_tile_index } = require("../rules/hand");
            const tile = [player.drawn_tile, ...player.hand].find(function(item) {
                return item && !(player.forbidden_discard_indices ?? []).includes(get_tile_index(item));
            });
            if (!tile) {
                throw new Error("NO_LEGAL_DISCARD");
            }
            discard_tile(game, player.id, tile.id);
            open_reaction_flow(game, can_win);
        }
    }
    if (limit === 300) {
        throw new Error("PROGRESS_LIMIT");
    }
}

function apply_action(room, id, payload) {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        throw new Error("INVALID_ACTION");
    }
    if (payload.tile_ids !== undefined && (!Array.isArray(payload.tile_ids) || payload.tile_ids.length > 4 || !payload.tile_ids.every(Number.isInteger) || new Set(payload.tile_ids).size !== payload.tile_ids.length)) {
        throw new Error("INVALID_TILE_IDS");
    }
    const game = structuredClone(room.game);
    if (payload.type === "next_round") {
        if (game.status !== "round_end" || !game.is_settled) {
            throw new Error("ROUND_NOT_ENDED");
        }
        room.round_ready ??= new Set();
        room.round_ready.add(id);
        if (!room.players.filter((player) => !player.is_ai).every((player) => room.round_ready.has(player.id))) {
            return;
        }
        advance_round(game);
        game.last_action = null;
        room.round_ready.clear();
        room.round_start_at = Date.now() + 3000;
        room.round_transition = "cleanup";
    } else if (payload.type === "discard" || payload.type === "riichi") {
        if (!Number.isInteger(payload.tile_id)) {
            throw new Error("INVALID_TILE");
        }
        if (payload.type === "riichi") {
            mark_riichi(game, id, payload.tile_id);
        } else {
            discard_tile(game, id, payload.tile_id);
        }
        open_reaction_flow(game, can_win);
    } else if (payload.type === "ankan" || payload.type === "kakan") {
        if (!Array.isArray(payload.tile_ids)) {
            throw new Error("INVALID_TILE_IDS");
        }
        if (payload.type === "ankan") {
            open_ankan_flow(game, id, payload.tile_ids, can_win);
        } else {
            open_kakan_flow(game, id, payload.tile_ids, can_win);
        }
    } else if (payload.type === "kyuushu_kyuuhai") {
        declare_kyuushu_kyuuhai(game, id);
    } else if (payload.type === "tsumo") {
        finish_tsumo(game, id);
    } else if (["pass", "ron", "chi", "pon", "daiminkan"].includes(payload.type)) {
        submit_reaction_flow(game, id, payload.type, payload.tile_ids ?? []);
    } else {
        throw new Error("INVALID_ACTION");
    }
    settle(game);
    room.game = game;
}

module.exports = { apply_action, progress, settle };
