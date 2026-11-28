const test = require("node:test");
const assert = require("node:assert/strict");
const { create_match_writer } = require("../src/services/matches");

test("대국 생성 이탈 종료 순서 및 중복 방지", async function() {
    const calls = [];
    const writer = create_match_writer(async function(name, args) {
        calls.push({ name, args });
        return { error: null };
    });
    const players = Array.from({ length: 4 }, function(_, seat) {
        return { id: String(seat), nickname: String(seat), is_ai: seat > 1 };
    });
    const room = { code: "TEST01", game_mode: "tonpuu", players };
    writer.start(room);
    writer.start(room);
    writer.abandon(room, players[1]);
    room.game = { status: "match_end", players, match_result: { rankings: players.map(function(player, seat) {
        return { player_id: player.id, rank: seat + 1, score: 25000 };
    }) } };
    writer.finish(room);
    writer.finish(room);
    writer.cancel(room);
    await room.match_queue;
    assert.deepEqual(calls.map(function(call) { return call.name; }), ["create_match", "abandon_match", "complete_match"]);
    assert.equal(calls[0].args.p_players[2].player_id, null);
    assert.equal(calls[2].args.p_results[3].seat, 3);
});

test("대국 취소 중복 방지", async function() {
    const calls = [];
    const writer = create_match_writer(async function(name) {
        calls.push(name);
        return { error: null };
    });
    const room = { code: "TEST02", game_mode: "tonpuu", players: [] };
    writer.start(room);
    writer.cancel(room);
    writer.cancel(room);
    await room.match_queue;
    assert.deepEqual(calls, ["create_match", "cancel_match"]);
});
