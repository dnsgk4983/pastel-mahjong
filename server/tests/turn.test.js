const test = require("node:test");
const assert = require("node:assert/strict");

const { create_game } = require("../src/engine/game");

const {
    draw_tile,
    discard_tile,
    advance_turn
} = require("../src/engine/turn");

function create_test_game() {
    return create_game([
        {
            id: "player_1",
            nickname: "플레이어 1"
        },
        {
            id: "player_2",
            nickname: "플레이어 2"
        },
        {
            id: "player_3",
            nickname: "플레이어 3"
        },
        {
            id: "player_4",
            nickname: "플레이어 4"
        }
    ]);
}

function get_current_player(game) {
    return game.players[game.current_player_index];
}

function discard_current_draw(game) {
    const player = get_current_player(game);

    return discard_tile(
        game,
        player.id,
        player.drawn_tile.id
    );
}

test("쯔모기리 정상 처리", () => {
    const game = create_test_game();

    const player = get_current_player(game);

    const tile_id = player.drawn_tile.id;

    const discard = discard_current_draw(game);

    assert.equal(discard.tile.id, tile_id);
    assert.equal(discard.is_tsumogiri, true);
    assert.equal(player.hand.length, 13);
    assert.equal(player.drawn_tile, null);
    assert.equal(player.discards.length, 1);
    assert.equal(game.turn_phase, "reaction");
});

test("손패 타패 정상 처리", () => {
    const game = create_test_game();

    const player = get_current_player(game);

    const tile_id = player.hand[0].id;

    const drawn_tile_id = player.drawn_tile.id;

    const discard = discard_tile(
        game,
        player.id,
        tile_id
    );

    assert.equal(discard.tile.id, tile_id);
    assert.equal(discard.is_tsumogiri, false);
    assert.equal(player.hand.length, 13);
    assert.equal(player.drawn_tile, null);

    assert.equal(
        player.hand.some(
            (tile) => tile.id === drawn_tile_id
        ),
        true
    );
});

test("마지막 타패 기록", () => {
    const game = create_test_game();

    const player = get_current_player(game);

    const discard = discard_current_draw(game);

    assert.equal(
        game.last_discard.player_id,
        player.id
    );

    assert.equal(
        game.last_discard.tile.id,
        discard.tile.id
    );
});

test("다른 플레이어의 타패 거부", () => {
    const game = create_test_game();

    const other_player = game.players[
        (game.current_player_index + 1) % 4
    ];

    assert.throws(() => {
        discard_tile(
            game,
            other_player.id,
            other_player.hand[0].id
        );
    });
});

test("보유하지 않은 패의 타패 거부", () => {
    const game = create_test_game();

    const player = get_current_player(game);

    assert.throws(() => {
        discard_tile(
            game,
            player.id,
            -1
        );
    });
});

test("중복 타패 거부", () => {
    const game = create_test_game();

    const player = get_current_player(game);

    discard_current_draw(game);

    assert.throws(() => {
        discard_tile(
            game,
            player.id,
            player.hand[0].id
        );
    });
});

test("다음 플레이어로 턴 전환", () => {
    const game = create_test_game();

    const previous_index = game.current_player_index;

    discard_current_draw(game);

    advance_turn(game);

    assert.equal(
        game.current_player_index,
        (previous_index + 1) % 4
    );

    assert.equal(game.turn_number, 1);
    assert.equal(game.turn_phase, "draw");
});

test("타패 이전 턴 전환 거부", () => {
    const game = create_test_game();

    assert.throws(() => {
        advance_turn(game);
    });
});

test("쯔모 시 패산 감소", () => {
    const game = create_test_game();

    discard_current_draw(game);

    advance_turn(game);

    const player = get_current_player(game);

    const previous_wall_count = game.live_wall.length;

    draw_tile(game, player.id);

    assert.equal(
        game.live_wall.length,
        previous_wall_count - 1
    );

    assert.notEqual(player.drawn_tile, null);
    assert.equal(game.turn_phase, "discard");
});

test("중복 쯔모 거부", () => {
    const game = create_test_game();

    discard_current_draw(game);

    advance_turn(game);

    const player = get_current_player(game);

    draw_tile(game, player.id);

    assert.throws(() => {
        draw_tile(game, player.id);
    });
});

test("리치 이후 손패 타패 거부", () => {
    const game = create_test_game();

    const player = get_current_player(game);

    player.is_riichi = true;

    assert.throws(() => {
        discard_tile(
            game,
            player.id,
            player.hand[0].id
        );
    });
});

test("리치 이후 쯔모기리 허용", () => {
    const game = create_test_game();

    const player = get_current_player(game);

    player.is_riichi = true;

    const discard = discard_current_draw(game);

    assert.equal(discard.is_tsumogiri, true);
});

test("패산 소진까지 게임 진행 및 마작패 보존", () => {
    const game = create_test_game();

    while (game.status === "playing") {
        const player = get_current_player(game);

        if (game.turn_phase === "draw") {
            draw_tile(game, player.id);
        }

        discard_current_draw(game);

        advance_turn(game);
    }

    const all_tiles = [
        ...game.live_wall,
        ...game.dead_wall
    ];

    let discard_count = 0;

    for (const player of game.players) {
        all_tiles.push(...player.hand);

        for (const discard of player.discards) {
            all_tiles.push(discard.tile);

            discard_count += 1;
        }

        if (player.drawn_tile !== null) {
            all_tiles.push(player.drawn_tile);
        }
    }

    const tile_ids = new Set(
        all_tiles.map((tile) => tile.id)
    );

    assert.equal(game.live_wall.length, 0);
    assert.equal(discard_count, 70);
    assert.equal(all_tiles.length, 136);
    assert.equal(tile_ids.size, 136);
    assert.equal(game.status, "round_end");
    assert.equal(game.turn_phase, "finished");

    assert.equal(
        game.round_result.type,
        "exhaustive_draw"
    );
});