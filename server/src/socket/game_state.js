const { get_furiten_status } = require("../rules/furiten");
const { can_kyuushu_kyuuhai } = require("../rules/abortive_draw");
const { get_tile_index } = require("../rules/hand");
const { get_ankan_candidates, get_kakan_candidates } = require("../rules/calls");
const { get_riichi_candidates } = require("../rules/riichi");
const { get_valid_tsumo } = require("../engine/win");
const { randomUUID } = require("node:crypto");

const revisions = new WeakMap();

function get_revision(game) {
    if (!revisions.has(game)) {
        revisions.set(game, randomUUID());
    }
    return revisions.get(game);
}

function legal_actions(room, viewer_id) {
    const game = room.game;
    const player = game.players[game.current_player_index];
    if ((room.round_start_at ?? 0) > Date.now() || !room.begun || game.status !== "playing" || game.turn_phase !== "discard" || player.id !== viewer_id) {
        return null;
    }
    const tiles = player.is_riichi ? [player.drawn_tile] : [...player.hand, player.drawn_tile];
    return {
        discard: tiles.filter(function(tile) {
            return tile && !(player.forbidden_discard_indices ?? []).includes(get_tile_index(tile));
        }).map(function(tile) {
            return tile.id;
        }),
        riichi: get_riichi_candidates(game, viewer_id).map(function(candidate) {
            return candidate.tile_id;
        }),
        ankan: get_ankan_candidates(game, viewer_id).map(function(candidate) {
            return candidate.tile_ids;
        }),
        kakan: get_kakan_candidates(game, viewer_id).map(function(candidate) {
            return candidate.tile_ids;
        }),
        kyuushu_kyuuhai: can_kyuushu_kyuuhai(game, viewer_id),
        tsumo: Boolean(get_valid_tsumo(game, viewer_id))
    };
}

function game_snapshot(room, viewer_id) {
    const game = room.game;
    const result = game.status === "round_end" ? game.round_result : null;
    const reveal_indices = new Set([
        ...(result?.winners || []).map((winner) => winner.player_id ? game.players.findIndex((player) => player.id === winner.player_id) : winner.player_index),
        ...(result?.tenpai_indices || [])
    ]);
    return {
        code: room.code,
        room_id: room.room_id,
        match_id: room.match_id ?? null,
        revision: get_revision(game),
        begun: Boolean(room.begun),
        match_type: room.match_type ?? "friend",
        reward_confirmed: Boolean(room.reward_confirmed),
        round_result: result,
        last_action: game.last_action ?? null,
        last_discard: game.last_discard ?? null,
        round_ready_ids: [...(room.round_ready ?? [])],
        round_loading: (room.round_start_at ?? 0) > Date.now(),
        round_start_at: room.round_start_at ?? null,
        round_transition: room.round_transition ?? null,
        server_now: Date.now(),
        legal_actions: legal_actions(room, viewer_id),
        match_result: game.match_result ?? null,
        action_deadline: room.action_deadline ?? null,
        clock_id: room.action_deadline ? room.clock_id : null,
        clock_started: room.action_deadline ? room.clock_started : null,
        clock_bank: room.action_deadline ? room.clock_bank : null,
        clock_remaining: room.clock_banks?.[viewer_id] ?? 15000,
        status: game.status,
        game_mode: game.game_mode,
        round_wind: game.round_wind,
        round_number: game.round_number,
        honba: game.honba,
        riichi_sticks: game.riichi_sticks,
        dealer_index: game.dealer_index,
        current_player_index: game.current_player_index,
        turn_phase: game.turn_phase,
        turn_number: game.turn_number,
        remaining_tiles: game.live_wall.length,
        dora_indicators: game.dora_indicators,
        pending_kakan: game.pending_kakan ? {
            player_id: game.pending_kakan.player_id,
            type: game.pending_kakan.type ?? "kakan",
            tile: game.last_discard.tile
        } : null,
        reaction_options: game.reaction_window?.participants.find(function(item) {
            return item.player_id === viewer_id && !item.response;
        })?.options ?? null,
        players: game.players.map(function(player, index) {
            const member = room.players.find(function(item) {
                return item.id === player.id;
            });
            const state = {
                id: player.id,
                nickname: player.nickname,
                oshi_mark: member.oshi_mark ?? null,
                is_ai: member.is_ai,
                connected: member.connected,
                seat_wind: player.seat_wind,
                score: player.score,
                hand_count: player.hand.length,
                has_drawn_tile: player.drawn_tile !== null,
                discards: player.discards,
                melds: player.melds,
                is_riichi: player.is_riichi,
                is_double_riichi: player.is_double_riichi === true
            };
            if (player.id === viewer_id) {
                state.hand = player.hand;
                state.drawn_tile = player.drawn_tile;
                const furiten = get_furiten_status(player);
                state.is_furiten = furiten.active;
                state.is_temporary_furiten = furiten.temporary;
                state.is_riichi_furiten = furiten.riichi;
            }
            if (reveal_indices.has(index)) {
                state.hand = player.hand;
            }
            return state;
        })
    };
}

module.exports = { game_snapshot, get_revision };
