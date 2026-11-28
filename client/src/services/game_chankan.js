import { get_ron_candidate } from "./game_win";
import { get_available_actions } from "./game_meld";

export function create_chankan_reaction(game, player_index, requested_candidate) {
    if (
        game.status !== "playing" ||
        game.turn_phase !== "discard" ||
        game.current_player_index !== player_index ||
        !["ankan", "kakan"].includes(requested_candidate.type)
    ) {
        return game;
    }

    const player = game.players[player_index];
    const actions = get_available_actions(game, player_index);
    const candidate = actions[requested_candidate.type].find((current) =>
        current.meld_index === requested_candidate.meld_index &&
        current.tile_ids.length === requested_candidate.tile_ids.length &&
        current.tile_ids.every((id) => requested_candidate.tile_ids.includes(id))
    );

    if (!candidate) {
        return game;
    }

    const available_tiles = [
        ...player.hand,
        ...(player.drawn_tile ? [player.drawn_tile] : [])
    ];
    const tile = available_tiles.find((current) => candidate.tile_ids.includes(current.id));

    if (!tile) {
        return game;
    }

    return {
        ...game,
        turn_phase: "reaction",
        pending_kan: {
            player_index,
            candidate,
            tile,
            previous_last_discard: game.last_discard,
            previous_last_action: game.last_action
        },
        last_discard: {
            tile,
            player_id: player.id,
            player_index,
            discard_index: null,
            is_chankan: true,
            is_houtei: false,
            is_called: false,
            is_tsumogiri: player.drawn_tile?.id === tile.id,
            is_riichi_declaration: false,
            turn_number: game.turn_number
        },
        last_action: {
            type: candidate.type,
            player_index,
            tiles: [tile]
        }
    };
}

export function is_chankan_reaction(game) {
    return game.status === "playing" &&
        game.turn_phase === "reaction" &&
        Boolean(game.pending_kan) &&
        game.last_discard?.is_chankan === true;
}

export function get_chankan_candidates(game) {
    if (!is_chankan_reaction(game)) {
        return [];
    }

    const source_index = game.pending_kan.player_index;
    const is_ankan = game.pending_kan.candidate.type === "ankan";

    return game.players.map((_, player_index) => {
        if (player_index === source_index) {
            return null;
        }

        const candidate = get_ron_candidate(game, player_index);

        if (!candidate) {
            return null;
        }

        if (is_ankan && candidate.evaluation.pattern?.type !== "thirteen_orphans") {
            return null;
        }

        return candidate;
    }).filter(Boolean).sort((first, second) =>
        (first.player_index - source_index + 4) % 4 -
        (second.player_index - source_index + 4) % 4
    );
}

export function get_chankan_actions(game, player_index) {
    return {
        chi: [],
        pon: [],
        daiminkan: [],
        ankan: [],
        kakan: [],
        riichi: [],
        tsumo: [],
        kyuushu_kyuuhai: [],
        ron: get_chankan_candidates(game).filter((candidate) => candidate.player_index === player_index)
    };
}

export function confirm_pending_kan(game, execute_kan) {
    if (!is_chankan_reaction(game)) {
        return game;
    }

    const pending = game.pending_kan;
    const working_game = {
        ...game,
        pending_kan: null,
        turn_phase: "discard",
        last_discard: pending.previous_last_discard,
        last_action: pending.previous_last_action
    };
    const next_game = execute_kan(working_game, pending.player_index, pending.candidate);

    return next_game === working_game ? game : next_game;
}
