const test = require("node:test");
const assert = require("node:assert/strict");

const {
    create_tile_from_index
} = require("../src/rules/hand");

const {
    calculate_group_fu,
    calculate_pair_fu,
    calculate_wait_fu
} = require("../src/rules/fu");

const {
    calculate_base_points,
    calculate_score
} = require("../src/rules/score");

const {
    evaluate_win,
    evaluate_win_patterns
} = require("../src/rules/evaluation");

function create_test_game(
    indices,
    type = "ron",
    melds = []
) {
    const tiles = indices.map(
        create_tile_from_index
    );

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
        ura_dora_indicators: [],
        honba: 0,
        riichi_sticks: 0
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

function create_group(
    type,
    index,
    is_open = false,
    completed_by_ron = false
) {
    return {
        type: type,
        indices: Array(
            type === "quad" ? 4 : 3
        ).fill(index),
        is_open: is_open,
        completed_by_ron: completed_by_ron
    };
}

test("중장패 명커쯔 2부", () => {
    assert.equal(
        calculate_group_fu(
            create_group("triplet", 4, true)
        ),
        2
    );
});

test("중장패 암커쯔 4부", () => {
    assert.equal(
        calculate_group_fu(
            create_group("triplet", 4)
        ),
        4
    );
});

test("요구패 명커쯔 4부", () => {
    assert.equal(
        calculate_group_fu(
            create_group("triplet", 27, true)
        ),
        4
    );
});

test("요구패 암커쯔 8부", () => {
    assert.equal(
        calculate_group_fu(
            create_group("triplet", 27)
        ),
        8
    );
});

test("중장패 명깡 8부", () => {
    assert.equal(
        calculate_group_fu(
            create_group("quad", 4, true)
        ),
        8
    );
});

test("중장패 안깡 16부", () => {
    assert.equal(
        calculate_group_fu(
            create_group("quad", 4)
        ),
        16
    );
});

test("요구패 명깡 16부", () => {
    assert.equal(
        calculate_group_fu(
            create_group("quad", 27, true)
        ),
        16
    );
});

test("요구패 안깡 32부", () => {
    assert.equal(
        calculate_group_fu(
            create_group("quad", 27)
        ),
        32
    );
});

test("샤보 론 완성 커쯔는 명커쯔 부수 적용", () => {
    assert.equal(
        calculate_group_fu(
            create_group("triplet", 4, false, true)
        ),
        2
    );
});

test("연풍패 머리 4부", () => {
    const game = {
        round_wind: "east"
    };

    const player = {
        seat_wind: "east"
    };

    assert.equal(
        calculate_pair_fu(game, player, 27),
        4
    );
});

test("삼원패 머리 2부", () => {
    const game = {
        round_wind: "east"
    };

    const player = {
        seat_wind: "south"
    };

    assert.equal(
        calculate_pair_fu(game, player, 31),
        2
    );
});

test("대기 형태별 부수 계산", () => {
    assert.equal(calculate_wait_fu("tanki"), 2);
    assert.equal(calculate_wait_fu("kanchan"), 2);
    assert.equal(calculate_wait_fu("penchan"), 2);
    assert.equal(calculate_wait_fu("ryanmen"), 0);
    assert.equal(calculate_wait_fu("shanpon"), 0);
});

test("핑후 쯔모 20부", () => {
    const { game, candidate } = create_test_game([
        1, 2,
        4, 5, 6,
        10, 11, 12,
        19, 20, 21,
        13, 13,
        3
    ], "tsumo");

    const result = evaluate_win(game, candidate);

    assert.equal(result.fu, 20);
});

test("핑후 론 30부", () => {
    const { game, candidate } = create_test_game([
        1, 2,
        4, 5, 6,
        10, 11, 12,
        19, 20, 21,
        13, 13,
        3
    ]);

    const result = evaluate_win(game, candidate);

    assert.equal(result.fu, 30);
});

test("치또이츠 고정 25부", () => {
    const { game, candidate } = create_test_game([
        0, 0,
        3, 3,
        9, 9,
        12, 12,
        18, 18,
        27, 27,
        31, 31
    ]);

    const result = evaluate_win(game, candidate);

    assert.equal(result.fu, 25);
});

test("부수 10단위 올림", () => {
    const { game, candidate } = create_test_game([
        0, 1, 2,
        9, 10, 11,
        18, 19, 20,
        27, 27, 27,
        31, 31
    ]);

    const result = evaluate_win(game, candidate);

    assert.equal(result.raw_fu, 42);
    assert.equal(result.fu, 50);
});

test("울기 론 최소 30부", () => {
    const melds = [
        {
            type: "chi",
            tiles: [1, 2, 3].map(
                create_tile_from_index
            )
        }
    ];

    const { game, candidate } = create_test_game([
        4, 5, 6,
        10, 11, 12,
        19, 20,
        13, 13,
        21
    ], "ron", melds);

    const result = evaluate_win(game, candidate);

    assert.equal(result.fu, 30);
});

test("자 1판 30부 론 1000점", () => {
    const result = calculate_score({
        han: 1,
        fu: 30
    });

    assert.equal(result.ron_payment, 1000);
});

test("친 1판 30부 론 1500점", () => {
    const result = calculate_score({
        han: 1,
        fu: 30,
        is_dealer: true
    });

    assert.equal(result.ron_payment, 1500);
});

test("자 2판 30부 론 2000점", () => {
    const result = calculate_score({
        han: 2,
        fu: 30
    });

    assert.equal(result.ron_payment, 2000);
});

test("자 3판 40부 론 5200점", () => {
    const result = calculate_score({
        han: 3,
        fu: 40
    });

    assert.equal(result.ron_payment, 5200);
});

test("자 4판 30부 론 7700점", () => {
    const result = calculate_score({
        han: 4,
        fu: 30
    });

    assert.equal(result.ron_payment, 7700);
});

test("절상 만관 옵션 적용", () => {
    const result = calculate_score({
        han: 4,
        fu: 30,
        options: {
            kiriage_mangan: true
        }
    });

    assert.equal(result.ron_payment, 8000);
});

test("4판 40부 만관 적용", () => {
    const result = calculate_score({
        han: 4,
        fu: 40
    });

    assert.equal(result.limit, "mangan");
    assert.equal(result.ron_payment, 8000);
});

test("3판 70부 만관 적용", () => {
    const result = calculate_score({
        han: 3,
        fu: 70
    });

    assert.equal(result.limit, "mangan");
    assert.equal(result.ron_payment, 8000);
});

test("만관부터 헤아림 역만까지 등급 계산", () => {
    const cases = [
        [5, 2000, "mangan"],
        [6, 3000, "haneman"],
        [7, 3000, "haneman"],
        [8, 4000, "baiman"],
        [10, 4000, "baiman"],
        [11, 6000, "sanbaiman"],
        [12, 6000, "sanbaiman"],
        [13, 8000, "kazoe_yakuman"]
    ];

    for (const [han, points, limit] of cases) {
        const result = calculate_base_points(
            han,
            30
        );

        assert.equal(result.base_points, points);
        assert.equal(result.limit, limit);
    }
});

test("헤아림 역만 비활성화 시 삼배만", () => {
    const result = calculate_base_points(
        13,
        30,
        0,
        {
            kazoe_yakuman: false
        }
    );

    assert.equal(result.base_points, 6000);
    assert.equal(result.limit, "sanbaiman");
});

test("자 만관 쯔모 2000 4000", () => {
    const result = calculate_score({
        han: 5,
        fu: 30,
        type: "tsumo"
    });

    assert.equal(result.dealer_payment, 4000);
    assert.equal(result.non_dealer_payment, 2000);
    assert.equal(result.total_points, 8000);
});

test("친 만관 쯔모 4000 올", () => {
    const result = calculate_score({
        han: 5,
        fu: 30,
        type: "tsumo",
        is_dealer: true
    });

    assert.equal(result.non_dealer_payment, 4000);
    assert.equal(result.total_points, 12000);
});

test("자 더블 역만 론 64000점", () => {
    const result = calculate_score({
        han: 0,
        fu: 0,
        yakuman: 2
    });

    assert.equal(result.ron_payment, 64000);
});

test("친 더블 역만 론 96000점", () => {
    const result = calculate_score({
        han: 0,
        fu: 0,
        yakuman: 2,
        is_dealer: true
    });

    assert.equal(result.ron_payment, 96000);
});

test("론 본장 및 공탁금 계산", () => {
    const result = calculate_score({
        han: 5,
        fu: 30,
        honba: 2,
        riichi_sticks: 3
    });

    assert.equal(result.ron_payment, 8600);
    assert.equal(result.riichi_bonus, 3000);
    assert.equal(result.total_points, 11600);
});

test("쯔모 본장 및 공탁금 계산", () => {
    const result = calculate_score({
        han: 5,
        fu: 30,
        type: "tsumo",
        honba: 2,
        riichi_sticks: 3
    });

    assert.equal(result.dealer_payment, 4200);
    assert.equal(result.non_dealer_payment, 2200);
    assert.equal(result.total_points, 11600);
});

test("최고 점수 화료 형태 선택", () => {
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

    const result = evaluate_win(
        game,
        candidate
    );

    const highest_score = Math.max(
        ...results.map(
            (item) => item.score.hand_points
        )
    );

    assert.equal(
        result.score.hand_points,
        highest_score
    );
});

test("잘못된 판수 점수 계산 거부", () => {
    assert.throws(() => {
        calculate_score({
            han: 0,
            fu: 30
        });
    });
});