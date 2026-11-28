const test = require("node:test");
const assert = require("node:assert/strict");

const {
    create_game
} = require("../src/engine/game");

const {
    create_tile_from_index
} = require("../src/rules/hand");

const {
    declare_kyuushu_kyuuhai,
    resolve_abortive_draw
} = require("../src/engine/abortive_draw");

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

    game.pending_riichi = null;
    game.reaction_window = null;

    return game;
}

function get_player(game, offset = 0) {
    return game.players[
        (game.dealer_index + offset) % 4
    ];
}

function get_total_score(game) {
    return game.players.reduce((total, player) => {
        return total + player.score;
    }, 0) + game.riichi_sticks * 1000;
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

function set_reaction(game, responses = []) {
    const source_player = get_player(game, 3);

    const tile = make_tile(27);

    const discard = {
        tile: tile,
        is_called: false,
        is_tsumogiri: false,
        is_riichi_declaration: false
    };

    source_player.discards = [discard];

    game.turn_phase = "reaction";

    game.last_discard = {
        ...discard,
        player_id: source_player.id,
        player_index: (game.dealer_index + 3) % 4,
        discard_index: 0
    };

    game.reaction_window = {
        source_player_index: game.last_discard.player_index,
        source_tile_id: tile.id,
        participants: responses.map((type, index) => ({
            player_id: get_player(game, index).id,
            response: type === null ? null : {
                type: type,
                tile_ids: []
            }
        }))
    };
}

function set_suufon_renda(game) {
    set_reaction(game);

    for (let offset = 0; offset < 3; offset++) {
        const player = get_player(game, offset);

        player.discards = [{
            tile: make_tile(27),
            is_called: false
        }];
    }
}

function set_suukaikan(game) {
    set_reaction(game);

    for (let offset = 0; offset < 2; offset++) {
        const player = get_player(game, offset);

        player.melds = Array.from(
            { length: 2 },
            (_, index) => ({
                type: "ankan",
                tiles: Array.from(
                    { length: 4 },
                    () => make_tile(offset * 9 + index)
                ),
                is_open: false
            })
        );
    }

    game.kan_count = 4;
}

function set_pending_riichi(game) {
    const player = get_player(game, 3);

    game.pending_riichi = {
        player_id: player.id,
        tile_id: game.last_discard.tile.id,
        waiting_tiles: [
            make_tile(31)
        ]
    };

    return player;
}

test("구종구패 실행 및 국 종료", () => {
    const game = create_test_game();

    const player = set_kyuushu_hand(game);

    const result = declare_kyuushu_kyuuhai(
        game,
        player.id
    );

    assert.equal(result.type, "abortive_draw");
    assert.equal(result.reason, "kyuushu_kyuuhai");
    assert.equal(game.status, "round_end");
    assert.equal(game.turn_phase, "finished");
});

test("잘못된 구종구패 선언 거부", () => {
    const game = create_test_game();

    const player = set_kyuushu_hand(game);

    player.drawn_tile = make_tile(6);

    assert.throws(() => {
        declare_kyuushu_kyuuhai(game, player.id);
    });

    assert.equal(game.status, "playing");
});

test("도중유국 친 유지", () => {
    const game = create_test_game();

    const player = set_kyuushu_hand(game);

    const dealer_index = game.dealer_index;

    const result = declare_kyuushu_kyuuhai(
        game,
        player.id
    );

    assert.equal(result.dealer_continues, true);
    assert.equal(game.dealer_index, dealer_index);
});

test("도중유국 다음 국 본장 증가 정보", () => {
    const game = create_test_game();

    const player = set_kyuushu_hand(game);

    game.honba = 2;

    const result = declare_kyuushu_kyuuhai(
        game,
        player.id
    );

    assert.equal(result.next_honba, 3);
    assert.equal(game.honba, 2);
});

test("도중유국 노텐 벌부 미적용", () => {
    const game = create_test_game();

    const player = set_kyuushu_hand(game);

    const result = declare_kyuushu_kyuuhai(
        game,
        player.id
    );

    for (const item of result.score_changes) {
        assert.equal(item.delta, 0);
        assert.equal(item.before, item.after);
    }

    for (const item of game.players) {
        assert.equal(item.score, 25000);
    }
});

test("도중유국 리치 공탁금 이월", () => {
    const game = create_test_game();

    const player = set_kyuushu_hand(game);

    get_player(game, 1).score -= 1000;

    game.riichi_sticks = 1;

    const result = declare_kyuushu_kyuuhai(
        game,
        player.id
    );

    assert.equal(result.riichi_sticks, 1);
    assert.equal(game.riichi_sticks, 1);
    assert.equal(get_total_score(game), 100000);
});

test("사풍연타 도중유국 실행", () => {
    const game = create_test_game();

    set_suufon_renda(game);

    const result = resolve_abortive_draw(game);

    assert.equal(result.reason, "suufon_renda");
    assert.equal(game.status, "round_end");
});

test("사가리치 도중유국 실행", () => {
    const game = create_test_game();

    set_reaction(game);

    for (let offset = 0; offset < 3; offset++) {
        const player = get_player(game, offset);

        player.is_riichi = true;
        player.score -= 1000;
    }

    game.riichi_sticks = 3;

    const last_player = set_pending_riichi(game);

    const result = resolve_abortive_draw(game);

    assert.equal(result.reason, "suucha_riichi");
    assert.equal(last_player.is_riichi, true);
    assert.equal(last_player.score, 24000);
    assert.equal(game.riichi_sticks, 4);
    assert.equal(get_total_score(game), 100000);
});

test("사깡산료 도중유국 실행", () => {
    const game = create_test_game();

    set_suukaikan(game);

    const result = resolve_abortive_draw(game);

    assert.equal(result.reason, "suukaikan");
    assert.equal(game.status, "round_end");
});

test("사풍연타보다 론 우선 처리", () => {
    const game = create_test_game();

    set_suufon_renda(game);

    game.reaction_window.participants = [{
        player_id: get_player(game).id,
        response: {
            type: "ron",
            tile_ids: []
        }
    }];

    const result = resolve_abortive_draw(game);

    assert.equal(result, null);
    assert.equal(game.status, "playing");
});

test("사깡산료보다 론 우선 처리", () => {
    const game = create_test_game();

    set_suukaikan(game);

    game.reaction_window.participants = [{
        player_id: get_player(game).id,
        response: {
            type: "ron",
            tile_ids: []
        }
    }];

    const result = resolve_abortive_draw(game);

    assert.equal(result, null);
    assert.equal(game.status, "playing");
});

test("론 발생 시 리치 공탁금 미차감", () => {
    const game = create_test_game();

    set_reaction(game, ["ron"]);

    const player = set_pending_riichi(game);

    const result = resolve_abortive_draw(game);

    assert.equal(result, null);
    assert.equal(player.score, 25000);
    assert.equal(player.is_riichi, false);
    assert.equal(game.riichi_sticks, 0);
});

test("삼가화 활성화 시 도중유국 실행", () => {
    const game = create_test_game();

    set_reaction(game, [
        "ron",
        "ron",
        "ron"
    ]);

    game.match_options = {
        triple_ron_abortive_draw: true
    };

    const result = resolve_abortive_draw(game);

    assert.equal(result.reason, "sancha_hou");
    assert.equal(game.status, "round_end");
    assert.equal(get_total_score(game), 100000);
});

test("삼가화 비활성화 시 복수 론 유지", () => {
    const game = create_test_game();

    set_reaction(game, [
        "ron",
        "ron",
        "ron"
    ]);

    game.match_options = {
        triple_ron_abortive_draw: false
    };

    const result = resolve_abortive_draw(game);

    assert.equal(result, null);
    assert.equal(game.status, "playing");
});

test("행동 선택 미완료 도중유국 확정 거부", () => {
    const game = create_test_game();

    set_reaction(game, [null]);

    assert.throws(() => {
        resolve_abortive_draw(game);
    });

    assert.equal(game.status, "playing");
});

test("일반 타패 도중유국 미발생", () => {
    const game = create_test_game();

    set_reaction(game);

    const result = resolve_abortive_draw(game);

    assert.equal(result, null);
    assert.equal(game.status, "playing");
});

test("도중유국 중복 실행 거부", () => {
    const game = create_test_game();

    set_suufon_renda(game);

    resolve_abortive_draw(game);

    assert.throws(() => {
        resolve_abortive_draw(game);
    });
});

test("도중유국 이후 행동 선택 정보 초기화", () => {
    const game = create_test_game();

    set_suufon_renda(game);

    resolve_abortive_draw(game);

    assert.equal(game.reaction_window, null);
    assert.equal(game.pending_riichi, null);
});

test("도중유국 정산 결과 기록", () => {
    const game = create_test_game();

    set_suufon_renda(game);

    const result = resolve_abortive_draw(game);

    assert.deepEqual(game.round_result, result);
    assert.equal(result.score_changes.length, 4);
    assert.equal(get_total_score(game), 100000);
});

test("행동 선택 정보 없는 도중유국 확정 거부", () => {
    const game = create_test_game();

    game.turn_phase = "reaction";

    assert.throws(() => {
        resolve_abortive_draw(game);
    });
});