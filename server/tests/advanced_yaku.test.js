const test = require("node:test");
const assert = require("node:assert/strict");

const {
    create_tile_from_index
} = require("../src/rules/hand");

const {
    get_winning_patterns
} = require("../src/rules/decomposition");

const {
    evaluate_win,
    evaluate_win_patterns
} = require("../src/rules/evaluation");

function make_hand(indices) {
    return indices.map(
        create_tile_from_index
    );
}

function create_test_game(
    indices,
    type = "ron",
    melds = []
) {
    const tiles = make_hand(indices);

    const winning_tile = tiles.pop();

    const player = {
        id: "player_0",
        seat_wind: "south",
        hand: tiles,
        melds: melds,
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
    return result !== null &&
        result.yaku.some(
            (item) => item.id === id
        );
}

test("일반형 멘쯔 4개와 머리 분해", () => {
    const { player, candidate } = create_test_game([
        0, 1, 2,
        9, 10, 11,
        18, 19, 20,
        27, 27, 27,
        31, 31
    ]);

    const patterns = get_winning_patterns(
        player.hand,
        candidate.winning_tile
    );

    assert.ok(patterns.length > 0);
    assert.equal(patterns[0].groups.length, 4);
    assert.equal(patterns[0].pair_index, 31);
});

test("양면 대기 분해", () => {
    const { player, candidate } = create_test_game([
        1, 2,
        9, 10, 11,
        18, 19, 20,
        27, 27, 27,
        31, 31,
        3
    ]);

    const patterns = get_winning_patterns(
        player.hand,
        candidate.winning_tile
    );

    assert.ok(
        patterns.some(
            (pattern) => pattern.wait_type === "ryanmen"
        )
    );
});

test("간짱 대기 분해", () => {
    const { player, candidate } = create_test_game([
        1, 3,
        9, 10, 11,
        18, 19, 20,
        27, 27, 27,
        31, 31,
        2
    ]);

    const patterns = get_winning_patterns(
        player.hand,
        candidate.winning_tile
    );

    assert.ok(
        patterns.some(
            (pattern) => pattern.wait_type === "kanchan"
        )
    );
});

test("변짱 대기 분해", () => {
    const { player, candidate } = create_test_game([
        0, 1,
        9, 10, 11,
        18, 19, 20,
        27, 27, 27,
        31, 31,
        2
    ]);

    const patterns = get_winning_patterns(
        player.hand,
        candidate.winning_tile
    );

    assert.ok(
        patterns.some(
            (pattern) => pattern.wait_type === "penchan"
        )
    );
});

test("핑후 판정", () => {
    const { game, candidate } = create_test_game([
        1, 2,
        4, 5, 6,
        10, 11, 12,
        19, 20, 21,
        13, 13,
        3
    ]);

    assert.equal(
        has_yaku(
            evaluate_win(game, candidate),
            "pinfu"
        ),
        true
    );
});

test("역패 머리 핑후 거부", () => {
    const { game, candidate } = create_test_game([
        1, 2,
        4, 5, 6,
        10, 11, 12,
        19, 20, 21,
        31, 31,
        3
    ]);

    assert.equal(
        has_yaku(
            evaluate_win(game, candidate),
            "pinfu"
        ),
        false
    );
});

test("이페코 판정", () => {
    const { game, candidate } = create_test_game([
        0, 1, 2,
        0, 1, 2,
        12, 13, 14,
        21, 22, 23,
        31, 31
    ]);

    assert.equal(
        has_yaku(
            evaluate_win(game, candidate),
            "iipeikou"
        ),
        true
    );
});

test("량페코와 치또이츠 중복 적용 방지", () => {
    const { game, candidate } = create_test_game([
        0, 1, 2,
        0, 1, 2,
        12, 13, 14,
        12, 13, 14,
        31, 31
    ]);

    const result = evaluate_win(
        game,
        candidate
    );

    assert.equal(has_yaku(result, "ryanpeikou"), true);
    assert.equal(has_yaku(result, "iipeikou"), false);
    assert.equal(has_yaku(result, "chiitoitsu"), false);
});

test("삼색동순 판정", () => {
    const { game, candidate } = create_test_game([
        0, 1, 2,
        9, 10, 11,
        18, 19, 20,
        27, 27, 27,
        31, 31
    ]);

    assert.equal(
        has_yaku(
            evaluate_win(game, candidate),
            "sanshoku_doujun"
        ),
        true
    );
});

test("일기통관 판정", () => {
    const { game, candidate } = create_test_game([
        0, 1, 2,
        3, 4, 5,
        6, 7, 8,
        27, 27, 27,
        31, 31
    ]);

    assert.equal(
        has_yaku(
            evaluate_win(game, candidate),
            "ittsu"
        ),
        true
    );
});

test("또이또이 판정", () => {
    const melds = [
        {
            type: "pon",
            tiles: make_hand([27, 27, 27])
        }
    ];

    const { game, candidate } = create_test_game([
        0, 0, 0,
        9, 9, 9,
        18, 18, 18,
        31, 31
    ], "ron", melds);

    assert.equal(
        has_yaku(
            evaluate_win(game, candidate),
            "toitoi"
        ),
        true
    );
});

test("삼암각 판정", () => {
    const { game, candidate } = create_test_game([
        0, 0, 0,
        9, 9, 9,
        18, 18, 18,
        3, 4, 5,
        31, 31
    ]);

    assert.equal(
        has_yaku(
            evaluate_win(game, candidate),
            "sanankou"
        ),
        true
    );
});

test("삼색동각 판정", () => {
    const { game, candidate } = create_test_game([
        4, 4, 4,
        13, 13, 13,
        22, 22, 22,
        0, 1, 2,
        31, 31
    ]);

    assert.equal(
        has_yaku(
            evaluate_win(game, candidate),
            "sanshoku_doukou"
        ),
        true
    );
});

test("찬타 판정", () => {
    const { game, candidate } = create_test_game([
        0, 1, 2,
        15, 16, 17,
        18, 19, 20,
        27, 27, 27,
        31, 31
    ]);

    assert.equal(
        has_yaku(
            evaluate_win(game, candidate),
            "chanta"
        ),
        true
    );
});

test("준찬타 판정", () => {
    const { game, candidate } = create_test_game([
        0, 1, 2,
        15, 16, 17,
        18, 19, 20,
        8, 8, 8,
        26, 26
    ]);

    const result = evaluate_win(
        game,
        candidate
    );

    assert.equal(has_yaku(result, "junchan"), true);
    assert.equal(has_yaku(result, "chanta"), false);
});

test("소삼원 판정", () => {
    const { game, candidate } = create_test_game([
        31, 31, 31,
        32, 32, 32,
        0, 1, 2,
        12, 13, 14,
        33, 33
    ]);

    assert.equal(
        has_yaku(
            evaluate_win(game, candidate),
            "shousangen"
        ),
        true
    );
});

test("사암각 단기 더블 역만 판정", () => {
    const { game, candidate } = create_test_game([
        0, 0, 0,
        9, 9, 9,
        18, 18, 18,
        4, 4, 4,
        31, 31
    ]);

    const result = evaluate_win(
        game,
        candidate
    );

    assert.equal(has_yaku(result, "suuankou"), true);
    assert.equal(result.yakuman, 2);
});

test("샤보 대기 론은 사암각 불인정", () => {
    const { game, candidate } = create_test_game([
        0, 0, 0,
        9, 9, 9,
        18, 18, 18,
        31, 31,
        4, 4,
        4
    ]);

    const result = evaluate_win(
        game,
        candidate
    );

    assert.equal(has_yaku(result, "suuankou"), false);
    assert.equal(has_yaku(result, "sanankou"), true);
});

test("샤보 대기 쯔모는 사암각 인정", () => {
    const { game, candidate } = create_test_game([
        0, 0, 0,
        9, 9, 9,
        18, 18, 18,
        31, 31,
        4, 4,
        4
    ], "tsumo");

    const result = evaluate_win(
        game,
        candidate
    );

    assert.equal(has_yaku(result, "suuankou"), true);
    assert.equal(result.yakuman, 1);
});

test("삼깡즈 판정", () => {
    const melds = [
        {
            type: "ankan",
            tiles: make_hand([0, 0, 0, 0])
        },
        {
            type: "daiminkan",
            tiles: make_hand([9, 9, 9, 9])
        },
        {
            type: "kakan",
            tiles: make_hand([18, 18, 18, 18])
        }
    ];

    const { game, candidate } = create_test_game([
        3, 4, 5,
        31, 31
    ], "ron", melds);

    assert.equal(
        has_yaku(
            evaluate_win(game, candidate),
            "sankantsu"
        ),
        true
    );
});

test("사깡즈 판정", () => {
    const melds = [
        {
            type: "ankan",
            tiles: make_hand([0, 0, 0, 0])
        },
        {
            type: "daiminkan",
            tiles: make_hand([9, 9, 9, 9])
        },
        {
            type: "kakan",
            tiles: make_hand([18, 18, 18, 18])
        },
        {
            type: "ankan",
            tiles: make_hand([4, 4, 4, 4])
        }
    ];

    const { game, candidate } = create_test_game([
        31, 31
    ], "ron", melds);

    const result = evaluate_win(
        game,
        candidate
    );

    assert.equal(has_yaku(result, "suukantsu"), true);
    assert.equal(result.yakuman, 1);
});

test("복수 화료 형태 개별 평가", () => {
    const { game, candidate } = create_test_game([
        0, 1, 2,
        0, 1, 2,
        12, 13, 14,
        12, 13, 14,
        31, 31
    ]);

    const results = evaluate_win_patterns(
        game,
        candidate
    );

    assert.ok(
        results.some(
            (result) =>
                result.pattern.type === "seven_pairs"
        )
    );

    assert.ok(
        results.some(
            (result) =>
                result.pattern.type === "standard"
        )
    );
});