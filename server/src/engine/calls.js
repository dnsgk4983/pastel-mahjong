const {
    get_chi_candidates,
    get_pon_candidates
} = require("../rules/calls");

const {
    get_tile_index
} = require("../rules/hand");

const {
    sort_hand
} = require("./game");

const {
    confirm_riichi
} = require("./riichi");

function is_same_selection(first_ids, second_ids) {
    if (first_ids.length !== second_ids.length) {
        return false;
    }

    return first_ids.every(
        (id) => second_ids.includes(id)
    ) && new Set(second_ids).size === second_ids.length;
}

function cancel_ippatsu(game) {
    for (const player of game.players) {
        player.is_ippatsu = false;
    }
}

function get_forbidden_discards(candidate, target_tile) {
    const target_index = get_tile_index(target_tile);

    const forbidden_indices = [target_index];

    if (candidate.type !== "chi") {
        return forbidden_indices;
    }

    const numbers = candidate.tiles
        .map((tile) => tile.number)
        .sort((a, b) => a - b);

    const minimum = numbers[0];

    const maximum = numbers[2];

    const suit_offset =
        target_index - target_tile.number + 1;

    if (
        target_tile.number === minimum &&
        maximum < 9
    ) {
        forbidden_indices.push(
            suit_offset + maximum
        );
    }

    if (
        target_tile.number === maximum &&
        minimum > 1
    ) {
        forbidden_indices.push(
            suit_offset + minimum - 2
        );
    }

    return forbidden_indices;
}

function execute_call(game, player_id, type, tile_ids) {
    if (!Array.isArray(tile_ids)) {
        throw new Error("잘못된 마작패 선택입니다.");
    }

    let candidates = [];

    if (type === "chi") {
        candidates = get_chi_candidates(
            game,
            player_id
        );
    } else if (type === "pon") {
        candidates = get_pon_candidates(
            game,
            player_id
        );
    } else {
        throw new Error("지원하지 않는 울기입니다.");
    }

    const candidate = candidates.find(
        (item) => is_same_selection(
            item.tile_ids,
            tile_ids
        )
    );

    if (!candidate) {
        throw new Error("실행할 수 없는 울기입니다.");
    }

    const player_index = game.players.findIndex(
        (player) => player.id === player_id
    );

    const player = game.players[player_index];

    const source_index = game.last_discard.player_index;

    const source_player = game.players[source_index];

    const discard_index = game.last_discard.discard_index;

    const source_discard =
        source_player.discards[discard_index];

    if (!source_discard || source_discard.is_called) {
        throw new Error("이미 사용되었거나 존재하지 않는 타패입니다.");
    }

    const target_tile = source_discard.tile;

    const forbidden_indices = get_forbidden_discards(
        candidate,
        target_tile
    );

    const remaining_hand = player.hand.filter(
        (tile) => !tile_ids.includes(tile.id)
    );

    const has_valid_discard = remaining_hand.some(
        (tile) => !forbidden_indices.includes(
            get_tile_index(tile)
        )
    );

    if (!has_valid_discard) {
        throw new Error("울기 이후 버릴 수 있는 패가 없습니다.");
    }

    confirm_riichi(game);

    player.hand = remaining_hand;

    sort_hand(player.hand);

    const meld = {
        type: type,
        tiles: [...candidate.tiles],
        called_tile_id: target_tile.id,
        from_player_id: source_player.id,
        from_player_index: source_index,
        is_open: true
    };

    player.melds.push(meld);

    player.forbidden_discard_indices = forbidden_indices;

    source_discard.is_called = true;

    cancel_ippatsu(game);

    game.current_player_index = player_index;

    game.turn_phase = "discard";

    game.turn_number += 1;

    game.last_discard = null;

    return meld;
}

module.exports = {
    execute_call,
    cancel_ippatsu,
    get_forbidden_discards
};