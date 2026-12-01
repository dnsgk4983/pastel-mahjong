const {
    sort_hand
} = require("./game");

const {
    get_tile_index
} = require("../rules/hand");

const {
    clear_temporary_furiten
} = require("../rules/furiten");

function validate_turn(game, player_id, phase) {
    if (game.status !== "playing") {
        throw new Error("진행 중인 게임이 아닙니다.");
    }

    const player = game.players[game.current_player_index];

    if (player.id !== player_id) {
        throw new Error("현재 플레이어의 차례가 아닙니다.");
    }

    if (game.turn_phase !== phase) {
        throw new Error("현재 실행할 수 없는 행동입니다.");
    }

    return player;
}

function draw_tile(game, player_id) {
    const player = validate_turn(
        game,
        player_id,
        "draw"
    );

    if (player.drawn_tile !== null) {
        throw new Error("이미 쯔모한 패가 존재합니다.");
    }

    if (game.live_wall.length === 0) {
        throw new Error("남은 패산이 없습니다.");
    }

    player.drawn_tile = game.live_wall.pop();

    player.is_rinshan = false;

    clear_temporary_furiten(player);

    game.turn_phase = "discard";

    return player.drawn_tile;
}

function discard_tile(game, player_id, tile_id) {
    const player = validate_turn(
        game,
        player_id,
        "discard"
    );

    const is_tsumogiri =
        player.drawn_tile !== null &&
        player.drawn_tile.id === tile_id;

    if (player.is_riichi && !is_tsumogiri) {
        throw new Error("리치 이후에는 쯔모기리만 가능합니다.");
    }

    const selected_tile = is_tsumogiri
        ? player.drawn_tile
        : player.hand.find(
            (tile) => tile.id === tile_id
        );

    if (!selected_tile) {
        throw new Error("보유하지 않은 마작패입니다.");
    }

    const forbidden_indices =
        player.forbidden_discard_indices ?? [];

    if (
        forbidden_indices.includes(
            get_tile_index(selected_tile)
        )
    ) {
        throw new Error("쿠이카에 제한으로 버릴 수 없는 패입니다.");
    }

    let discarded_tile = null;

    if (is_tsumogiri) {
        discarded_tile = player.drawn_tile;

        player.drawn_tile = null;
    } else {
        const tile_index = player.hand.findIndex(
            (tile) => tile.id === tile_id
        );

        discarded_tile = player.hand.splice(
            tile_index,
            1
        )[0];

        if (player.drawn_tile !== null) {
            player.hand.push(player.drawn_tile);

            player.drawn_tile = null;
        }
    }

    sort_hand(player.hand);

    player.forbidden_discard_indices = [];

    const is_houtei = game.live_wall.length === 0 && !player.is_rinshan;
    player.is_rinshan = false;

    if (player.is_riichi) {
        player.is_ippatsu = false;
    }

    const discard = {
        tile: discarded_tile,
        is_tsumogiri: is_tsumogiri,
        is_houtei: is_houtei,
        is_called: false,
        is_riichi_declaration: false,
        turn_number: game.turn_number
    };

    player.discards.push(discard);

    game.last_discard = {
        player_id: player.id,
        player_index: game.current_player_index,
        discard_index: player.discards.length - 1,
        ...discard
    };

    game.turn_phase = "reaction";

    return discard;
}

function advance_turn(game) {
    if (game.status !== "playing") {
        throw new Error("진행 중인 게임이 아닙니다.");
    }

    if (game.turn_phase !== "reaction") {
        throw new Error("타패 이후에만 턴을 전환할 수 있습니다.");
    }

    if (game.pending_riichi) {
        const {
            confirm_riichi
        } = require("./riichi");

        confirm_riichi(game);
    }

    if (game.live_wall.length === 0) {
        game.status = "round_end";

        game.turn_phase = "finished";

        game.round_result = {
            type: "exhaustive_draw"
        };

        return null;
    }

    game.current_player_index =
        (game.current_player_index + 1) % 4;

    game.turn_number += 1;

    game.turn_phase = "draw";

    return game.players[game.current_player_index];
}

module.exports = {
    validate_turn,
    draw_tile,
    discard_tile,
    advance_turn
};