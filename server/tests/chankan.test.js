const test = require("node:test");
const assert = require("node:assert/strict");
const { create_game } = require("../src/engine/game");
const { create_tiles } = require("../src/engine/tiles");
const { apply_action } = require("../src/socket/game_actions");

function fixture() {
    const players = ["a", "b", "c", "d"].map((id) => ({ id, nickname: id, is_ai: false }));
    const game = create_game(players);
    const pool = create_tiles();
    function take(type, number) {
        return pool.splice(pool.findIndex((tile) => tile.type === type && tile.number === number), 1)[0];
    }
    const source = game.players[0];
    const winner = game.players[1];
    game.current_player_index = 0;
    source.melds = [{ type: "pon", tiles: [take("man", 3), take("man", 3), take("man", 3)], is_open: true }];
    source.drawn_tile = take("man", 3);
    winner.hand = [take("man", 1), take("man", 2), ...[1, 2, 3, 4, 5, 6].map((n) => take("pin", n)), ...[7, 8, 9].map((n) => take("sou", n)), take("north", null), take("north", null)];
    source.hand = pool.splice(0, 10);
    game.players[2].hand = pool.splice(0, 13);
    game.players[3].hand = pool.splice(0, 13);
    for (const player of game.players.slice(1)) {
        player.drawn_tile = null;
    }
    game.dead_wall = pool.splice(0, 14);
    game.live_wall = pool;
    game.dora_indicators = [game.dead_wall[4]];
    game.ura_dora_indicators = [game.dead_wall[5]];
    return { game, players, host_id: "a", begun: true };
}

for (const action of ["ron", "pass"]) {
    test(`가깡 선언 후 ${action}`, () => {
        const room = fixture();
        const id = room.game.players[0].drawn_tile.id;
        apply_action(room, "a", { type: "kakan", tile_ids: [id] });
        assert.equal(room.game.kan_count, 0);
        assert.equal(room.game.turn_phase, "reaction");
        assert.equal(room.game.players[0].melds[0].type, "pon");
        assert.ok(room.game.reaction_window.participants.some((item) => item.player_id === "b" && item.options.ron.length));
        assert.throws(() => apply_action(room, "b", { type: "pon", tile_ids: [] }));
        apply_action(room, "b", { type: action });
        if (action === "ron") {
            assert.equal(room.game.status, "round_end");
            assert.equal(room.game.is_settled, true);
            assert.equal(room.game.kan_count, 0);
            assert.equal(room.game.players[0].melds[0].type, "pon");
            assert.ok(room.game.players[1].score > 25000);
        } else {
            assert.equal(room.game.kan_count, 1);
            assert.equal(room.game.players[0].melds[0].type, "kakan");
            assert.equal(room.game.players[1].is_temporary_furiten, true);
        }
        assert.equal(room.game.players.reduce((sum, player) => sum + player.score, 0), 100000);
    });
}

for (const action of ["ron", "pass"]) {
    test(`국사무쌍 안깡 창깡 ${action}`, () => {
        const players = ["a", "b", "c", "d"].map((id) => ({ id, nickname: id, is_ai: false }));
        const game = create_game(players);
        const pool = create_tiles();
        function take(type, number) {
            return pool.splice(pool.findIndex((tile) => tile.type === type && tile.number === number), 1)[0];
        }
        game.current_player_index = 0;
        const source = game.players[0];
        const winner = game.players[1];
        const kan = Array.from({ length: 4 }, () => take("man", 1));
        winner.hand = [take("man", 9), take("pin", 1), take("pin", 9), take("sou", 1), take("sou", 9), ...["east", "south", "west", "north", "white", "green", "red"].map((type) => take(type, null)), take("north", null)];
        source.hand = [...kan.slice(0, 3), ...pool.splice(0, 10)];
        source.drawn_tile = kan[3];
        for (const player of game.players.slice(1)) {
            player.drawn_tile = null;
        }
        game.players[2].hand = pool.splice(0, 13);
        game.players[3].hand = pool.splice(0, 13);
        game.dead_wall = pool.splice(0, 14);
        game.live_wall = pool;
        game.dora_indicators = [game.dead_wall[4]];
        game.ura_dora_indicators = [game.dead_wall[5]];
        const room = { game, players, host_id: "a", begun: true };
        apply_action(room, "a", { type: "ankan", tile_ids: kan.map((tile) => tile.id) });
        assert.equal(room.game.kan_count, 0);
        assert.equal(room.game.turn_phase, "reaction");
        assert.equal(room.game.reaction_window.participants.length, 1);
        assert.equal(room.game.reaction_window.participants[0].player_id, "b");
        apply_action(room, "b", { type: action });
        assert.equal(room.game.kan_count, action === "ron" ? 0 : 1);
        assert.equal(room.game.status, action === "ron" ? "round_end" : "playing");
        assert.equal(room.game.players.reduce((sum, player) => sum + player.score, 0), 100000);
    });
}
