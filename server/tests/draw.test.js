const test = require("node:test");
const assert = require("node:assert/strict");

const {
    create_game
} = require("../src/engine/game");

const {
    create_tile_from_index
} = require("../src/rules/hand");

const {
    get_total_points
} = require("../src/engine/settlement");

const {
    get_tenpai_players,
    settle_exhaustive_draw
} = require("../src/engine/draw");

let next_tile_id = 1000;

function make_tile(index) {
    return {
        ...create_tile_from_index(index),
        id: next_tile_id++
    };
}

function make_tenpai_hand() {
    return [
        0, 1, 2,
        9, 10, 11,
        18, 19, 20,
        31, 31, 31,
        32
    ].map(make_tile);
}

function make_noten_hand() {
    return [
        0, 3, 6,
        9, 12, 15,
        18, 21, 24,
        27, 28, 29, 30
    ].map(make_tile);
}

function create_test_game(tenpai_offsets = []) {
    const game = create_game(
        Array.from(
            { length: 4 },
            (_, index) => ({
                id: `player_${index}`,
                nickname: `플레이어 ${index}`
            })
        )
    );

    for (let offset = 0; offset < 4; offset++) {
        const player_index =
            (game.dealer_index + offset) % 4;

        const player = game.players[player_index];

        player.hand = tenpai_offsets.includes(offset)
            ? make_tenpai_hand()
            : make_noten_hand();

        player.drawn_tile = null;

        player.melds = [];

        player.discards = [];
    }

    game.live_wall = [];

    game.status = "round_end";

    game.turn_phase = "finished";

    game.round_result = {
        type: "exhaustive_draw"
    };

    return game;
}

function get_player(game, offset) {
    return game.players[
        (game.dealer_index + offset) % 4
    ];
}

test("유국 시 텐파이 플레이어 판정", () => {
    const game = create_test_game([0, 2]);

    const players = get_tenpai_players(game);

    assert.equal(players.length, 2);

    assert.ok(
        players.some(
            (player) => player.id === get_player(game, 0).id
        )
    );

    assert.ok(
        players.some(
            (player) => player.id === get_player(game, 2).id
        )
    );
});

test("전원 노텐 유국 점수 변화 없음", () => {
    const game = create_test_game();

    const result = settle_exhaustive_draw(game);

    assert.equal(result.tenpai_count, 0);

    assert.equal(result.noten_count, 4);

    for (const player of game.players) {
        assert.equal(player.score, 25000);
    }
});

test("1명 텐파이 유국 정산", () => {
    const game = create_test_game([0]);

    const result = settle_exhaustive_draw(game);

    assert.equal(result.tenpai_payment, 3000);

    assert.equal(result.noten_payment, 1000);

    assert.equal(get_player(game, 0).score, 28000);

    for (let offset = 1; offset < 4; offset++) {
        assert.equal(
            get_player(game, offset).score,
            24000
        );
    }
});

test("2명 텐파이 유국 정산", () => {
    const game = create_test_game([0, 1]);

    const result = settle_exhaustive_draw(game);

    assert.equal(result.tenpai_payment, 1500);

    assert.equal(result.noten_payment, 1500);

    assert.equal(get_player(game, 0).score, 26500);

    assert.equal(get_player(game, 1).score, 26500);

    assert.equal(get_player(game, 2).score, 23500);

    assert.equal(get_player(game, 3).score, 23500);
});

test("3명 텐파이 유국 정산", () => {
    const game = create_test_game([0, 1, 2]);

    const result = settle_exhaustive_draw(game);

    assert.equal(result.tenpai_payment, 1000);

    assert.equal(result.noten_payment, 3000);

    for (let offset = 0; offset < 3; offset++) {
        assert.equal(
            get_player(game, offset).score,
            26000
        );
    }

    assert.equal(get_player(game, 3).score, 22000);
});

test("전원 텐파이 유국 점수 변화 없음", () => {
    const game = create_test_game([0, 1, 2, 3]);

    const result = settle_exhaustive_draw(game);

    assert.equal(result.tenpai_count, 4);

    assert.equal(result.noten_count, 0);

    for (const player of game.players) {
        assert.equal(player.score, 25000);
    }
});

test("친 텐파이 유국 연장 판정", () => {
    const game = create_test_game([0]);

    const result = settle_exhaustive_draw(game);

    assert.equal(result.dealer_continues, true);
});

test("친 노텐 유국 교대 판정", () => {
    const game = create_test_game([1, 2]);

    const result = settle_exhaustive_draw(game);

    assert.equal(result.dealer_continues, false);
});

test("유국 시 리치 공탁금 이월", () => {
    const game = create_test_game([0, 1]);

    get_player(game, 0).score -= 1000;

    get_player(game, 1).score -= 1000;

    game.riichi_sticks = 2;

    const result = settle_exhaustive_draw(game);

    assert.equal(game.riichi_sticks, 2);

    assert.equal(result.carried_riichi_sticks, 2);

    assert.equal(get_total_points(game), 100000);
});

test("유국 정산 전후 전체 점수 보존", () => {
    for (let count = 0; count <= 4; count++) {
        const offsets = Array.from(
            { length: count },
            (_, index) => index
        );

        const game = create_test_game(offsets);

        const result = settle_exhaustive_draw(game);

        assert.equal(result.total_before, 100000);

        assert.equal(result.total_after, 100000);

        assert.equal(get_total_points(game), 100000);
    }
});

test("울기 상태 텐파이 유국 판정", () => {
    const game = create_test_game();

    const player = get_player(game, 0);

    player.hand = [
        0, 1, 2,
        9, 10, 11,
        18, 19, 20,
        32
    ].map(make_tile);

    player.melds = [
        {
            type: "pon",
            tiles: [31, 31, 31].map(make_tile),
            is_open: true
        }
    ];

    const result = settle_exhaustive_draw(game);

    assert.equal(result.tenpai_count, 1);

    assert.equal(player.score, 28000);
});

test("중복 유국 정산 거부", () => {
    const game = create_test_game([0]);

    settle_exhaustive_draw(game);

    assert.throws(() => {
        settle_exhaustive_draw(game);
    });

    assert.equal(get_player(game, 0).score, 28000);
});

test("진행 중인 국의 유국 정산 거부", () => {
    const game = create_test_game();

    game.status = "playing";

    assert.throws(() => {
        settle_exhaustive_draw(game);
    });
});

test("패산이 남아 있는 상태의 유국 정산 거부", () => {
    const game = create_test_game();

    game.live_wall.push(make_tile(0));

    assert.throws(() => {
        settle_exhaustive_draw(game);
    });
});

test("화료 종료 상태의 유국 정산 거부", () => {
    const game = create_test_game();

    game.round_result = {
        type: "ron"
    };

    assert.throws(() => {
        settle_exhaustive_draw(game);
    });
});

test("유국 정산 결과 및 종료 상태 기록", () => {
    const game = create_test_game([0, 1]);

    const result = settle_exhaustive_draw(game);

    assert.equal(game.is_settled, true);

    assert.equal(game.status, "round_end");

    assert.equal(game.turn_phase, "finished");

    assert.equal(result.score_changes.length, 4);

    assert.equal(result.type, "exhaustive_draw");

    const total_change = result.score_changes.reduce(
        (total, item) => total + item.change,
        0
    );

    assert.equal(total_change, 0);
});