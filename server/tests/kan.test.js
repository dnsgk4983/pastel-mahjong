const test = require("node:test");
const assert = require("node:assert/strict");

const {
    create_game
} = require("../src/engine/game");

const {
    create_tiles
} = require("../src/engine/tiles");

const {
    get_tile_index
} = require("../src/rules/hand");

const {
    discard_tile
} = require("../src/engine/turn");

const {
    execute_daiminkan,
    execute_ankan,
    execute_kakan
} = require("../src/engine/kan");

function create_test_game(type) {
    const game = create_game(
        Array.from(
            { length: 4 },
            (_, index) => ({
                id: `player_${index}`,
                nickname: `플레이어 ${index}`
            })
        )
    );

    const tiles = create_tiles();

    const matching_tiles = tiles.filter(
        (tile) => get_tile_index(tile) === 27
    );

    const remaining_tiles = tiles.filter(
        (tile) => get_tile_index(tile) !== 27
    );

    const player = game.players[game.dealer_index];

    const caller_index = (game.dealer_index + 1) % 4;

    const caller = game.players[caller_index];

    for (const item of game.players) {
        item.hand = [];

        item.drawn_tile = null;

        item.discards = [];

        item.melds = [];
    }

    if (type === "ankan") {
        player.hand = [
            ...matching_tiles.slice(0, 3),
            ...remaining_tiles.splice(0, 10)
        ];

        player.drawn_tile = matching_tiles[3];
    }

    if (type === "daiminkan") {
        player.drawn_tile = matching_tiles[3];

        caller.hand = [
            ...matching_tiles.slice(0, 3),
            ...remaining_tiles.splice(0, 10)
        ];
    }

    if (type === "kakan") {
        player.melds.push({
            type: "pon",
            tiles: matching_tiles.slice(0, 3),
            is_open: true
        });

        player.drawn_tile = matching_tiles[3];
    }

    for (const item of game.players) {
        const expected_count = 13 - item.melds.length * 3;

        while (item.hand.length < expected_count) {
            item.hand.push(remaining_tiles.shift());
        }
    }

    game.dead_wall = remaining_tiles.splice(-14);

    game.live_wall = remaining_tiles;

    game.dora_indicators = [
        game.dead_wall[4]
    ];

    game.ura_dora_indicators = [
        game.dead_wall[5]
    ];

    return {
        game,
        player,
        caller,
        matching_tiles
    };
}

function assert_tile_conservation(game) {
    const all_tiles = [
        ...game.live_wall,
        ...game.dead_wall
    ];

    for (const player of game.players) {
        all_tiles.push(...player.hand);

        if (player.drawn_tile !== null) {
            all_tiles.push(player.drawn_tile);
        }

        for (const meld of player.melds) {
            all_tiles.push(...meld.tiles);
        }

        for (const discard of player.discards) {
            if (!discard.is_called) {
                all_tiles.push(discard.tile);
            }
        }
    }

    const tile_ids = new Set(
        all_tiles.map((tile) => tile.id)
    );

    assert.equal(all_tiles.length, 136);
    assert.equal(tile_ids.size, 136);
}

test("안깡 실행 및 멘쯔 생성", () => {
    const {
        game,
        player,
        matching_tiles
    } = create_test_game("ankan");

    const meld = execute_ankan(
        game,
        player.id,
        matching_tiles.map((tile) => tile.id)
    );

    assert.equal(meld.type, "ankan");
    assert.equal(meld.tiles.length, 4);
    assert.equal(meld.is_open, false);
    assert.equal(player.hand.length, 10);
    assert.equal(game.kan_count, 1);

    assert_tile_conservation(game);
});

test("대명깡 실행 및 타패 사용 처리", () => {
    const {
        game,
        player,
        caller,
        matching_tiles
    } = create_test_game("daiminkan");

    discard_tile(
        game,
        player.id,
        player.drawn_tile.id
    );

    const meld = execute_daiminkan(
        game,
        caller.id,
        matching_tiles.slice(0, 3).map(
            (tile) => tile.id
        )
    );

    assert.equal(meld.type, "daiminkan");
    assert.equal(meld.tiles.length, 4);
    assert.equal(meld.is_open, true);
    assert.equal(caller.hand.length, 10);
    assert.equal(player.discards[0].is_called, true);

    assert.equal(
        game.players[game.current_player_index].id,
        caller.id
    );

    assert_tile_conservation(game);
});

test("가깡 실행 및 기존 퐁 확장", () => {
    const {
        game,
        player
    } = create_test_game("kakan");

    const meld = execute_kakan(
        game,
        player.id,
        [player.drawn_tile.id]
    );

    assert.equal(meld.type, "kakan");
    assert.equal(meld.tiles.length, 4);
    assert.equal(player.melds.length, 1);
    assert.equal(player.hand.length, 10);

    assert_tile_conservation(game);
});

test("깡 이후 영상패 쯔모", () => {
    const {
        game,
        player,
        matching_tiles
    } = create_test_game("ankan");

    const rinshan_tile = game.dead_wall[0];

    execute_ankan(
        game,
        player.id,
        matching_tiles.map((tile) => tile.id)
    );

    assert.equal(player.drawn_tile.id, rinshan_tile.id);
    assert.equal(player.is_rinshan, true);
    assert.equal(game.turn_phase, "discard");
});

test("깡 이후 왕패 14개 유지", () => {
    const {
        game,
        player,
        matching_tiles
    } = create_test_game("ankan");

    const previous_wall_count = game.live_wall.length;

    execute_ankan(
        game,
        player.id,
        matching_tiles.map((tile) => tile.id)
    );

    assert.equal(game.dead_wall.length, 14);

    assert.equal(
        game.live_wall.length,
        previous_wall_count - 1
    );
});

test("깡도라 및 깡우라도라 추가", () => {
    const {
        game,
        player,
        matching_tiles
    } = create_test_game("ankan");

    execute_ankan(
        game,
        player.id,
        matching_tiles.map((tile) => tile.id)
    );

    assert.equal(game.dora_indicators.length, 2);
    assert.equal(game.ura_dora_indicators.length, 2);

    assert.equal(
        game.dora_indicators[1],
        game.dead_wall[6]
    );

    assert.equal(
        game.ura_dora_indicators[1],
        game.dead_wall[7]
    );
});

test("깡 이후 일발 취소", () => {
    const {
        game,
        player,
        matching_tiles
    } = create_test_game("ankan");

    for (const item of game.players) {
        item.is_ippatsu = true;
    }

    execute_ankan(
        game,
        player.id,
        matching_tiles.map((tile) => tile.id)
    );

    for (const item of game.players) {
        assert.equal(item.is_ippatsu, false);
    }
});

test("잘못된 깡 선택 거부", () => {
    const {
        game,
        player
    } = create_test_game("ankan");

    assert.throws(() => {
        execute_ankan(
            game,
            player.id,
            [-1, -2, -3, -4]
        );
    });

    assert.equal(game.kan_count, 0);
    assert.equal(player.melds.length, 0);
});

test("5번째 깡 실행 거부", () => {
    const {
        game,
        player,
        matching_tiles
    } = create_test_game("ankan");

    game.kan_count = 4;

    assert.throws(() => {
        execute_ankan(
            game,
            player.id,
            matching_tiles.map((tile) => tile.id)
        );
    });
});

test("영상패 타패 이후 영상개화 상태 초기화", () => {
    const {
        game,
        player,
        matching_tiles
    } = create_test_game("ankan");

    execute_ankan(
        game,
        player.id,
        matching_tiles.map((tile) => tile.id)
    );

    discard_tile(
        game,
        player.id,
        player.drawn_tile.id
    );

    assert.equal(player.is_rinshan, false);
    assert.equal(game.turn_phase, "reaction");

    assert_tile_conservation(game);
});