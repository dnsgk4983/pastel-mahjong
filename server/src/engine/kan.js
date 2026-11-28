const {
    get_daiminkan_candidates,
    get_ankan_candidates,
    get_kakan_candidates
} = require("../rules/calls");

const {
    sort_hand
} = require("./game");

const {
    cancel_ippatsu
} = require("./calls");

const {
    confirm_riichi
} = require("./riichi");

function find_candidate(candidates, tile_ids) {
    if (!Array.isArray(tile_ids)) {
        throw new Error("잘못된 마작패 선택입니다.");
    }

    return candidates.find((candidate) => {
        return candidate.tile_ids.length === tile_ids.length &&
            new Set(tile_ids).size === tile_ids.length &&
            candidate.tile_ids.every(
                (id) => tile_ids.includes(id)
            );
    });
}

function validate_kan_wall(game) {
    if (game.kan_count >= 4) {
        throw new Error("깡 횟수를 초과했습니다.");
    }

    if (game.live_wall.length === 0) {
        throw new Error("남은 일반 패산이 없습니다.");
    }

    if (game.dead_wall.length !== 14) {
        throw new Error("왕패 구성이 올바르지 않습니다.");
    }
}

function reveal_kan_dora(game) {
    const indicator_index = 4 + game.kan_count * 2;

    game.dora_indicators.push(
        game.dead_wall[indicator_index]
    );

    game.ura_dora_indicators.push(
        game.dead_wall[indicator_index + 1]
    );
}

function draw_rinshan_tile(game, player) {
    validate_kan_wall(game);

    const rinshan_index = game.kan_count;

    const rinshan_tile = game.dead_wall[rinshan_index];

    const replacement_tile = game.live_wall.shift();

    game.dead_wall[rinshan_index] = replacement_tile;

    game.kan_count += 1;

    player.drawn_tile = rinshan_tile;

    player.is_rinshan = true;

    reveal_kan_dora(game);

    game.turn_phase = "discard";

    return rinshan_tile;
}

function execute_daiminkan(game, player_id, tile_ids) {
    validate_kan_wall(game);

    const candidates = get_daiminkan_candidates(
        game,
        player_id
    );

    const candidate = find_candidate(
        candidates,
        tile_ids
    );

    if (!candidate) {
        throw new Error("대명깡을 실행할 수 없습니다.");
    }

    const player_index = game.players.findIndex(
        (player) => player.id === player_id
    );

    const player = game.players[player_index];

    const source_index = game.last_discard.player_index;

    const source_player = game.players[source_index];

    const source_discard = source_player.discards[
        game.last_discard.discard_index
    ];

    if (!source_discard || source_discard.is_called) {
        throw new Error("사용할 수 없는 타패입니다.");
    }

    confirm_riichi(game);

    player.hand = player.hand.filter(
        (tile) => !tile_ids.includes(tile.id)
    );

    const meld = {
        type: "daiminkan",
        tiles: [...candidate.tiles],
        called_tile_id: source_discard.tile.id,
        from_player_id: source_player.id,
        from_player_index: source_index,
        is_open: true
    };

    player.melds.push(meld);

    player.forbidden_discard_indices = [];

    source_discard.is_called = true;

    cancel_ippatsu(game);

    game.current_player_index = player_index;

    game.turn_number += 1;

    game.last_discard = null;

    draw_rinshan_tile(game, player);

    return meld;
}

function validate_ankan(game, player_id, tile_ids) {
    validate_kan_wall(game);

    const candidates = get_ankan_candidates(
        game,
        player_id
    );

    const candidate = find_candidate(
        candidates,
        tile_ids
    );

    if (!candidate) {
        throw new Error("안깡을 실행할 수 없습니다.");
    }

    return candidate;
}

function execute_ankan(game, player_id, tile_ids) {
    const candidate = validate_ankan(game, player_id, tile_ids);

    const player = game.players[game.current_player_index];

    const all_tiles = [
        ...player.hand,
        player.drawn_tile
    ];

    player.hand = all_tiles.filter(
        (tile) => !tile_ids.includes(tile.id)
    );

    sort_hand(player.hand);

    player.drawn_tile = null;

    const meld = {
        type: "ankan",
        tiles: [...candidate.tiles],
        called_tile_id: null,
        from_player_id: null,
        from_player_index: null,
        is_open: false
    };

    player.melds.push(meld);

    cancel_ippatsu(game);

    draw_rinshan_tile(game, player);

    return meld;
}

function validate_kakan(game, player_id, tile_ids) {
    validate_kan_wall(game);

    const candidates = get_kakan_candidates(
        game,
        player_id
    );

    const candidate = find_candidate(
        candidates,
        tile_ids
    );

    if (!candidate) {
        throw new Error("가깡을 실행할 수 없습니다.");
    }

    return candidate;
}

function execute_kakan(game, player_id, tile_ids) {
    const candidate = validate_kakan(game, player_id, tile_ids);

    const player = game.players[game.current_player_index];

    const all_tiles = [
        ...player.hand,
        player.drawn_tile
    ];

    player.hand = all_tiles.filter(
        (tile) => !tile_ids.includes(tile.id)
    );

    sort_hand(player.hand);

    player.drawn_tile = null;

    const previous_meld = player.melds[
        candidate.meld_index
    ];

    const meld = {
        ...previous_meld,
        type: "kakan",
        tiles: [...candidate.tiles],
        is_open: true
    };

    player.melds[candidate.meld_index] = meld;

    cancel_ippatsu(game);

    draw_rinshan_tile(game, player);

    return meld;
}

module.exports = {
    execute_daiminkan,
    execute_ankan,
    execute_kakan,
    validate_kakan,
    validate_ankan
};