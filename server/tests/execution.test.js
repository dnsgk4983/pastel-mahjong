const test = require("node:test");
const assert = require("node:assert/strict");

const {
    create_game
} = require("../src/engine/game");

const {
    create_tile_from_index
} = require("../src/rules/hand");

const {
    discard_tile,
    advance_turn
} = require("../src/engine/turn");

const {
    declare_riichi,
    cancel_riichi
} = require("../src/engine/riichi");

const {
    execute_call
} = require("../src/engine/calls");

let next_tile_id = 1000;

function make_tile(index) {
    return {
        ...create_tile_from_index(index),
        id: next_tile_id++
    };
}

function make_hand(indices) {
    return indices.map(
        (index) => make_tile(index)
    );
}

function create_test_game() {
    return create_game(
        Array.from(
            { length: 4 },
            (_, index) => ({
                id: `player_${index}`,
                nickname: `플레이어 ${index}`
            })
        )
    );
}

function create_riichi_game() {
    const game = create_test_game();

    const player = game.players[game.current_player_index];

    player.hand = make_hand([
        0, 1, 2,
        9, 10, 11,
        18, 19, 20,
        27, 27, 27,
        31
    ]);

    player.drawn_tile = make_tile(32);

    return {
        game,
        player
    };
}

function create_call_game(target_index, hand_indices) {
    const game = create_test_game();

    const source = game.players[game.current_player_index];

    const caller_index =
        (game.current_player_index + 1) % 4;

    const caller = game.players[caller_index];

    source.drawn_tile = make_tile(target_index);

    caller.hand = make_hand(hand_indices);

    discard_tile(
        game,
        source.id,
        source.drawn_tile.id
    );

    return {
        game,
        source,
        caller
    };
}

test("리치 선언 타패 및 확정 대기", () => {
    const { game, player } = create_riichi_game();

    declare_riichi(
        game,
        player.id,
        player.drawn_tile.id
    );

    assert.equal(player.score, 25000);
    assert.equal(player.is_riichi, false);
    assert.equal(game.turn_phase, "reaction");
    assert.notEqual(game.pending_riichi, null);

    assert.equal(
        game.last_discard.is_riichi_declaration,
        true
    );
});

test("리치 확정 및 공탁금 차감", () => {
    const { game, player } = create_riichi_game();

    declare_riichi(
        game,
        player.id,
        player.drawn_tile.id
    );

    advance_turn(game);

    assert.equal(player.score, 24000);
    assert.equal(player.is_riichi, true);
    assert.equal(player.is_ippatsu, true);
    assert.equal(game.riichi_sticks, 1);
    assert.equal(game.pending_riichi, null);
});

test("리치 취소 시 공탁금 유지", () => {
    const { game, player } = create_riichi_game();

    declare_riichi(
        game,
        player.id,
        player.drawn_tile.id
    );

    cancel_riichi(game);

    assert.equal(player.score, 25000);
    assert.equal(player.is_riichi, false);
    assert.equal(game.riichi_sticks, 0);
    assert.equal(game.pending_riichi, null);
});

test("잘못된 리치 선언 거부", () => {
    const { game, player } = create_riichi_game();

    assert.throws(() => {
        declare_riichi(
            game,
            player.id,
            -1
        );
    });

    assert.equal(player.score, 25000);
    assert.equal(game.turn_phase, "discard");
});

test("치 실행 및 멘쯔 생성", () => {
    const { game, source, caller } = create_call_game(
        4,
        [2, 3, 9, 10, 11, 12, 13, 14, 18, 19, 20, 31, 31]
    );

    const tile_ids = caller.hand
        .slice(0, 2)
        .map((tile) => tile.id);

    const meld = execute_call(
        game,
        caller.id,
        "chi",
        tile_ids
    );

    assert.equal(meld.type, "chi");
    assert.equal(meld.tiles.length, 3);
    assert.equal(caller.hand.length, 11);
    assert.equal(caller.melds.length, 1);
    assert.equal(source.discards[0].is_called, true);
    assert.equal(game.turn_phase, "discard");

    assert.equal(
        game.players[game.current_player_index].id,
        caller.id
    );
});

test("퐁 실행 및 멘쯔 생성", () => {
    const { game, caller } = create_call_game(
        27,
        [27, 27, 0, 1, 2, 9, 10, 11, 18, 19, 20, 31, 31]
    );

    const tile_ids = caller.hand
        .slice(0, 2)
        .map((tile) => tile.id);

    const meld = execute_call(
        game,
        caller.id,
        "pon",
        tile_ids
    );

    assert.equal(meld.type, "pon");
    assert.equal(meld.tiles.length, 3);
    assert.equal(caller.hand.length, 11);
    assert.equal(caller.melds.length, 1);
});

test("잘못된 울기 선택 거부", () => {
    const { game, caller } = create_call_game(
        27,
        [27, 27, 0]
    );

    assert.throws(() => {
        execute_call(
            game,
            caller.id,
            "pon",
            [-1, -2]
        );
    });

    assert.equal(caller.melds.length, 0);
    assert.equal(game.turn_phase, "reaction");
});

test("울기 이후 일발 취소", () => {
    const { game, caller } = create_call_game(
        27,
        [27, 27, 0]
    );

    for (const player of game.players) {
        player.is_ippatsu = true;
    }

    execute_call(
        game,
        caller.id,
        "pon",
        caller.hand.slice(0, 2).map(
            (tile) => tile.id
        )
    );

    for (const player of game.players) {
        assert.equal(player.is_ippatsu, false);
    }
});

test("퐁 이후 동일 패 쿠이카에 제한", () => {
    const { game, caller } = create_call_game(
        27,
        [27, 27, 27, 0]
    );

    execute_call(
        game,
        caller.id,
        "pon",
        caller.hand.slice(0, 2).map(
            (tile) => tile.id
        )
    );

    const forbidden_tile = caller.hand.find(
        (tile) => tile.type === "east"
    );

    assert.throws(() => {
        discard_tile(
            game,
            caller.id,
            forbidden_tile.id
        );
    });
});

test("치 이후 스지 쿠이카에 제한", () => {
    const { game, caller } = create_call_game(
        2,
        [3, 4, 5, 9]
    );

    execute_call(
        game,
        caller.id,
        "chi",
        caller.hand.slice(0, 2).map(
            (tile) => tile.id
        )
    );

    const forbidden_tile = caller.hand.find(
        (tile) =>
            tile.type === "man" &&
            tile.number === 6
    );

    assert.throws(() => {
        discard_tile(
            game,
            caller.id,
            forbidden_tile.id
        );
    });
});

test("울기 이후 정상 타패 및 제한 해제", () => {
    const { game, caller } = create_call_game(
        27,
        [27, 27, 0]
    );

    execute_call(
        game,
        caller.id,
        "pon",
        caller.hand.slice(0, 2).map(
            (tile) => tile.id
        )
    );

    discard_tile(
        game,
        caller.id,
        caller.hand[0].id
    );

    assert.deepEqual(
        caller.forbidden_discard_indices,
        []
    );

    assert.equal(game.turn_phase, "reaction");
});