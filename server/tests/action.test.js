const test = require("node:test");
const assert = require("node:assert/strict");

const {
    create_tile_from_index
} = require("../src/rules/hand");

const {
    can_riichi,
    get_riichi_candidates
} = require("../src/rules/riichi");

const {
    get_chi_candidates,
    get_pon_candidates,
    get_daiminkan_candidates,
    get_ankan_candidates,
    get_kakan_candidates
} = require("../src/rules/calls");

let next_tile_id = 0;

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
    const players = Array.from(
        { length: 4 },
        (_, index) => ({
            id: `player_${index}`,
            score: 25000,
            hand: [],
            drawn_tile: null,
            melds: [],
            is_riichi: false
        })
    );

    return {
        status: "playing",
        turn_phase: "discard",
        current_player_index: 0,
        live_wall: Array(30).fill(null),
        kan_count: 0,
        last_discard: null,
        players: players
    };
}

function create_riichi_game() {
    const game = create_test_game();

    game.players[0].hand = make_hand([
        0, 1, 2,
        9, 10, 11,
        18, 19, 20,
        27, 27, 27,
        31
    ]);

    game.players[0].drawn_tile = make_tile(32);

    return game;
}

function create_reaction_game(index) {
    const game = create_test_game();

    game.turn_phase = "reaction";

    game.last_discard = {
        player_id: "player_0",
        player_index: 0,
        tile: make_tile(index)
    };

    return game;
}

test("리치 가능 여부 판정", () => {
    const game = create_riichi_game();

    assert.equal(
        can_riichi(game, "player_0"),
        true
    );
});

test("리치 선언 타패 후보 판정", () => {
    const game = create_riichi_game();

    const candidates = get_riichi_candidates(
        game,
        "player_0"
    );

    assert.ok(
        candidates.some(
            (candidate) =>
                candidate.tile_id ===
                game.players[0].drawn_tile.id
        )
    );
});

test("1000점 미만 리치 거부", () => {
    const game = create_riichi_game();

    game.players[0].score = 900;

    assert.equal(
        can_riichi(game, "player_0"),
        false
    );
});

test("패산 4개 미만 리치 거부", () => {
    const game = create_riichi_game();

    game.live_wall = Array(3).fill(null);

    assert.equal(
        can_riichi(game, "player_0"),
        false
    );
});

test("중복 리치 거부", () => {
    const game = create_riichi_game();

    game.players[0].is_riichi = true;

    assert.equal(
        can_riichi(game, "player_0"),
        false
    );
});

test("울기 이후 리치 거부", () => {
    const game = create_riichi_game();

    game.players[0].melds.push({
        type: "pon",
        tiles: make_hand([28, 28, 28])
    });

    assert.equal(
        can_riichi(game, "player_0"),
        false
    );
});

test("다른 플레이어 차례 리치 거부", () => {
    const game = create_riichi_game();

    assert.equal(
        can_riichi(game, "player_1"),
        false
    );
});

test("치 3가지 형태 판정", () => {
    const game = create_reaction_game(4);

    game.players[1].hand = make_hand([
        2, 3, 5, 6
    ]);

    assert.equal(
        get_chi_candidates(game, "player_1").length,
        3
    );
});

test("상가 이외의 타패 치 거부", () => {
    const game = create_reaction_game(4);

    game.players[2].hand = make_hand([2, 3]);

    assert.equal(
        get_chi_candidates(game, "player_2").length,
        0
    );
});

test("자패 치 거부", () => {
    const game = create_reaction_game(27);

    game.players[1].hand = make_hand([28, 29]);

    assert.equal(
        get_chi_candidates(game, "player_1").length,
        0
    );
});

test("퐁 가능 여부 판정", () => {
    const game = create_reaction_game(27);

    game.players[2].hand = make_hand([27, 27]);

    assert.equal(
        get_pon_candidates(game, "player_2").length,
        1
    );
});

test("대명깡 가능 여부 판정", () => {
    const game = create_reaction_game(27);

    game.players[3].hand = make_hand([
        27, 27, 27
    ]);

    assert.equal(
        get_daiminkan_candidates(game, "player_3").length,
        1
    );
});

test("리치 이후 퐁 거부", () => {
    const game = create_reaction_game(27);

    game.players[1].hand = make_hand([27, 27]);

    game.players[1].is_riichi = true;

    assert.equal(
        get_pon_candidates(game, "player_1").length,
        0
    );
});

test("자신의 타패 퐁 거부", () => {
    const game = create_reaction_game(27);

    game.players[0].hand = make_hand([27, 27]);

    assert.equal(
        get_pon_candidates(game, "player_0").length,
        0
    );
});

test("패산 소진 이후 울기 거부", () => {
    const game = create_reaction_game(27);

    game.live_wall = [];

    game.players[1].hand = make_hand([
        27, 27, 27
    ]);

    assert.equal(
        get_pon_candidates(game, "player_1").length,
        0
    );

    assert.equal(
        get_daiminkan_candidates(game, "player_1").length,
        0
    );
});

test("안깡 가능 여부 판정", () => {
    const game = create_test_game();

    game.players[0].hand = make_hand([
        27, 27, 27
    ]);

    game.players[0].drawn_tile = make_tile(27);

    assert.equal(
        get_ankan_candidates(game, "player_0").length,
        1
    );
});

test("가깡 가능 여부 판정", () => {
    const game = create_test_game();

    game.players[0].melds = [
        {
            type: "pon",
            tiles: make_hand([27, 27, 27])
        }
    ];

    game.players[0].drawn_tile = make_tile(27);

    assert.equal(
        get_kakan_candidates(game, "player_0").length,
        1
    );
});

test("5번째 깡 거부", () => {
    const game = create_test_game();

    game.kan_count = 4;

    game.players[0].hand = make_hand([
        27, 27, 27
    ]);

    game.players[0].drawn_tile = make_tile(27);

    assert.equal(
        get_ankan_candidates(game, "player_0").length,
        0
    );
});