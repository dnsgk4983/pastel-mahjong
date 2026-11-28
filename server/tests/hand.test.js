const test = require("node:test");
const assert = require("node:assert/strict");

const {
    create_tile_from_index,
    get_tile_index,
    get_agari_types,
    is_agari,
    get_waiting_tiles,
    is_tenpai
} = require("../src/rules/hand");

function make_hand(indices) {
    return indices.map(
        (index) => create_tile_from_index(index)
    );
}

test("34종 마작패 인덱스 변환", () => {
    for (let index = 0; index < 34; index++) {
        const tile = create_tile_from_index(index);

        assert.equal(get_tile_index(tile), index);
    }
});

test("일반형 4멘쯔 1머리 판정", () => {
    const hand = make_hand([
        0, 1, 2,
        9, 10, 11,
        18, 19, 20,
        27, 27, 27,
        31, 31
    ]);

    assert.equal(is_agari(hand), true);

    assert.ok(
        get_agari_types(hand).includes("standard")
    );
});

test("치또이츠 판정", () => {
    const hand = make_hand([
        0, 0,
        3, 3,
        9, 9,
        12, 12,
        18, 18,
        27, 27,
        31, 31
    ]);

    assert.ok(
        get_agari_types(hand).includes("seven_pairs")
    );
});

test("국사무쌍 판정", () => {
    const hand = make_hand([
        0, 8,
        9, 17,
        18, 26,
        27, 28, 29, 30,
        31, 32, 33,
        33
    ]);

    assert.ok(
        get_agari_types(hand).includes("thirteen_orphans")
    );
});

test("불완전한 화료 형태 거부", () => {
    const hand = make_hand([
        0, 1, 2,
        9, 10, 11,
        18, 19, 20,
        27, 27, 27,
        31, 32
    ]);

    assert.equal(is_agari(hand), false);
});

test("13패 화료 거부", () => {
    const hand = make_hand([
        0, 1, 2,
        9, 10, 11,
        18, 19, 20,
        27, 27, 27,
        31
    ]);

    assert.equal(is_agari(hand), false);
});

test("단기 대기 텐파이 판정", () => {
    const hand = make_hand([
        0, 1, 2,
        9, 10, 11,
        18, 19, 20,
        27, 27, 27,
        31
    ]);

    const waiting_tiles = get_waiting_tiles(hand);

    assert.equal(is_tenpai(hand), true);
    assert.equal(waiting_tiles.length, 1);
    assert.equal(waiting_tiles[0].type, "white");
});

test("양면 대기 판정", () => {
    const hand = make_hand([
        1, 2,
        9, 10, 11,
        18, 19, 20,
        27, 27, 27,
        31, 31
    ]);

    const waiting_indices = get_waiting_tiles(hand).map(
        (tile) => get_tile_index(tile)
    );

    assert.deepEqual(waiting_indices, [0, 3]);
});

test("치또이츠 텐파이 판정", () => {
    const hand = make_hand([
        0, 0,
        3, 3,
        9, 9,
        12, 12,
        18, 18,
        27, 27,
        31
    ]);

    const waiting_indices = get_waiting_tiles(hand).map(
        (tile) => get_tile_index(tile)
    );

    assert.deepEqual(waiting_indices, [31]);
});

test("국사무쌍 13면 대기 판정", () => {
    const hand = make_hand([
        0, 8,
        9, 17,
        18, 26,
        27, 28, 29, 30,
        31, 32, 33
    ]);

    assert.equal(
        get_waiting_tiles(hand).length,
        13
    );
});

test("노텐 판정", () => {
    const hand = make_hand([
        0, 3, 6,
        9, 12, 15,
        18, 21, 24,
        27, 28, 29, 30
    ]);

    assert.equal(is_tenpai(hand), false);
});

test("동일한 마작패 5개 이상 거부", () => {
    const hand = make_hand([
        0, 0, 0, 0, 0,
        9, 10, 11,
        18, 19, 20,
        27, 27, 27
    ]);

    assert.equal(is_agari(hand), false);
});

test("적도라와 일반패 동일 종류 처리", () => {
    const tile = {
        type: "man",
        number: 5,
        is_red: true
    };

    assert.equal(get_tile_index(tile), 4);
});

test("퐁 이후 일반형 화료 판정", () => {
    const hand = make_hand([
        0, 1, 2,
        9, 10, 11,
        18, 19, 20,
        31, 31
    ]);

    const melds = [
        {
            type: "pon",
            tiles: make_hand([27, 27, 27])
        }
    ];

    assert.equal(is_agari(hand, melds), true);
});

test("깡 이후 일반형 화료 판정", () => {
    const hand = make_hand([
        0, 1, 2,
        9, 10, 11,
        18, 19, 20,
        31, 31
    ]);

    const melds = [
        {
            type: "kan",
            tiles: make_hand([27, 27, 27, 27])
        }
    ];

    assert.equal(is_agari(hand, melds), true);
});

test("이미 4개 보유한 패를 대기패에서 제외", () => {
    const hand = make_hand([
        0, 1, 2,
        9, 10, 11,
        27
    ]);

    const melds = [
        {
            type: "pon",
            tiles: make_hand([27, 27, 27])
        },
        {
            type: "pon",
            tiles: make_hand([31, 31, 31])
        }
    ];

    assert.equal(is_tenpai(hand, melds), false);
});