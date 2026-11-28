const test = require("node:test");
const assert = require("node:assert/strict");

const {
    create_tile_from_index
} = require("../src/rules/hand");

const {
    get_dora_index,
    count_indicator_dora,
    count_red_dora,
    calculate_dora
} = require("../src/rules/dora");

const {
    evaluate_yaku
} = require("../src/rules/yaku");

const {
    evaluate_win,
    can_win
} = require("../src/rules/evaluation");

function make_tile(index) {
    return create_tile_from_index(index);
}

function make_hand(indices) {
    return indices.map(make_tile);
}

function create_test_game(indices, type = "ron") {
    const tiles = make_hand(indices);

    const winning_tile = tiles.pop();

    const player = {
        id: "player_0",
        seat_wind: "south",
        hand: tiles,
        melds: [],
        is_riichi: false,
        is_ippatsu: false,
        is_rinshan: false
    };

    const game = {
        round_wind: "east",
        players: [player],
        dora_indicators: [],
        ura_dora_indicators: []
    };

    const candidate = {
        type: type,
        player_id: player.id,
        winning_tile: winning_tile
    };

    return {
        game,
        player,
        candidate
    };
}

function has_yaku(result, id) {
    return result.yaku.some(
        (item) => item.id === id
    );
}

test("일반 수패 도라 순환", () => {
    assert.equal(get_dora_index(make_tile(0)), 1);
    assert.equal(get_dora_index(make_tile(8)), 0);
    assert.equal(get_dora_index(make_tile(17)), 9);
    assert.equal(get_dora_index(make_tile(26)), 18);
});

test("풍패 도라 순환", () => {
    assert.equal(get_dora_index(make_tile(27)), 28);
    assert.equal(get_dora_index(make_tile(30)), 27);
});

test("삼원패 도라 순환", () => {
    assert.equal(get_dora_index(make_tile(31)), 32);
    assert.equal(get_dora_index(make_tile(33)), 31);
});

test("중복 도라 표시패 계산", () => {
    const tiles = make_hand([4, 4, 4]);

    const indicators = make_hand([3, 3]);

    assert.equal(
        count_indicator_dora(tiles, indicators),
        6
    );
});

test("적도라 계산", () => {
    const tiles = make_hand([4, 13, 22]);

    tiles[0].is_red = true;

    tiles[1].is_red = true;

    assert.equal(count_red_dora(tiles), 2);
});

test("리치 없이 우라도라 미적용", () => {
    const { game, player, candidate } = create_test_game([
        0, 1, 2,
        9, 10, 11,
        18, 19, 20,
        27, 27, 27,
        31, 31
    ]);

    game.ura_dora_indicators = make_hand([33]);

    const result = calculate_dora(
        game,
        player,
        candidate.winning_tile
    );

    assert.equal(result.ura_dora, 0);
});

test("리치 이후 우라도라 적용", () => {
    const { game, player, candidate } = create_test_game([
        0, 1, 2,
        9, 10, 11,
        18, 19, 20,
        27, 27, 27,
        31, 31
    ]);

    player.is_riichi = true;

    game.ura_dora_indicators = make_hand([33]);

    const result = calculate_dora(
        game,
        player,
        candidate.winning_tile
    );

    assert.equal(result.ura_dora, 2);
});

test("리치 및 일발 판정", () => {
    const { game, player, candidate } = create_test_game([
        0, 1, 2,
        9, 10, 11,
        18, 19, 20,
        27, 27, 27,
        31, 31
    ]);

    player.is_riichi = true;

    player.is_ippatsu = true;

    const result = evaluate_yaku(game, candidate);

    assert.equal(has_yaku(result, "riichi"), true);
    assert.equal(has_yaku(result, "ippatsu"), true);
});

test("멘젠쯔모 판정", () => {
    const { game, candidate } = create_test_game([
        0, 1, 2,
        9, 10, 11,
        18, 19, 20,
        27, 27, 27,
        31, 31
    ], "tsumo");

    const result = evaluate_yaku(game, candidate);

    assert.equal(has_yaku(result, "menzen_tsumo"), true);
});

test("탕야오 판정", () => {
    const { game, candidate } = create_test_game([
        1, 2, 3,
        10, 11, 12,
        19, 20, 21,
        4, 4, 4,
        13, 13
    ]);

    const result = evaluate_yaku(game, candidate);

    assert.equal(has_yaku(result, "tanyao"), true);
});

test("삼원패 역패 판정", () => {
    const { game, candidate } = create_test_game([
        0, 1, 2,
        9, 10, 11,
        18, 19, 20,
        31, 31, 31,
        32, 32
    ]);

    const result = evaluate_yaku(game, candidate);

    assert.equal(has_yaku(result, "haku"), true);
    assert.equal(result.han, 1);
});

test("연풍패 2판 계산", () => {
    const { game, player, candidate } = create_test_game([
        0, 1, 2,
        9, 10, 11,
        18, 19, 20,
        27, 27, 27,
        31, 31
    ]);

    player.seat_wind = "east";

    const result = evaluate_yaku(game, candidate);

    assert.equal(has_yaku(result, "seat_wind"), true);
    assert.equal(has_yaku(result, "round_wind"), true);
    assert.equal(result.han, 2);
});

test("치또이츠 판정", () => {
    const { game, candidate } = create_test_game([
        0, 0,
        3, 3,
        9, 9,
        12, 12,
        18, 18,
        27, 27,
        31, 31
    ]);

    const result = evaluate_yaku(game, candidate);

    assert.equal(has_yaku(result, "chiitoitsu"), true);
    assert.equal(result.han, 2);
});

test("혼일색 판정", () => {
    const { game, candidate } = create_test_game([
        0, 1, 2,
        3, 4, 5,
        6, 7, 8,
        27, 27, 27,
        31, 31
    ]);

    const result = evaluate_yaku(game, candidate);

    assert.equal(has_yaku(result, "honitsu"), true);
});

test("청일색 판정", () => {
    const { game, candidate } = create_test_game([
        0, 1, 2,
        3, 4, 5,
        6, 7, 8,
        0, 0, 0,
        8, 8
    ]);

    const result = evaluate_yaku(game, candidate);

    assert.equal(has_yaku(result, "chinitsu"), true);
    assert.equal(result.han, 6);
});

test("영상개화 판정", () => {
    const { game, player, candidate } = create_test_game([
        0, 1, 2,
        9, 10, 11,
        18, 19, 20,
        27, 27, 27,
        31, 31
    ], "tsumo");

    player.is_rinshan = true;

    const result = evaluate_yaku(game, candidate);

    assert.equal(has_yaku(result, "rinshan_kaihou"), true);
});

test("국사무쌍 13면 대기 더블 역만", () => {
    const { game, candidate } = create_test_game([
        0, 8,
        9, 17,
        18, 26,
        27, 28, 29, 30,
        31, 32, 33,
        33
    ]);

    const result = evaluate_yaku(game, candidate);

    assert.equal(result.yakuman, 2);
});

test("대삼원 판정", () => {
    const { game, candidate } = create_test_game([
        31, 31, 31,
        32, 32, 32,
        33, 33, 33,
        0, 1, 2,
        9, 9
    ]);

    const result = evaluate_yaku(game, candidate);

    assert.equal(has_yaku(result, "daisangen"), true);
    assert.equal(result.yakuman, 1);
});

test("복합 역만 중첩 계산", () => {
    const { game, candidate } = create_test_game([
        31, 31, 31,
        32, 32, 32,
        33, 33, 33,
        27, 27, 27,
        28, 28
    ]);

    const result = evaluate_yaku(game, candidate);

    assert.equal(has_yaku(result, "daisangen"), true);
    assert.equal(has_yaku(result, "tsuuiisou"), true);
    assert.equal(result.yakuman, 2);
});

test("도라만 존재하는 무역 화료 거부", () => {
    const { game, candidate } = create_test_game([
        0, 1, 2,
        12, 13, 14,
        19, 20, 21,
        6, 6, 6,
        31, 31
    ]);

    game.dora_indicators = make_hand([33]);

    assert.equal(can_win(game, candidate), false);
});

test("역과 도라 종합 판수 계산", () => {
    const { game, player, candidate } = create_test_game([
        0, 1, 2,
        9, 10, 11,
        18, 19, 20,
        27, 27, 27,
        31, 31
    ]);

    player.is_riichi = true;

    game.dora_indicators = make_hand([33]);

    const result = evaluate_win(game, candidate);

    assert.equal(result.yaku_han, 6);
    assert.equal(result.dora.total, 2);
    assert.equal(result.total_han, 8);
});

test("역만 화료 시 일반 도라 미적용", () => {
    const { game, candidate } = create_test_game([
        31, 31, 31,
        32, 32, 32,
        33, 33, 33,
        0, 1, 2,
        9, 9
    ]);

    game.dora_indicators = make_hand([33]);

    const result = evaluate_win(game, candidate);

    assert.equal(result.yakuman, 1);
    assert.equal(result.dora.total, 0);
});