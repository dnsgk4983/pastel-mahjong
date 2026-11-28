const {
    get_chi_candidates,
    get_pon_candidates,
    get_daiminkan_candidates
} = require("../rules/calls");

const {
    get_ron_candidate
} = require("../rules/win");

const {
    register_ron_pass
} = require("../rules/furiten");

const {
    execute_call
} = require("./calls");

const {
    execute_daiminkan
} = require("./kan");

const {
    advance_turn
} = require("./turn");

const {
    cancel_riichi
} = require("./riichi");

const reaction_priorities = {
    pass: 0,
    chi: 1,
    pon: 2,
    daiminkan: 2,
    ron: 3
};

function get_reaction_options(game, player_id, can_win) {
    const ron_candidate = get_ron_candidate(
        game,
        player_id
    );

    const ron = ron_candidate &&
        can_win(game, ron_candidate)
        ? [ron_candidate]
        : [];

    if (game.pending_kakan) {
        return { ron, chi: [], pon: [], daiminkan: [] };
    }

    return {
        ron: ron,
        chi: get_chi_candidates(game, player_id),
        pon: get_pon_candidates(game, player_id),
        daiminkan: get_daiminkan_candidates(game, player_id)
    };
}

function create_reaction_window(game, can_win) {
    if (
        game.status !== "playing" ||
        game.turn_phase !== "reaction" ||
        !game.last_discard
    ) {
        throw new Error("행동 선택을 시작할 수 없습니다.");
    }

    if (game.reaction_window) {
        throw new Error("이미 진행 중인 행동 선택이 있습니다.");
    }

    if (typeof can_win !== "function") {
        throw new Error("화료 검증 함수가 필요합니다.");
    }

    const participants = [];

    for (const player of game.players) {
        if (player.id === game.last_discard.player_id) {
            continue;
        }

        const options = get_reaction_options(
            game,
            player.id,
            can_win
        );

        const has_options = Object.values(options).some(
            (items) => items.length > 0
        );

        if (!has_options) {
            continue;
        }

        participants.push({
            player_id: player.id,
            options: options,
            response: null
        });
    }

    game.reaction_window = {
        source_player_index: game.last_discard.player_index,
        source_tile_id: game.last_discard.tile.id,
        participants: participants
    };

    return game.reaction_window;
}

function is_same_selection(first_ids, second_ids) {
    return first_ids.length === second_ids.length &&
        new Set(second_ids).size === second_ids.length &&
        first_ids.every(
            (id) => second_ids.includes(id)
        );
}

function submit_reaction(
    game,
    player_id,
    type,
    tile_ids = []
) {
    const reaction_window = game.reaction_window;

    if (
        !reaction_window ||
        game.status !== "playing" ||
        game.turn_phase !== "reaction"
    ) {
        throw new Error("진행 중인 행동 선택이 없습니다.");
    }

    const participant = reaction_window.participants.find(
        (item) => item.player_id === player_id
    );

    if (!participant) {
        throw new Error("행동 선택 권한이 없습니다.");
    }

    if (participant.response !== null) {
        throw new Error("이미 행동을 선택했습니다.");
    }

    if (
        !Object.hasOwn(reaction_priorities, type) ||
        !Array.isArray(tile_ids)
    ) {
        throw new Error("잘못된 행동입니다.");
    }

    if (type !== "pass") {
        const candidates = participant.options[type];

        if (!candidates || candidates.length === 0) {
            throw new Error("선택할 수 없는 행동입니다.");
        }

        if (type !== "ron") {
            const candidate = candidates.find(
                (item) => is_same_selection(
                    item.tile_ids,
                    tile_ids
                )
            );

            if (!candidate) {
                throw new Error("잘못된 마작패 선택입니다.");
            }
        }
    }

    if (
        participant.options.ron.length > 0 &&
        type !== "ron"
    ) {
        const player = game.players.find(
            (item) => item.id === player_id
        );

        register_ron_pass(player);
    }

    participant.response = {
        type: type,
        tile_ids: [...tile_ids]
    };

    return participant.response;
}

function is_reaction_ready(game) {
    if (!game.reaction_window) {
        return false;
    }

    return game.reaction_window.participants.every(
        (participant) => participant.response !== null
    );
}

function get_seat_distance(game, player_id, source_index) {
    const player_index = game.players.findIndex(
        (player) => player.id === player_id
    );

    return (player_index - source_index + 4) % 4;
}

function resolve_reactions(game) {
    if (!is_reaction_ready(game)) {
        throw new Error("모든 행동 선택이 완료되지 않았습니다.");
    }

    const reaction_window = game.reaction_window;

    if (
        game.status !== "playing" ||
        game.turn_phase !== "reaction" ||
        !game.last_discard ||
        game.last_discard.tile.id !== reaction_window.source_tile_id
    ) {
        throw new Error("행동 선택 대상이 변경되었습니다.");
    }

    const responses = reaction_window.participants
        .filter(
            (participant) => participant.response.type !== "pass"
        )
        .sort((first, second) => {
            const priority_difference =
                reaction_priorities[second.response.type] -
                reaction_priorities[first.response.type];

            if (priority_difference !== 0) {
                return priority_difference;
            }

            return get_seat_distance(
                game,
                first.player_id,
                reaction_window.source_player_index
            ) - get_seat_distance(
                game,
                second.player_id,
                reaction_window.source_player_index
            );
        });

    const ron_responses = responses.filter(
        (participant) => participant.response.type === "ron"
    );

    if (ron_responses.length > 0) {
        const winners = ron_responses.map(
            (participant) => participant.options.ron[0]
        );

        cancel_riichi(game);

        game.reaction_window = null;

        game.status = "round_end";

        game.turn_phase = "finished";

        game.round_result = {
            type: "ron",
            winners: winners,
            from_player_id: game.last_discard.player_id
        };

        return game.round_result;
    }

    if (responses.length === 0) {
        advance_turn(game);

        game.reaction_window = null;

        return {
            type: "pass"
        };
    }

    const selected = responses[0];

    const type = selected.response.type;

    let meld = null;

    if (type === "daiminkan") {
        meld = execute_daiminkan(
            game,
            selected.player_id,
            selected.response.tile_ids
        );
    } else {
        meld = execute_call(
            game,
            selected.player_id,
            type,
            selected.response.tile_ids
        );
    }

    game.reaction_window = null;

    return {
        type: type,
        player_id: selected.player_id,
        meld: meld
    };
}

module.exports = {
    get_reaction_options,
    create_reaction_window,
    submit_reaction,
    is_reaction_ready,
    resolve_reactions
};