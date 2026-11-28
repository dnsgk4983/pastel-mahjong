const test = require("node:test");
const assert = require("node:assert/strict");

const {
    create_game
} = require("../src/engine/game");

const {
    create_tile_from_index
} = require("../src/rules/hand");

const {
    is_furiten,
    is_discard_furiten,
    register_ron_pass,
    clear_temporary_furiten
} = require("../src/rules/furiten");

const {
    get_ron_candidate,
    get_tsumo_candidate
} = require("../src/rules/win");

const {
    discard_tile,
    advance_turn,
    draw_tile
} = require("../src/engine/turn");

const {
    create_reaction_window,
    submit_reaction,
    is_reaction_ready,
    resolve_reactions
} = require("../src/engine/reactions");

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

function make_waiting_hand() {
    return make_hand([
        0, 1, 2,
        9, 10, 11,
        18, 19, 20,
        27, 27, 27,
        31
    ]);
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

    return game;
}

function create_reaction_game(tile_index) {
    const game = create_test_game();

    const source_index = game.current_player_index;

    const source = game.players[source_index];

    const next = game.players[(source_index + 1) % 4];

    const opposite = game.players[(source_index + 2) % 4];

    const previous = game.players[(source_index + 3) % 4];

    source.drawn_tile = make_tile(tile_index);

    discard_tile(
        game,
        source.id,
        source.drawn_tile.id
    );

    return {
        game,
        source,
        next,
        opposite,
        previous
    };
}

function allow_test_win() {
    return true;
}

function pass_remaining(game) {
    for (const participant of game.reaction_window.participants) {
        if (participant.response === null) {
            submit_reaction(
                game,
                participant.player_id,
                "pass"
            );
        }
    }
}

test("자신의 버림패에 의한 후리텐 판정", () => {
    const game = create_test_game();

    const player = game.players[0];

    player.hand = make_waiting_hand();

    player.discards.push({
        tile: make_tile(31),
        is_called: false
    });

    assert.equal(is_discard_furiten(player), true);
});

test("울기에 사용된 자신의 버림패도 후리텐 판정", () => {
    const game = create_test_game();

    const player = game.players[0];

    player.hand = make_waiting_hand();

    player.discards.push({
        tile: make_tile(31),
        is_called: true
    });

    assert.equal(is_discard_furiten(player), true);
});

test("양면 대기 중 한쪽 버림패로 전체 론 제한", () => {
    const { game, next } = create_reaction_game(3);

    next.hand = make_hand([
        1, 2,
        9, 10, 11,
        18, 19, 20,
        27, 27, 27,
        31, 31
    ]);

    next.discards.push({
        tile: make_tile(0)
    });

    assert.equal(is_furiten(next), true);

    assert.equal(
        get_ron_candidate(game, next.id),
        null
    );
});

test("일시 후리텐 설정", () => {
    const game = create_test_game();

    const player = game.players[0];

    register_ron_pass(player);

    assert.equal(player.is_temporary_furiten, true);
    assert.equal(is_furiten(player), true);
});

test("일반 쯔모 이후 일시 후리텐 해제", () => {
    const { game, next } = create_reaction_game(31);

    register_ron_pass(next);

    advance_turn(game);

    draw_tile(game, next.id);

    assert.equal(next.is_temporary_furiten, false);
});

test("리치 후리텐은 일시 후리텐 해제와 무관", () => {
    const game = create_test_game();

    const player = game.players[0];

    player.is_riichi = true;

    register_ron_pass(player);

    clear_temporary_furiten(player);

    assert.equal(player.is_riichi_furiten, true);
    assert.equal(is_furiten(player), true);
});

test("정상 론 형태 판정", () => {
    const { game, next } = create_reaction_game(31);

    next.hand = make_waiting_hand();

    const candidate = get_ron_candidate(
        game,
        next.id
    );

    assert.notEqual(candidate, null);
    assert.equal(candidate.type, "ron");
});

test("후리텐 상태 론 거부", () => {
    const { game, next } = create_reaction_game(31);

    next.hand = make_waiting_hand();

    register_ron_pass(next);

    assert.equal(
        get_ron_candidate(game, next.id),
        null
    );
});

test("후리텐 상태에서도 쯔모 형태 허용", () => {
    const game = create_test_game();

    const player = game.players[game.current_player_index];

    player.hand = make_waiting_hand();

    player.drawn_tile = make_tile(31);

    register_ron_pass(player);

    const candidate = get_tsumo_candidate(
        game,
        player.id
    );

    assert.notEqual(candidate, null);
    assert.equal(candidate.type, "tsumo");
});

test("역 검증 실패 시 론 후보 제외", () => {
    const { game, next } = create_reaction_game(31);

    next.hand = make_waiting_hand();

    const reaction_window = create_reaction_window(
        game,
        () => false
    );

    assert.equal(
        reaction_window.participants.length,
        0
    );
});

test("행동 선택 대상이 없으면 즉시 턴 전환 가능", () => {
    const { game, next } = create_reaction_game(31);

    create_reaction_window(game, allow_test_win);

    assert.equal(is_reaction_ready(game), true);

    const result = resolve_reactions(game);

    assert.equal(result.type, "pass");
    assert.equal(game.turn_phase, "draw");

    assert.equal(
        game.players[game.current_player_index].id,
        next.id
    );
});

test("퐁이 치보다 우선", () => {
    const {
        game,
        next,
        opposite
    } = create_reaction_game(4);

    next.hand = make_hand([2, 3, 9]);

    opposite.hand = make_hand([4, 4, 18]);

    create_reaction_window(game, allow_test_win);

    submit_reaction(
        game,
        next.id,
        "chi",
        next.hand.slice(0, 2).map(
            (tile) => tile.id
        )
    );

    submit_reaction(
        game,
        opposite.id,
        "pon",
        opposite.hand.slice(0, 2).map(
            (tile) => tile.id
        )
    );

    const result = resolve_reactions(game);

    assert.equal(result.type, "pon");
    assert.equal(result.player_id, opposite.id);
});

test("론이 퐁보다 우선", () => {
    const {
        game,
        next,
        opposite
    } = create_reaction_game(31);

    next.hand = make_hand([31, 31, 0]);

    opposite.hand = make_waiting_hand();

    create_reaction_window(game, allow_test_win);

    submit_reaction(
        game,
        next.id,
        "pon",
        next.hand.slice(0, 2).map(
            (tile) => tile.id
        )
    );

    submit_reaction(
        game,
        opposite.id,
        "ron"
    );

    const result = resolve_reactions(game);

    assert.equal(result.type, "ron");
    assert.equal(result.winners.length, 1);
    assert.equal(result.winners[0].player_id, opposite.id);
    assert.equal(next.melds.length, 0);
});

test("동시 론 복수 화료 후보 처리", () => {
    const {
        game,
        next,
        opposite
    } = create_reaction_game(31);

    next.hand = make_waiting_hand();

    opposite.hand = make_waiting_hand();

    create_reaction_window(game, allow_test_win);

    submit_reaction(game, next.id, "ron");

    submit_reaction(game, opposite.id, "ron");

    const result = resolve_reactions(game);

    assert.equal(result.winners.length, 2);
    assert.equal(game.status, "round_end");
});

test("론 패스 이후 일시 후리텐 적용", () => {
    const { game, next } = create_reaction_game(31);

    next.hand = make_waiting_hand();

    create_reaction_window(game, allow_test_win);

    submit_reaction(game, next.id, "pass");

    assert.equal(next.is_temporary_furiten, true);

    pass_remaining(game);

    resolve_reactions(game);
});

test("중복 행동 선택 거부", () => {
    const { game, next } = create_reaction_game(31);

    next.hand = make_waiting_hand();

    create_reaction_window(game, allow_test_win);

    submit_reaction(game, next.id, "pass");

    assert.throws(() => {
        submit_reaction(game, next.id, "ron");
    });
});

test("모든 플레이어 선택 이전 행동 확정 거부", () => {
    const { game, next } = create_reaction_game(31);

    next.hand = make_waiting_hand();

    create_reaction_window(game, allow_test_win);

    assert.equal(is_reaction_ready(game), false);

    assert.throws(() => {
        resolve_reactions(game);
    });
});