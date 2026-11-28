const test = require("node:test");
const assert = require("node:assert/strict");

const {
    create_game
} = require("../src/engine/game");

const {
    get_total_points
} = require("../src/engine/settlement");

const {
    initialize_match,
    get_rankings,
    get_round_progression,
    advance_round
} = require("../src/engine/round");

function create_test_game(
    game_mode = "hanchan",
    options = {}
) {
    const game = create_game(
        Array.from(
            { length: 4 },
            (_, index) => ({
                id: `player_${index}`,
                nickname: `플레이어 ${index}`
            })
        ),
        {
            game_mode: game_mode
        }
    );

    initialize_match(
        game,
        options
    );

    return game;
}

function get_player(game, offset) {
    return game.players[
        (game.dealer_index + offset) % 4
    ];
}

function set_win_result(game, winner_offset = 0) {
    const winner = get_player(
        game,
        winner_offset
    );

    game.status = "round_end";

    game.turn_phase = "finished";

    game.is_settled = true;

    game.round_result = {
        type: "ron",
        winners: [
            {
                player_id: winner.id
            }
        ]
    };

    return winner;
}

function set_draw_result(
    game,
    dealer_continues = true
) {
    game.status = "round_end";

    game.turn_phase = "finished";

    game.is_settled = true;

    game.round_result = {
        type: "exhaustive_draw",
        dealer_continues: dealer_continues
    };
}

function set_leader_score(
    game,
    offset,
    score
) {
    const leader = get_player(
        game,
        offset
    );

    const other = get_player(
        game,
        (offset + 1) % 4
    );

    const difference =
        score - leader.score;

    leader.score += difference;

    other.score -= difference;
}

test("대국 초기화 및 기본 규칙 설정", () => {
    const game = create_test_game();

    assert.equal(game.match_initialized, true);
    assert.equal(game.match_options.target_score, 30000);
    assert.equal(game.round_history.length, 0);
    assert.equal(game.match_result, null);
});

test("중복 대국 초기화 거부", () => {
    const game = create_test_game();

    assert.throws(() => {
        initialize_match(game);
    });
});

test("친 화료 시 동일 국 연장", () => {
    const game = create_test_game();

    const dealer_index = game.dealer_index;

    set_win_result(game, 0);

    advance_round(game);

    assert.equal(game.round_number, 1);
    assert.equal(game.dealer_index, dealer_index);
    assert.equal(game.honba, 1);
});

test("자 화료 시 다음 국 진행", () => {
    const game = create_test_game();

    const dealer_index = game.dealer_index;

    game.honba = 3;

    set_win_result(game, 1);

    advance_round(game);

    assert.equal(game.round_number, 2);
    assert.equal(
        game.dealer_index,
        (dealer_index + 1) % 4
    );
    assert.equal(game.honba, 0);
});

test("친 텐파이 유국 연장", () => {
    const game = create_test_game();

    const dealer_index = game.dealer_index;

    set_draw_result(game, true);

    advance_round(game);

    assert.equal(game.dealer_index, dealer_index);
    assert.equal(game.round_number, 1);
    assert.equal(game.honba, 1);
});

test("친 노텐 유국 교대 및 본장 증가", () => {
    const game = create_test_game();

    const dealer_index = game.dealer_index;

    game.honba = 2;

    set_draw_result(game, false);

    advance_round(game);

    assert.equal(
        game.dealer_index,
        (dealer_index + 1) % 4
    );
    assert.equal(game.round_number, 2);
    assert.equal(game.honba, 3);
});

test("반장전 동4국 이후 남1국 진행", () => {
    const game = create_test_game();

    game.round_number = 4;

    set_win_result(game, 1);

    advance_round(game);

    assert.equal(game.round_wind, "south");
    assert.equal(game.round_number, 1);
});

test("동풍전 동4국 정상 종료", () => {
    const game = create_test_game("tonpuu");

    game.round_number = 4;

    set_leader_score(game, 1, 33000);

    set_win_result(game, 1);

    const result = advance_round(game);

    assert.equal(game.status, "match_end");
    assert.equal(result.reason, "scheduled_finish");
});

test("반장전 남4국 정상 종료", () => {
    const game = create_test_game();

    game.round_wind = "south";

    game.round_number = 4;

    set_leader_score(game, 1, 33000);

    set_win_result(game, 1);

    const result = advance_round(game);

    assert.equal(game.status, "match_end");
    assert.equal(result.reason, "scheduled_finish");
});

test("동풍전 종료 기준 미달 시 남입", () => {
    const game = create_test_game("tonpuu");

    game.round_number = 4;

    set_win_result(game, 1);

    advance_round(game);

    assert.equal(game.status, "playing");
    assert.equal(game.round_wind, "south");
    assert.equal(game.round_number, 1);
});

test("반장전 종료 기준 미달 시 서입", () => {
    const game = create_test_game();

    game.round_wind = "south";

    game.round_number = 4;

    set_win_result(game, 1);

    advance_round(game);

    assert.equal(game.status, "playing");
    assert.equal(game.round_wind, "west");
    assert.equal(game.round_number, 1);
});

test("연장전 목표 점수 도달 시 종료", () => {
    const game = create_test_game();

    game.round_wind = "west";

    set_leader_score(game, 1, 32000);

    set_win_result(game, 1);

    const result = advance_round(game);

    assert.equal(game.status, "match_end");
    assert.equal(
        result.reason,
        "extension_target_reached"
    );
});

test("연장전 마지막 국 친 교대 시 종료", () => {
    const game = create_test_game();

    game.round_wind = "west";

    game.round_number = 4;

    set_win_result(game, 1);

    const result = advance_round(game);

    assert.equal(game.status, "match_end");
    assert.equal(result.reason, "extension_limit");
});

test("오라스 친 1위 화료 종료", () => {
    const game = create_test_game();

    game.round_wind = "south";

    game.round_number = 4;

    set_leader_score(game, 0, 35000);

    set_win_result(game, 0);

    const result = advance_round(game);

    assert.equal(game.status, "match_end");
    assert.equal(result.reason, "dealer_top_finish");
});

test("오라스 친 1위 텐파이 종료", () => {
    const game = create_test_game();

    game.round_wind = "south";

    game.round_number = 4;

    set_leader_score(game, 0, 35000);

    set_draw_result(game, true);

    const result = advance_round(game);

    assert.equal(game.status, "match_end");
    assert.equal(result.reason, "dealer_top_finish");
});

test("오라스 친 1위 미달 시 연장", () => {
    const game = create_test_game();

    game.round_wind = "south";

    game.round_number = 4;

    set_leader_score(game, 1, 35000);

    set_win_result(game, 0);

    advance_round(game);

    assert.equal(game.status, "playing");
    assert.equal(game.round_number, 4);
    assert.equal(game.honba, 1);
});

test("친 화료 종료 옵션 비활성화", () => {
    const game = create_test_game(
        "hanchan",
        {
            agari_yame: false
        }
    );

    game.round_wind = "south";

    game.round_number = 4;

    set_leader_score(game, 0, 35000);

    set_win_result(game, 0);

    advance_round(game);

    assert.equal(game.status, "playing");
    assert.equal(game.honba, 1);
});

test("0점 미만 토비 종료", () => {
    const game = create_test_game();

    set_leader_score(game, 0, 51000);

    set_win_result(game, 0);

    const result = advance_round(game);

    assert.equal(game.status, "match_end");
    assert.equal(result.reason, "bankruptcy");
});

test("0점은 토비 종료 대상 제외", () => {
    const game = create_test_game();

    set_leader_score(game, 0, 50000);

    set_win_result(game, 0);

    advance_round(game);

    assert.equal(game.status, "playing");
});

test("동점 시 최초 자리 순서 우선", () => {
    const game = create_test_game();

    const initial_dealer =
        game.players[game.initial_dealer_index];

    const rankings = get_rankings(game);

    assert.equal(
        rankings[0].player_id,
        initial_dealer.id
    );

    assert.equal(rankings[0].rank, 1);
    assert.equal(rankings[3].rank, 4);
});

test("다음 국 플레이어 점수 유지", () => {
    const game = create_test_game();

    set_leader_score(game, 1, 33000);

    const previous_scores = game.players.map(
        (player) => player.score
    );

    set_win_result(game, 1);

    advance_round(game);

    assert.deepEqual(
        game.players.map(
            (player) => player.score
        ),
        previous_scores
    );
});

test("다음 국 리치 공탁금 이월", () => {
    const game = create_test_game();

    get_player(game, 0).score -= 1000;

    game.riichi_sticks = 1;

    set_draw_result(game, true);

    advance_round(game);

    assert.equal(game.riichi_sticks, 1);
    assert.equal(get_total_points(game), 100000);
});

test("대국 종료 잔여 공탁금 1위 지급", () => {
    const game = create_test_game();

    game.round_wind = "south";

    game.round_number = 4;

    set_leader_score(game, 1, 33000);

    get_player(game, 2).score -= 2000;

    game.riichi_sticks = 2;

    set_draw_result(game, false);

    const result = advance_round(game);

    assert.equal(result.rankings[0].score, 35000);
    assert.equal(result.remaining_riichi_bonus, 2000);
    assert.equal(game.riichi_sticks, 0);
    assert.equal(get_total_points(game), 100000);
});

test("다음 국 전체 마작패 136개 재배정", () => {
    const game = create_test_game();

    set_win_result(game, 1);

    advance_round(game);

    const tiles = [
        ...game.live_wall,
        ...game.dead_wall
    ];

    for (const player of game.players) {
        tiles.push(...player.hand);

        if (player.drawn_tile) {
            tiles.push(player.drawn_tile);
        }
    }

    assert.equal(tiles.length, 136);

    assert.equal(
        new Set(
            tiles.map((tile) => tile.id)
        ).size,
        136
    );

    assert.equal(game.live_wall.length, 69);
    assert.equal(game.dead_wall.length, 14);
});

test("다음 국 플레이어 상태 초기화", () => {
    const game = create_test_game();

    const player = get_player(game, 0);

    player.is_riichi = true;

    player.is_ippatsu = true;

    player.is_temporary_furiten = true;

    player.is_riichi_furiten = true;

    set_win_result(game, 1);

    advance_round(game);

    for (const current of game.players) {
        assert.equal(current.is_riichi, false);
        assert.equal(current.is_ippatsu, false);
        assert.notEqual(current.is_temporary_furiten, true);
        assert.notEqual(current.is_riichi_furiten, true);
        assert.equal(current.discards.length, 0);
        assert.equal(current.melds.length, 0);
    }

    assert.equal(game.kan_count, 0);
    assert.equal(game.is_settled, false);
    assert.equal(game.last_discard, null);
});

test("친 교대 이후 자리 및 턴 재배정", () => {
    const game = create_test_game();

    set_win_result(game, 1);

    advance_round(game);

    const dealer = game.players[game.dealer_index];

    assert.equal(dealer.seat_wind, "east");

    assert.equal(
        game.current_player_index,
        game.dealer_index
    );

    assert.equal(game.turn_phase, "discard");

    assert.notEqual(dealer.drawn_tile, null);

    assert.equal(
        new Set(
            game.players.map(
                (player) => player.seat_wind
            )
        ).size,
        4
    );
});

test("종료된 국 진행 이력 저장", () => {
    const game = create_test_game();

    set_win_result(game, 1);

    advance_round(game);

    assert.equal(game.round_history.length, 1);
    assert.equal(game.round_history[0].round_wind, "east");
    assert.equal(game.round_history[0].round_number, 1);
    assert.equal(game.round_history[0].result.type, "ron");
});

test("정산되지 않은 국 전환 거부", () => {
    const game = create_test_game();

    set_win_result(game, 1);

    game.is_settled = false;

    assert.throws(() => {
        advance_round(game);
    });
});

test("진행 중인 국 전환 거부", () => {
    const game = create_test_game();

    assert.throws(() => {
        advance_round(game);
    });
});

test("복수 론 중 친 화료 포함 시 연장", () => {
    const game = create_test_game();

    set_win_result(game, 0);

    game.round_result.winners.push({
        player_id: get_player(game, 1).id
    });

    const progression = get_round_progression(game);

    assert.equal(progression.dealer_continues, true);
    assert.equal(progression.round_number, 1);
    assert.equal(progression.honba, 1);
});