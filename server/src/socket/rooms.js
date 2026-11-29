const { randomInt, randomUUID } = require("node:crypto");

const { create_game } = require("../engine/game");
const { initialize_match } = require("../engine/round");
const { game_snapshot, get_revision } = require("./game_state");
const { apply_action, progress, settle } = require("./game_actions");

const { create_match_writer } = require("../services/matches");

function setup_rooms(io, grace_ms = 60000, action_ms = 20000) {
    const writer = create_match_writer(function(name, args) {
        return require("../config/supabase").rpc(name, args);
    });
    const rooms = new Map();
    const memberships = new Map();
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    function fail(code) {
        throw new Error(code);
    }

    function snapshot(room) {
        return {
            code: room.code,
            room_id: room.room_id,
            host_id: room.host_id,
            game_mode: room.game_mode,
            match_type: room.match_type ?? "friend",
            status: room.game ? "playing" : "waiting",
            can_start: can_start(room),
            players: room.players.map(function(player) {
                const { timer, socket, ...public_player } = player;
                return public_player;
            })
        };
    }

    function can_start(room) {
        return !room.game && room.players.length === 4 && room.players.every(function(player) {
            return player.is_ai || (player.connected && (player.id === room.host_id || player.ready));
        });
    }

    function publish(room) {
        writer.finish(room);
        const state = snapshot(room);
        for (const player of room.players) {
            if (player.socket?.connected) {
                player.socket.emit("room_state", state);
                if (room.game) {
                    player.socket.emit("game_state", game_snapshot(room, player.id));
                }
            }
        }
    }

    function schedule_action(room) {
        clearTimeout(room.action_timer);
        room.action_deadline = null;
        if (!room.begun || room.game?.status !== "playing") {
            return;
        }
        if (room.match_type === "practice") {
            const game = room.game;
            const current = game.players[game.current_player_index];
            const is_ai = (id) => room.players.some((player) => player.id === id && player.is_ai);
            const ai_reaction = game.turn_phase === "reaction" && game.reaction_window?.participants.some((item) => !item.response && is_ai(item.player_id));
            const automatic = game.turn_phase === "draw" || (game.turn_phase === "discard" && is_ai(current.id)) || ai_reaction;
            if (automatic) {
                room.action_timer = setTimeout(function() {
                    if (rooms.get(room.code) !== room) {
                        return;
                    }
                    try {
                        const next = structuredClone(room.game);
                        progress(next, room.players, 1, true);
                        settle(next);
                        room.game = next;
                        schedule_action(room);
                        publish(room);
                    } catch (error) {
                        console.error("PRACTICE_STEP_ERROR", error);
                        cancel_game(room);
                    }
                }, game.turn_phase === "discard" ? 800 : 250);
                room.action_timer.unref();
                return;
            }
        }
        room.action_deadline = Date.now() + action_ms;
        room.action_timer = setTimeout(function() {
            if (rooms.get(room.code) !== room) {
                return;
            }
            try {
                const game = structuredClone(room.game);
                progress(game, room.players.map(function(player) {
                    return { ...player, is_ai: true };
                }), 1);
                if (room.match_type === "practice") {
                    settle(game);
                } else {
                    progress(game, room.players);
                }
                room.game = game;
                schedule_action(room);
                publish(room);
            } catch (error) {
                console.error("GAME_TIMEOUT_ERROR", error);
                cancel_game(room);
            }
        }, action_ms);
        room.action_timer.unref();
    }

    function cancel_game(room) {
        writer.cancel(room);
        clearTimeout(room.action_timer);
        for (const player of room.players) {
            clearTimeout(player.timer);
            if (memberships.get(player.id) === room) {
                memberships.delete(player.id);
            }
            if (player.socket?.connected) {
                player.socket.emit("game_cancelled", { code: room.code });
            }
        }
        rooms.delete(room.code);
    }

    function require_waiting(room) {
        if (room.game) {
            fail("GAME_IN_PROGRESS");
        }
    }

    function remove_player(room, player) {
        if (room.game) {
            writer.finish(room);
            writer.abandon(room, player);
            clearTimeout(player.timer);
            memberships.delete(player.id);
            player.socket = null;
            player.connected = false;
            player.is_ai = true;
            player.ready = true;
            const humans = room.players.filter(function(item) {
                return !item.is_ai;
            });
            if (!humans.length) {
                cancel_game(room);
                return;
            }
            if (room.host_id === player.id) {
                room.host_id = (humans.find(function(item) {
                    return item.connected;
                }) || humans[0]).id;
            }
            try {
                if (room.begun) {
                    const game = structuredClone(room.game);
                    progress(game, room.players);
                    room.game = game;
                    schedule_action(room);
                }
                publish(room);
            } catch (error) {
                console.error("GAME_REPLACEMENT_ERROR", error);
                cancel_game(room);
            }
            return;
        }
        clearTimeout(player.timer);
        memberships.delete(player.id);
        room.players = room.players.filter(function(item) {
            return item !== player;
        });
        const humans = room.players.filter(function(item) {
            return !item.is_ai;
        });
        if (!humans.length) {
            rooms.delete(room.code);
            return;
        }
        if (room.host_id === player.id) {
            room.host_id = (humans.find(function(item) {
                return item.connected;
            }) || humans[0]).id;
        }
        publish(room);
    }

    function attach(room, socket) {
        const player = {
            id: socket.data.player_id,
            nickname: socket.data.nickname,
            oshi_mark: socket.data.oshi_mark,
            is_ai: false,
            connected: true,
            ready: false,
            socket,
            timer: null
        };
        room.players.push(player);
        memberships.set(player.id, room);
        return player;
    }

    io.on("connection", function(socket) {
        if (!socket.connected || !socket.data.player_id) {
            return;
        }
        const id = socket.data.player_id;
        const existing = memberships.get(id);
        if (existing) {
            const player = existing.players.find(function(item) {
                return item.id === id;
            });
            clearTimeout(player.timer);
            player.socket = socket;
            player.connected = true;
            publish(existing);
        }

        function current_room(host_only = false) {
            const room = memberships.get(id);
            if (!room) {
                fail("NOT_IN_ROOM");
            }
            const player = room.players.find(function(item) {
                return item.id === id;
            });
            if (player.socket !== socket || !socket.connected) {
                fail("SESSION_INVALID");
            }
            if (host_only && room.host_id !== id) {
                fail("HOST_ONLY");
            }
            return room;
        }

        function handle(event, action) {
            socket.on(event, function(payload, ack) {
                if (typeof payload === "function") {
                    ack = payload;
                    payload = {};
                }
                if (typeof ack !== "function") {
                    return;
                }
                try {
                    if (!socket.connected) {
                        fail("SESSION_INVALID");
                    }
                    const result = action(payload || {});
                    ack({ success: true, ...result });
                } catch (error) {
                    ack({ success: false, code: error.message });
                }
            });
        }

        handle("room_create", function(payload) {
            if (memberships.has(id)) {
                fail("ALREADY_IN_ROOM");
            }
            const game_mode = payload.game_mode ?? "hanchan";
            if (!["tonpuu", "hanchan"].includes(game_mode)) {
                fail("INVALID_GAME_MODE");
            }
            let code;
            do {
                code = Array.from({ length: 6 }, function() {
                    return alphabet[randomInt(alphabet.length)];
                }).join("");
            } while (rooms.has(code));
            const room = { code, room_id: randomUUID(), host_id: id, game_mode, players: [] };
            rooms.set(code, room);
            attach(room, socket);
            publish(room);
            return { room: snapshot(room) };
        });

        handle("practice_create", function(payload) {
            if (memberships.has(id)) {
                fail("ALREADY_IN_ROOM");
            }
            const game_mode = payload.game_mode ?? "tonpuu";
            if (!["tonpuu", "hanchan"].includes(game_mode)) {
                fail("INVALID_GAME_MODE");
            }
            let code;
            do {
                code = Array.from({ length: 6 }, function() {
                    return alphabet[randomInt(alphabet.length)];
                }).join("");
            } while (rooms.has(code));
            const room = {
                code,
                room_id: randomUUID(),
                host_id: id,
                game_mode,
                match_type: "practice",
                players: []
            };
            attach(room, socket);
            for (let index = 0; index < 3; index++) {
                room.players.push({
                    id: `ai_${randomUUID()}`,
                    nickname: `AI ${index + 1}`,
                    is_ai: true,
                    connected: true,
                    ready: true
                });
            }
            try {
                const game = create_game(room.players, { game_mode });
                initialize_match(game);
                room.game = game;
                rooms.set(code, room);
                writer.start(room);
                publish(room);
                return { room: snapshot(room), game: game_snapshot(room, id) };
            } catch (error) {
                cancel_game(room);
                throw error;
            }
        });

        handle("room_join", function(payload) {
            if (memberships.has(id)) {
                fail("ALREADY_IN_ROOM");
            }
            if (typeof payload.code !== "string" || !/^[A-Z0-9]{6}$/i.test(payload.code)) {
                fail("INVALID_ROOM_CODE");
            }
            const room = rooms.get(payload.code.toUpperCase());
            if (!room) {
                fail("ROOM_NOT_FOUND");
            }
            require_waiting(room);
            if (room.match_type === "practice") {
                fail("PRIVATE_PRACTICE");
            }
            if (room.players.length >= 4) {
                fail("ROOM_FULL");
            }
            attach(room, socket);
            publish(room);
            return { room: snapshot(room) };
        });

        handle("room_get", function(payload) {
            const room = current_room();
            if (payload.room_id !== undefined && payload.room_id !== room.room_id) {
                fail("ROOM_NOT_FOUND");
            }
            return { room: snapshot(room) };
        });

        handle("room_leave", function() {
            const room = current_room();
            remove_player(room, room.players.find(function(item) {
                return item.id === id;
            }));
            return {};
        });

        handle("room_ready", function(payload) {
            const room = current_room();
            require_waiting(room);
            if (typeof payload.ready !== "boolean") {
                fail("INVALID_READY");
            }
            room.players.find(function(item) {
                return item.id === id;
            }).ready = payload.ready;
            publish(room);
            return { room: snapshot(room) };
        });

        handle("room_settings", function(payload) {
            const room = current_room(true);
            require_waiting(room);
            if (!["tonpuu", "hanchan"].includes(payload.game_mode)) {
                fail("INVALID_GAME_MODE");
            }
            room.game_mode = payload.game_mode;
            for (const player of room.players) {
                if (!player.is_ai) {
                    player.ready = false;
                }
            }
            publish(room);
            return { room: snapshot(room) };
        });

        handle("room_add_ai", function() {
            const room = current_room(true);
            require_waiting(room);
            if (room.players.length >= 4) {
                fail("ROOM_FULL");
            }
            room.players.push({
                id: `ai_${randomUUID()}`,
                nickname: "AI",
                is_ai: true,
                connected: true,
                ready: true
            });
            publish(room);
            return { room: snapshot(room) };
        });

        handle("room_remove_ai", function(payload) {
            const room = current_room(true);
            require_waiting(room);
            const player = room.players.find(function(item) {
                return item.is_ai && item.id === payload.player_id;
            });
            if (!player) {
                fail("AI_NOT_FOUND");
            }
            remove_player(room, player);
            return { room: snapshot(room) };
        });

        handle("room_start", function() {
            const room = current_room(true);
            require_waiting(room);
            if (!can_start(room)) {
                fail("NOT_READY");
            }
            const game = create_game(room.players, { game_mode: room.game_mode });
            initialize_match(game);
            writer.start(room);
            room.game = game;
            publish(room);
            return { room: snapshot(room), game: game_snapshot(room, id) };
        });

        handle("game_begin", function() {
            const room = current_room(true);
            if (!room.game) {
                fail("GAME_NOT_STARTED");
            }
            if (room.begun) {
                fail("GAME_ALREADY_BEGUN");
            }
            const game = structuredClone(room.game);
            if (room.match_type === "practice") {
                settle(game);
            } else {
                progress(game, room.players);
            }
            room.game = game;
            room.begun = true;
            schedule_action(room);
            publish(room);
            return { game: game_snapshot(room, id) };
        });

        handle("game_action", function(payload) {
            const room = current_room();
            if (!room.game) {
                fail("GAME_NOT_STARTED");
            }
            if (!room.begun) {
                fail("GAME_NOT_BEGUN");
            }
            if (payload.revision !== undefined && payload.revision !== get_revision(room.game)) {
                fail("STALE_ACTION");
            }
            apply_action(room, id, payload);
            schedule_action(room);
            publish(room);
            return { game: game_snapshot(room, id) };
        });

        handle("game_get", function(payload) {
            const room = current_room();
            if (payload.room_id !== undefined && payload.room_id !== room.room_id) {
                fail("ROOM_NOT_FOUND");
            }
            if (!room.game) {
                fail("GAME_NOT_STARTED");
            }
            return { game: game_snapshot(room, id) };
        });

        socket.on("disconnect", function() {
            const room = memberships.get(id);
            const player = room?.players.find(function(item) {
                return item.id === id;
            });
            if (!player || player.socket !== socket) {
                return;
            }
            player.socket = null;
            player.connected = false;
            player.ready = false;
            player.timer = setTimeout(function() {
                if (!player.connected) {
                    remove_player(room, player);
                }
            }, grace_ms);
            player.timer.unref();
            publish(room);
        });
    });
}

module.exports = { setup_rooms };
