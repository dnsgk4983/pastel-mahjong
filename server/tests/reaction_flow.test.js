const test = require("node:test");
const assert = require("node:assert/strict");

const {
    create_game
} = require("../src/engine/game");

const {
    create_tile_from_index
} = require("../src/rules/hand");

const {
    open_reaction_flow,
    submit_reaction_flow,
    resolve_reaction_flow
} = require("../src/engine/reaction_flow");

let next_tile_id = 1000;

function make_tile(index) {
    return {
        ...create_tile_from_index(index),
        id: next_tile_id++
    };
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
        player.is_riichi = false;
    }

    game.reaction_window = null;
    game.pending_riichi = null;

    return game;
}

function get_player(game, offset = 0) {
    return game.players[
        (game.dealer_index + offset) % 4
    ];
}

function set_discard(game, index = 27) {
    const player = get_player(game, 3);

    const player_index = (
        game.dealer_index + 3
    ) % 4;

    const discard = {
        tile: make_tile(index),
        is_called: false,
        is_tsumogiri: false,
        is_riichi_declaration: false,
        turn_number: 3
    };

    player.discards = [discard];

    game.current_player_index = player_index;
    game.turn_phase = "reaction";

    game.last_discard = {
        ...discard,
        player_id: player.id,
        player_index: player_index,
        discard_index: 0
    };

    return discard;
}

function set_suufon_renda(game) {
    set_discard(game, 27);

    for (let offset = 0; offset < 3; offset++) {
        const player = get_player(game, offset);

        player.discards = [{
            tile: make_tile(27),
            is_called: false
        }];
    }
}

function set_ron_hand(player) {
    player.hand = [
        0, 1, 2,
        9, 10, 11,
        18, 19, 20,
        31, 31, 31,
        27
    ].map(make_tile);
}

function allow_win() {
    return true;
}

function deny_win() {
    return false;
}

test("행동 선택 대상이 없으면 즉시 턴 전환", () => {
    const game = create_test_game();

    set_discard(game);

    const result = open_reaction_flow(
        game,
        deny_win
    );

    assert.equal(result.is_resolved, true);
    assert.equal(game.turn_phase, "draw");
    assert.equal(
        game.current_player_index,
        game.dealer_index
    );
});

test("사풍연타 발생 시 자동 도중유국 실행", () => {
    const game = create_test_game();

    set_suufon_renda(game);

    const result = open_reaction_flow(
        game,
        deny_win
    );

    assert.equal(result.is_resolved, true);
    assert.equal(result.result.type, "abortive_draw");
    assert.equal(result.result.reason, "suufon_renda");
    assert.equal(game.status, "round_end");
});

test("론 후보 존재 시 행동 선택 대기", () => {
    const game = create_test_game();

    set_discard(game);

    set_ron_hand(
        get_player(game)
    );

    const result = open_reaction_flow(
        game,
        allow_win
    );

    assert.equal(result.is_resolved, false);
    assert.equal(game.turn_phase, "reaction");
    assert.notEqual(game.reaction_window, null);
});

test("론 선택 시 사풍연타보다 화료 우선", () => {
    const game = create_test_game();

    set_suufon_renda(game);

    const player = get_player(game);

    player.discards[0].tile = make_tile(28);

    set_ron_hand(player);

    open_reaction_flow(
        game,
        allow_win
    );

    player.discards[0].tile = make_tile(27);

    const result = submit_reaction_flow(
        game,
        player.id,
        "ron"
    );

    assert.equal(result.is_resolved, true);
    assert.equal(game.round_result.type, "ron");
    assert.equal(game.status, "round_end");
});

test("론 패스 이후 사풍연타 자동 실행", () => {
    const game = create_test_game();

    set_suufon_renda(game);

    const player = get_player(game);

    player.discards[0].tile = make_tile(28);

    set_ron_hand(player);

    open_reaction_flow(
        game,
        allow_win
    );

    player.discards[0].tile = make_tile(27);

    const result = submit_reaction_flow(
        game,
        player.id,
        "pass"
    );

    assert.equal(result.is_resolved, true);
    assert.equal(result.result.reason, "suufon_renda");
});

test("모든 행동 선택 완료 전 자동 확정 방지", () => {
    const game = create_test_game();

    set_discard(game);

    const first_player = get_player(game, 0);
    const second_player = get_player(game, 1);

    set_ron_hand(first_player);
    set_ron_hand(second_player);

    open_reaction_flow(
        game,
        allow_win
    );

    const result = submit_reaction_flow(
        game,
        first_player.id,
        "pass"
    );

    assert.equal(result.is_resolved, false);
    assert.equal(game.status, "playing");
    assert.equal(game.turn_phase, "reaction");
});

test("모든 플레이어 패스 이후 턴 자동 전환", () => {
    const game = create_test_game();

    set_discard(game);

    const first_player = get_player(game, 0);
    const second_player = get_player(game, 1);

    set_ron_hand(first_player);
    set_ron_hand(second_player);

    open_reaction_flow(
        game,
        allow_win
    );

    submit_reaction_flow(
        game,
        first_player.id,
        "pass"
    );

    const result = submit_reaction_flow(
        game,
        second_player.id,
        "pass"
    );

    assert.equal(result.is_resolved, true);
    assert.equal(game.turn_phase, "draw");
    assert.equal(game.reaction_window, null);
});

test("행동 선택 미완료 강제 확정 거부", () => {
    const game = create_test_game();

    set_discard(game);

    set_ron_hand(
        get_player(game)
    );

    open_reaction_flow(
        game,
        allow_win
    );

    assert.throws(() => {
        resolve_reaction_flow(game);
    });
});

test("행동 선택 정보 없는 확정 거부", () => {
    const game = create_test_game();

    set_discard(game);

    assert.throws(() => {
        resolve_reaction_flow(game);
    });
});

test("잘못된 화료 판정 함수 거부", () => {
    const game = create_test_game();

    set_discard(game);

    assert.throws(() => {
        open_reaction_flow(game, null);
    });
});

test("도중유국 종료 이후 중복 확정 거부", () => {
    const game = create_test_game();

    set_suufon_renda(game);

    open_reaction_flow(
        game,
        deny_win
    );

    assert.throws(() => {
        resolve_reaction_flow(game);
    });
});