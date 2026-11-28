const test = require("node:test");
const assert = require("node:assert/strict");

const {
    create_game
} = require("../src/engine/game");

const {
    create_tile_from_index
} = require("../src/rules/hand");

const {
    can_kyuushu_kyuuhai,
    is_suufon_renda,
    is_suucha_riichi,
    get_player_kan_count,
    is_suukaikan,
    is_sancha_hou,
    get_abortive_draw_reason
} = require("../src/rules/abortive_draw");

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

    return game;
}

function get_player(game, offset = 0) {
    return game.players[
        (game.dealer_index + offset) % 4
    ];
}

function make_discard(index) {
    return {
        tile: make_tile(index),
        is_called: false,
        is_tsumogiri: false,
        is_riichi_declaration: false
    };
}

function make_kan(index, type = "ankan") {
    return {
        type: type,
        tiles: [
            make_tile(index),
            make_tile(index),
            make_tile(index),
            make_tile(index)
        ],
        is_open: type !== "ankan"
    };
}

function set_kyuushu_hand(game) {
    const player = get_player(game);

    player.hand = [
        0, 8,
        9, 17,
        18, 26,
        27, 28,
        1, 2, 3, 4, 5
    ].map(make_tile);

    player.drawn_tile = make_tile(29);

    return player;
}

function set_first_discards(game, index = 27) {
    for (const player of game.players) {
        player.discards = [
            make_discard(index)
        ];
    }

    game.turn_phase = "reaction";

    const player = get_player(game, 3);

    game.last_discard = {
        ...player.discards[0],
        player_id: player.id,
        player_index: (
            game.dealer_index + 3
        ) % 4,
        discard_index: 0
    };
}

function set_triple_ron(game) {
    set_first_discards(game);

    game.match_options = {
        triple_ron_abortive_draw: true
    };

    return [
        get_player(game, 0).id,
        get_player(game, 1).id,
        get_player(game, 2).id
    ];
}

test("요구패 9종 구종구패 가능", () => {
    const game = create_test_game();

    const player = set_kyuushu_hand(game);

    assert.equal(
        can_kyuushu_kyuuhai(game, player.id),
        true
    );
});

test("요구패 8종 구종구패 거부", () => {
    const game = create_test_game();

    const player = set_kyuushu_hand(game);

    player.drawn_tile = make_tile(6);

    assert.equal(
        can_kyuushu_kyuuhai(game, player.id),
        false
    );
});

test("동일 요구패 중복 종류 계산 방지", () => {
    const game = create_test_game();

    const player = set_kyuushu_hand(game);

    player.drawn_tile = make_tile(27);

    assert.equal(
        can_kyuushu_kyuuhai(game, player.id),
        false
    );
});

test("첫 타패 이후 구종구패 거부", () => {
    const game = create_test_game();

    const player = set_kyuushu_hand(game);

    player.discards.push(
        make_discard(1)
    );

    assert.equal(
        can_kyuushu_kyuuhai(game, player.id),
        false
    );
});

test("다른 플레이어 울기 이후 구종구패 거부", () => {
    const game = create_test_game();

    const player = set_kyuushu_hand(game);

    get_player(game, 1).melds.push({
        type: "pon",
        tiles: [
            make_tile(31),
            make_tile(31),
            make_tile(31)
        ],
        is_open: true
    });

    assert.equal(
        can_kyuushu_kyuuhai(game, player.id),
        false
    );
});

test("다른 플레이어 차례 구종구패 거부", () => {
    const game = create_test_game();

    set_kyuushu_hand(game);

    assert.equal(
        can_kyuushu_kyuuhai(
            game,
            get_player(game, 1).id
        ),
        false
    );
});

test("쯔모하지 않은 상태 구종구패 거부", () => {
    const game = create_test_game();

    const player = set_kyuushu_hand(game);

    player.drawn_tile = null;

    assert.equal(
        can_kyuushu_kyuuhai(game, player.id),
        false
    );
});

test("동일 풍패 첫 타패 사풍연타 판정", () => {
    const game = create_test_game();

    set_first_discards(game, 27);

    assert.equal(
        is_suufon_renda(game),
        true
    );
});

test("서로 다른 풍패 사풍연타 거부", () => {
    const game = create_test_game();

    set_first_discards(game, 27);

    get_player(game, 2).discards[0] =
        make_discard(28);

    assert.equal(
        is_suufon_renda(game),
        false
    );
});

test("삼원패 사풍연타 거부", () => {
    const game = create_test_game();

    set_first_discards(game, 31);

    assert.equal(
        is_suufon_renda(game),
        false
    );
});

test("수패 사풍연타 거부", () => {
    const game = create_test_game();

    set_first_discards(game, 0);

    assert.equal(
        is_suufon_renda(game),
        false
    );
});

test("첫 타패 미완료 사풍연타 거부", () => {
    const game = create_test_game();

    set_first_discards(game);

    get_player(game, 3).discards = [];

    assert.equal(
        is_suufon_renda(game),
        false
    );
});

test("울기에 사용된 타패 사풍연타 거부", () => {
    const game = create_test_game();

    set_first_discards(game);

    get_player(game).discards[0].is_called = true;

    assert.equal(
        is_suufon_renda(game),
        false
    );
});

test("울기 발생 이후 사풍연타 거부", () => {
    const game = create_test_game();

    set_first_discards(game);

    get_player(game, 1).melds.push(
        make_kan(31)
    );

    assert.equal(
        is_suufon_renda(game),
        false
    );
});

test("4명 리치 확정 사가리치 판정", () => {
    const game = create_test_game();

    for (const player of game.players) {
        player.is_riichi = true;
    }

    assert.equal(
        is_suucha_riichi(game),
        true
    );
});

test("3명 리치 사가리치 거부", () => {
    const game = create_test_game();

    for (let offset = 0; offset < 3; offset++) {
        get_player(game, offset).is_riichi = true;
    }

    assert.equal(
        is_suucha_riichi(game),
        false
    );
});

test("미확정 리치 사가리치 제외", () => {
    const game = create_test_game();

    for (let offset = 0; offset < 3; offset++) {
        get_player(game, offset).is_riichi = true;
    }

    game.pending_riichi = {
        player_id: get_player(game, 3).id
    };

    assert.equal(
        is_suucha_riichi(game),
        false
    );
});

test("안깡 가깡 대명깡 횟수 계산", () => {
    const game = create_test_game();

    const player = get_player(game);

    player.melds = [
        make_kan(0, "ankan"),
        make_kan(9, "kakan"),
        make_kan(18, "daiminkan"),
        {
            type: "pon",
            tiles: [
                make_tile(31),
                make_tile(31),
                make_tile(31)
            ]
        }
    ];

    assert.equal(
        get_player_kan_count(player),
        3
    );
});

test("복수 플레이어 4회 깡 사깡산료 판정", () => {
    const game = create_test_game();

    get_player(game, 0).melds = [
        make_kan(0),
        make_kan(9)
    ];

    get_player(game, 1).melds = [
        make_kan(18),
        make_kan(31)
    ];

    game.kan_count = 4;

    assert.equal(
        is_suukaikan(game),
        true
    );
});

test("한 플레이어 4회 깡 사깡산료 제외", () => {
    const game = create_test_game();

    get_player(game).melds = [
        make_kan(0),
        make_kan(9),
        make_kan(18),
        make_kan(31)
    ];

    game.kan_count = 4;

    assert.equal(
        is_suukaikan(game),
        false
    );
});

test("3회 깡 사깡산료 거부", () => {
    const game = create_test_game();

    get_player(game, 0).melds = [
        make_kan(0),
        make_kan(9)
    ];

    get_player(game, 1).melds = [
        make_kan(18)
    ];

    game.kan_count = 3;

    assert.equal(
        is_suukaikan(game),
        false
    );
});

test("삼가화 옵션 활성화 판정", () => {
    const game = create_test_game();

    const player_ids = set_triple_ron(game);

    assert.equal(
        is_sancha_hou(game, player_ids),
        true
    );
});

test("삼가화 옵션 비활성화", () => {
    const game = create_test_game();

    const player_ids = set_triple_ron(game);

    game.match_options.triple_ron_abortive_draw = false;

    assert.equal(
        is_sancha_hou(game, player_ids),
        false
    );
});

test("2명 론 삼가화 거부", () => {
    const game = create_test_game();

    const player_ids = set_triple_ron(game);

    assert.equal(
        is_sancha_hou(
            game,
            player_ids.slice(0, 2)
        ),
        false
    );
});

test("중복 화료자 삼가화 거부", () => {
    const game = create_test_game();

    const player_ids = set_triple_ron(game);

    assert.equal(
        is_sancha_hou(game, [
            player_ids[0],
            player_ids[0],
            player_ids[1]
        ]),
        false
    );
});

test("방총자 포함 삼가화 거부", () => {
    const game = create_test_game();

    const player_ids = set_triple_ron(game);

    assert.equal(
        is_sancha_hou(game, [
            player_ids[0],
            player_ids[1],
            game.last_discard.player_id
        ]),
        false
    );
});

test("도중유국 사풍연타 사유 반환", () => {
    const game = create_test_game();

    set_first_discards(game);

    assert.equal(
        get_abortive_draw_reason(game),
        "suufon_renda"
    );
});

test("도중유국 사가리치 사유 반환", () => {
    const game = create_test_game();

    game.turn_phase = "reaction";

    for (const player of game.players) {
        player.is_riichi = true;
    }

    assert.equal(
        get_abortive_draw_reason(game),
        "suucha_riichi"
    );
});

test("도중유국 사깡산료 사유 반환", () => {
    const game = create_test_game();

    game.turn_phase = "reaction";

    get_player(game, 0).melds = [
        make_kan(0),
        make_kan(9)
    ];

    get_player(game, 1).melds = [
        make_kan(18),
        make_kan(31)
    ];

    game.kan_count = 4;

    assert.equal(
        get_abortive_draw_reason(game),
        "suukaikan"
    );
});

test("일반 진행 상태 도중유국 미발생", () => {
    const game = create_test_game();

    game.turn_phase = "reaction";

    assert.equal(
        get_abortive_draw_reason(game),
        null
    );
});

test("영상패 쯔모 단계 사깡산료 확정 방지", () => {
    const game = create_test_game();

    get_player(game, 0).melds = [
        make_kan(0),
        make_kan(9)
    ];

    get_player(game, 1).melds = [
        make_kan(18),
        make_kan(31)
    ];

    game.kan_count = 4;

    game.turn_phase = "discard";

    assert.equal(
        get_abortive_draw_reason(game),
        null
    );
});

test("종료된 국 도중유국 중복 판정 방지", () => {
    const game = create_test_game();

    set_first_discards(game);

    game.status = "round_end";

    assert.equal(
        get_abortive_draw_reason(game),
        null
    );
});