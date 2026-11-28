const test = require("node:test");
const assert = require("node:assert/strict");

const {
    create_tiles,
    shuffle_tiles,
    create_wall
} = require("../src/engine/tiles");

test("전체 마작패 136개 생성", () => {
    const tiles = create_tiles();

    assert.equal(tiles.length, 136);
});

test("마작패 고유 ID 검증", () => {
    const tiles = create_tiles();

    const tile_ids = new Set(
        tiles.map((tile) => tile.id)
    );

    assert.equal(tile_ids.size, 136);
});

test("34종의 마작패가 각각 4개씩 존재", () => {
    const tiles = create_tiles();

    const tile_counts = new Map();

    for (const tile of tiles) {
        const key = `${tile.type}_${tile.number}`;

        const count = tile_counts.get(key) || 0;

        tile_counts.set(key, count + 1);
    }

    assert.equal(tile_counts.size, 34);

    for (const count of tile_counts.values()) {
        assert.equal(count, 4);
    }
});

test("적도라 3개 생성", () => {
    const tiles = create_tiles();

    const red_tiles = tiles.filter(
        (tile) => tile.is_red
    );

    assert.equal(red_tiles.length, 3);

    for (const type of ["man", "pin", "sou"]) {
        const matching_tiles = red_tiles.filter(
            (tile) => tile.type === type
        );

        assert.equal(matching_tiles.length, 1);
        assert.equal(matching_tiles[0].number, 5);
    }
});

test("적도라 비활성화", () => {
    const tiles = create_tiles(false);

    const red_tiles = tiles.filter(
        (tile) => tile.is_red
    );

    assert.equal(red_tiles.length, 0);
});

test("셔플 이후 마작패 보존", () => {
    const tiles = create_tiles();

    const shuffled_tiles = shuffle_tiles(tiles);

    assert.equal(shuffled_tiles.length, 136);

    assert.deepEqual(
        shuffled_tiles.map((tile) => tile.id).sort((a, b) => a - b),
        tiles.map((tile) => tile.id)
    );
});

test("일반 패산 및 왕패 분리", () => {
    const wall = create_wall();

    assert.equal(wall.live_wall.length, 122);
    assert.equal(wall.dead_wall.length, 14);

    const tile_ids = new Set(
        [...wall.live_wall, ...wall.dead_wall].map(
            (tile) => tile.id
        )
    );

    assert.equal(tile_ids.size, 136);
});