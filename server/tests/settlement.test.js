const test = require("node:test");
const assert = require("node:assert/strict");

const {
    create_game
} = require("../src/engine/game");

const {
    create_tile_from_index
} = require("../src/rules/hand");

const {
    discard_tile
} = require("../src/engine/turn");

const {
    get_total_points,
    settle_win
} = require("../src/engine/settlement");

const {
    get_valid_tsumo,
    get_valid_ron,
    execute_tsumo,
    execute_ron
} = require("../src/engine/win");

let next_tile_id = 1000;

function make_tile(index) {
    return {
        ...create_tile_from_index(index),
        id: next_tile_id++
    };
}

function make_hand(indices) {
    return indices.map(make_tile);
}

function create_test_game() {
    const game = create_game(
        Array.from(
            { length: 4 },
            (_, index) => ({
                id: `player_${index}`,
                nickname: `플레이어 ${index}`
            })
        )
    );

    for (const player of game.players) {
        player.hand = [];

        player.drawn_tile = null;

        player.discards = [];

        player.melds = [];
    }

    game.dora_indicators = [];

    game.ura_dora_indicators = [];

    return game;
}

function get_player(game, offset) {
    return game.players[
        (game.dealer_index + offset) % 4
    ];
}

function make_waiting_hand() {
    return make_hand([
        0, 1, 2,
        9, 10, 11,
        18, 19, 20,
        31, 31, 31,
        32
    ]);
}

function make_evaluation(player, type = "ron") {
    return {
        type: type,
        player_id: player.id,
        total_han: 5,
        fu: 30,
        yakuman: 0
    };
}

function create_ron_game() {
    const game = create_test_game();

    const source = get_player(game, 0);

    const winner = get_player(game, 1);

    winner.hand = make_waiting_hand();

    source.drawn_tile = make_tile(32);

    discard_tile(
        game,
        source.id,
        source.drawn_tile.id
    );

    return {
        game,
        source,
        winner
    };
}

test("초기 전체 점수 100000점", () => {
    const game = create_test_game();

    assert.equal(
        get_total_points(game),
        100000
    );
});

test("리치 공탁금 포함 전체 점수 보존", () => {
    const game = create_test_game();

    const player = get_player(game, 0);

    player.score -= 1000;

    game.riichi_sticks = 1;

    assert.equal(
        get_total_points(game),
        100000
    );
});

test("자 만관 론 실제 점수 정산", () => {
    const game = create_test_game();

    const source = get_player(game, 0);

    const winner = get_player(game, 1);

    game.status = "round_end";

    settle_win(
        game,
        [make_evaluation(winner)],
        source.id
    );

    assert.equal(winner.score, 33000);
    assert.equal(source.score, 17000);
    assert.equal(get_total_points(game), 100000);
});

test("친 만관 론 실제 점수 정산", () => {
    const game = create_test_game();

    const winner = get_player(game, 0);

    const source = get_player(game, 1);

    game.status = "round_end";

    settle_win(
        game,
        [make_evaluation(winner)],
        source.id
    );

    assert.equal(winner.score, 37000);
    assert.equal(source.score, 13000);
});

test("자 만관 쯔모 실제 점수 정산", () => {
    const game = create_test_game();

    const dealer = get_player(game, 0);

    const winner = get_player(game, 1);

    const other_1 = get_player(game, 2);

    const other_2 = get_player(game, 3);

    game.status = "round_end";

    settle_win(
        game,
        [make_evaluation(winner, "tsumo")]
    );

    assert.equal(winner.score, 33000);
    assert.equal(dealer.score, 21000);
    assert.equal(other_1.score, 23000);
    assert.equal(other_2.score, 23000);
});

test("친 만관 쯔모 실제 점수 정산", () => {
    const game = create_test_game();

    const winner = get_player(game, 0);

    game.status = "round_end";

    settle_win(
        game,
        [make_evaluation(winner, "tsumo")]
    );

    assert.equal(winner.score, 37000);

    for (const player of game.players) {
        if (player.id !== winner.id) {
            assert.equal(player.score, 21000);
        }
    }
});

test("본장 점수 실제 정산", () => {
    const game = create_test_game();

    const source = get_player(game, 0);

    const winner = get_player(game, 1);

    game.honba = 2;

    game.status = "round_end";

    settle_win(
        game,
        [make_evaluation(winner)],
        source.id
    );

    assert.equal(winner.score, 33600);
    assert.equal(source.score, 16400);
});

test("공탁금 화료자 지급 및 초기화", () => {
    const game = create_test_game();

    const source = get_player(game, 0);

    const winner = get_player(game, 1);

    const other = get_player(game, 2);

    other.score -= 2000;

    game.riichi_sticks = 2;

    game.status = "round_end";

    settle_win(
        game,
        [make_evaluation(winner)],
        source.id
    );

    assert.equal(winner.score, 35000);
    assert.equal(game.riichi_sticks, 0);
    assert.equal(get_total_points(game), 100000);
});

test("복수 론 점수 정산", () => {
    const game = create_test_game();

    const source = get_player(game, 0);

    const first = get_player(game, 1);

    const second = get_player(game, 2);

    game.status = "round_end";

    settle_win(
        game,
        [
            make_evaluation(first),
            make_evaluation(second)
        ],
        source.id
    );

    assert.equal(source.score, 9000);
    assert.equal(first.score, 33000);
    assert.equal(second.score, 33000);
    assert.equal(get_total_points(game), 100000);
});

test("복수 론 공탁금 우선순위 지급", () => {
    const game = create_test_game();

    const source = get_player(game, 0);

    const first = get_player(game, 1);

    const second = get_player(game, 2);

    const other = get_player(game, 3);

    other.score -= 1000;

    game.riichi_sticks = 1;

    game.status = "round_end";

    settle_win(
        game,
        [
            make_evaluation(second),
            make_evaluation(first)
        ],
        source.id
    );

    assert.equal(first.score, 34000);
    assert.equal(second.score, 33000);
    assert.equal(game.riichi_sticks, 0);
});

test("중복 점수 정산 거부", () => {
    const game = create_test_game();

    const source = get_player(game, 0);

    const winner = get_player(game, 1);

    game.status = "round_end";

    const evaluations = [
        make_evaluation(winner)
    ];

    settle_win(
        game,
        evaluations,
        source.id
    );

    assert.throws(() => {
        settle_win(
            game,
            evaluations,
            source.id
        );
    });
});

test("진행 중인 국의 점수 정산 거부", () => {
    const game = create_test_game();

    const winner = get_player(game, 0);

    assert.throws(() => {
        settle_win(
            game,
            [make_evaluation(winner, "tsumo")]
        );
    });
});

test("실제 역이 존재하는 론 판정", () => {
    const {
        game,
        winner
    } = create_ron_game();

    const result = get_valid_ron(
        game,
        winner.id
    );

    assert.notEqual(result, null);
    assert.ok(result.total_han > 0);
});

test("론 화료 실행 및 국 종료", () => {
    const {
        game,
        source,
        winner
    } = create_ron_game();

    const result = execute_ron(
        game,
        [winner.id]
    );

    assert.equal(result.type, "ron");
    assert.equal(game.status, "round_end");
    assert.equal(game.turn_phase, "finished");
    assert.equal(game.is_settled, true);

    assert.ok(winner.score > 25000);
    assert.ok(source.score < 25000);

    assert.equal(
        get_total_points(game),
        100000
    );
});

test("쯔모 화료 실행 및 국 종료", () => {
    const game = create_test_game();

    const winner = get_player(game, 0);

    winner.hand = make_waiting_hand();

    winner.drawn_tile = make_tile(32);

    const evaluation = get_valid_tsumo(
        game,
        winner.id
    );

    assert.notEqual(evaluation, null);

    const result = execute_tsumo(
        game,
        winner.id
    );

    assert.equal(result.type, "tsumo");
    assert.equal(game.status, "round_end");
    assert.equal(game.is_settled, true);
    assert.ok(winner.score > 25000);

    assert.equal(
        get_total_points(game),
        100000
    );
});

test("후리텐 상태 실제 론 실행 거부", () => {
    const {
        game,
        winner
    } = create_ron_game();

    winner.is_temporary_furiten = true;

    assert.throws(() => {
        execute_ron(
            game,
            [winner.id]
        );
    });

    assert.equal(game.status, "playing");
    assert.equal(winner.score, 25000);
});

test("잘못된 쯔모 화료 실행 거부", () => {
    const game = create_test_game();

    const winner = get_player(game, 0);

    winner.drawn_tile = make_tile(0);

    assert.throws(() => {
        execute_tsumo(
            game,
            winner.id
        );
    });

    assert.equal(game.status, "playing");
});

test("리치 선언패 방총 시 공탁금 미차감", () => {
    const {
        game,
        source,
        winner
    } = create_ron_game();

    game.pending_riichi = {
        player_id: source.id,
        tile_id: game.last_discard.tile.id,
        waiting_tiles: []
    };

    const evaluation = get_valid_ron(
        game,
        winner.id
    );

    execute_ron(
        game,
        [winner.id]
    );

    assert.equal(game.pending_riichi, null);
    assert.equal(source.is_riichi, false);
    assert.equal(game.riichi_sticks, 0);

    assert.equal(
        source.score,
        25000 - evaluation.score.ron_payment
    );
});

test("복수 론 중 잘못된 화료자가 있으면 전체 거부", () => {
    const {
        game,
        winner
    } = create_ron_game();

    const invalid = get_player(game, 2);

    assert.throws(() => {
        execute_ron(
            game,
            [winner.id, invalid.id]
        );
    });

    assert.equal(game.status, "playing");

    for (const player of game.players) {
        assert.equal(player.score, 25000);
    }
});

test("화료 정산 결과에 플레이어별 점수 변화 기록", () => {
    const {
        game,
        winner
    } = create_ron_game();

    const result = execute_ron(
        game,
        [winner.id]
    );

    assert.equal(result.score_changes.length, 4);

    const total_change = result.score_changes.reduce(
        (total, item) => total + item.change,
        0
    );

    assert.equal(total_change, 0);
    assert.equal(result.total_before, 100000);
    assert.equal(result.total_after, 100000);
});