const test = require("node:test");
const assert = require("node:assert/strict");

const { create_game } = require("../src/engine/game");

const player_infos = [
    {
        id: "player_1",
        nickname: "플레이어 1"
    },
    {
        id: "player_2",
        nickname: "플레이어 2"
    },
    {
        id: "player_3",
        nickname: "플레이어 3"
    },
    {
        id: "player_4",
        nickname: "플레이어 4"
    }
];

test("플레이어 4명 생성", () => {
    const game = create_game(player_infos);

    assert.equal(game.players.length, 4);
});

test("플레이어 초기 점수 25000점", () => {
    const game = create_game(player_infos);

    for (const player of game.players) {
        assert.equal(player.score, 25000);
    }
});

test("동남서북 자리 배정", () => {
    const game = create_game(player_infos);

    const seat_winds = new Set(
        game.players.map((player) => player.seat_wind)
    );

    assert.deepEqual(
        seat_winds,
        new Set(["east", "south", "west", "north"])
    );
});

test("친은 동가로 배정", () => {
    const game = create_game(player_infos);

    const dealer = game.players[game.dealer_index];

    assert.equal(dealer.seat_wind, "east");
});

test("친부터 게임 시작", () => {
    const game = create_game(player_infos);

    assert.equal(
        game.current_player_index,
        game.dealer_index
    );

    assert.equal(game.turn_phase, "discard");
});

test("친 14패, 자 13패 배정", () => {
    const game = create_game(player_infos);

    game.players.forEach((player, index) => {
        assert.equal(player.hand.length, 13);

        if (index === game.dealer_index) {
            assert.notEqual(player.drawn_tile, null);
        } else {
            assert.equal(player.drawn_tile, null);
        }
    });
});

test("배패 이후 일반 패산 69개", () => {
    const game = create_game(player_infos);

    assert.equal(game.live_wall.length, 69);
});

test("왕패 14개 유지", () => {
    const game = create_game(player_infos);

    assert.equal(game.dead_wall.length, 14);
});

test("초기 도라 및 우라도라 표시패 설정", () => {
    const game = create_game(player_infos);

    assert.equal(game.dora_indicators.length, 1);
    assert.equal(game.ura_dora_indicators.length, 1);

    assert.equal(
        game.dora_indicators[0],
        game.dead_wall[4]
    );

    assert.equal(
        game.ura_dora_indicators[0],
        game.dead_wall[5]
    );
});

test("전체 마작패 136개 보존 및 중복 방지", () => {
    const game = create_game(player_infos);

    const all_tiles = [
        ...game.live_wall,
        ...game.dead_wall
    ];

    for (const player of game.players) {
        all_tiles.push(...player.hand);

        if (player.drawn_tile !== null) {
            all_tiles.push(player.drawn_tile);
        }
    }

    const tile_ids = new Set(
        all_tiles.map((tile) => tile.id)
    );

    assert.equal(all_tiles.length, 136);
    assert.equal(tile_ids.size, 136);
});

test("4명이 아닌 경우 게임 생성 거부", () => {
    assert.throws(() => {
        create_game(player_infos.slice(0, 3));
    });
});

test("중복 플레이어 ID 거부", () => {
    assert.throws(() => {
        create_game([
            player_infos[0],
            player_infos[0],
            player_infos[2],
            player_infos[3]
        ]);
    });
});