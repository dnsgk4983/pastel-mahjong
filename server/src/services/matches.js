const { randomUUID } = require("node:crypto");

function create_match_writer(rpc, on_error = console.error) {
    function enqueue(room, name, args) {
        room.match_queue = (room.match_queue ?? Promise.resolve()).then(async function() {
            for (let attempt = 0; ; attempt++) {
                try {
                    const { error, data } = await rpc(name, args);
                    if (!error) {
                        return data;
                    }
                    if (name === "create_match" && error.code === "23505") {
                        return;
                    }
                    throw error;
                } catch (error) {
                    on_error("MATCH_WRITE_ERROR", name, error);
                    await new Promise(function(resolve) {
                        setTimeout(resolve, Math.min(30000, 1000 * 2 ** Math.min(attempt, 5)));
                    });
                }
            }
        });
        return room.match_queue;
    }

    function start(room) {
        if (room.match_id) {
            return;
        }
        room.match_id = randomUUID();
        enqueue(room, "create_match", {
            p_match_id: room.match_id,
            p_room_code: room.code,
            p_game_mode: room.game_mode,
            p_match_type: room.match_type === "practice" ? "practice" : "friend",
            p_players: room.players.map(function(player, seat) {
                return {
                    seat,
                    player_id: player.is_ai ? null : player.id,
                    nickname: player.nickname,
                    is_ai: player.is_ai
                };
            })
        });
    }

    function finish(room) {
        if (!room.match_id || room.match_terminal || room.game?.status !== "match_end") {
            return;
        }
        room.match_terminal = true;
        return enqueue(room, "complete_match", {
            p_match_id: room.match_id,
            p_results: room.game.match_result.rankings.map(function(item) {
                return {
                    seat: room.players.findIndex(function(player) {
                        return player.id === item.player_id;
                    }),
                    rank: item.rank,
                    score: item.score
                };
            })
        }).then(function(result) {
            room.reward_confirmed = true;
            room.reward_total = result?.total_reward ?? null;
            for (const player of room.players) {
                player.socket?.emit("match_saved", { room_id: room.room_id });
            }
        });
    }

    function abandon(room, player) {
        if (!room.match_id || room.match_terminal || player.is_ai) {
            return;
        }
        enqueue(room, "abandon_match", {
            p_match_id: room.match_id,
            p_player_id: player.id
        });
    }

    function cancel(room) {
        finish(room);
        if (!room.match_id || room.match_terminal) {
            return;
        }
        room.match_terminal = true;
        enqueue(room, "cancel_match", { p_match_id: room.match_id });
    }

    return { start, finish, abandon, cancel };
}

module.exports = { create_match_writer };
