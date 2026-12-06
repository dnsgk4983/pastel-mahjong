const { remote_christmas_profiles } = require("../services/christmas");
const christmas_draw = require("../services/christmas_draw");
const { randomInt, randomUUID } = require("node:crypto");

const { create_game } = require("../engine/game");
const { initialize_match } = require("../engine/round");
const { game_snapshot, get_revision } = require("./game_state");
const { apply_action, progress } = require("./game_actions");

const { authenticate } = require("../services/auth");
const { create_match_writer } = require("../services/matches");

function is_admin_player(player_id) {
    const admin_ids = new Set(
        [process.env.ADMIN_PLAYER_ID, process.env.ADMIN_PLAYER_IDS]
            .filter(Boolean)
            .flatMap((value) => value.split(","))
            .map((value) => value.trim())
            .filter(Boolean)
    );
    return typeof player_id === "string" && admin_ids.has(player_id);
}

function setup_rooms(io, grace_ms = 60000, action_ms = 20000) {
    const writer = create_match_writer(function(name, args) {
        return require("../config/supabase").rpc(name, args);
    });
    const { refresh_announcements, active_announcements, maintenance_active } = require("../services/announcements");
    const rooms = new Map();
    const memberships = new Map();
    const online_accounts = new Map();
    const online_penalties = new Map();
    const online_penalty_ms = 5 * 60 * 1000;
    const queues = new Map([["tonpuu", new Map()], ["hanchan", new Map()]]);

    function queue_counts() {
        return Object.fromEntries(Array.from(queues, ([mode, queue]) => [mode, queue.size]));
    }

    let last_queue_counts = "";
    function publish_queue_counts() {
        const counts = queue_counts();
        const signature = JSON.stringify(counts);
        if (signature !== last_queue_counts) {
            last_queue_counts = signature;
            io.emit("online_queue_counts", counts);
        }
    }

    let last_notice = "";
    async function publish_announcements() {
        try {
            const items = await refresh_announcements();
            const blocked = maintenance_active(items);
            const signature = JSON.stringify([items, blocked]);
            if (blocked) {
                for (const queue of queues.values()) queue.clear();
                publish_queue_counts();
            }
            if (signature !== last_notice) {
                last_notice = signature;
                io.emit("announcements", { announcements: items, server_time: Date.now() });
            }
        } catch (error) {
            console.error("ANNOUNCEMENT_REFRESH_ERROR", error.message);
        }
    }

    const announcement_timer = setInterval(publish_announcements, 5000);
    announcement_timer.unref();
    publish_announcements();

    function dequeue(id, socket) {
        for (const queue of queues.values()) {
            if (!socket || queue.get(id) === socket) queue.delete(id);
        }
    }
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
        const game = room.game;
        const loading = Math.max(0, (room.round_start_at ?? 0) - Date.now());
        const ai_step = game.turn_phase === "draw" || (game.turn_phase === "reaction"
            ? game.reaction_window.participants.some((item) => !item.response && room.players.some((player) => player.id === item.player_id && player.is_ai))
            : room.players.some((player) => player.id === game.players[game.current_player_index].id && player.is_ai));
        const round_key = `${game.round_wind}_${game.round_number}_${game.honba}`;
        if (room.clock_round !== round_key) {
            room.clock_round = round_key;
            room.clock_banks = {};
        }
        const human_ids = game.turn_phase === "reaction"
            ? game.reaction_window.participants.filter((item) => !item.response).map((item) => item.player_id)
            : [game.players[game.current_player_index].id];
        const clock_id = human_ids.find((id) => room.players.some((player) => player.id === id && !player.is_ai));
        const clock_key = `${round_key}_${game.turn_number}_${game.turn_phase}_${clock_id}`;
        if (!loading && !ai_step && room.clock_key !== clock_key) {
            room.clock_key = clock_key;
            room.clock_started = Date.now();
            room.clock_bank = room.clock_banks[clock_id] ?? 15000;
            room.clock_id = clock_id;
        }
        const delay = loading || (ai_step ? randomInt(1000, 2001) : Math.max(1, room.clock_started + 5000 + room.clock_bank - Date.now()));
        if (!loading && !ai_step) room.action_deadline = Date.now() + delay;
        room.action_timer = setTimeout(function() {
            if (rooms.get(room.code) !== room || room.game !== game) return;
            try {
                if (loading) {
                    room.round_start_at = null;
                    room.round_transition = null;
                } else {
                    if (!ai_step && room.clock_id) {
                        room.clock_banks[room.clock_id] = 0;
                        room.clock_key = null;
                    }
                    const next = structuredClone(game);
                    progress(next, ai_step ? room.players : room.players.map((player) => ({ ...player, original_ai: player.is_ai, is_ai: true })), 1, ai_step);
                    require("./game_actions").settle(next);
                    room.game = next;
                }
                schedule_action(room);
                publish(room);
            } catch (error) {
                console.error("GAME_TIMEOUT_ERROR", error);
                cancel_game(room);
            }
        }, delay);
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

    function release_finished_membership(id) {
        const room = memberships.get(id);
        if (!room || room.game?.status !== "match_end") {
            return;
        }
        writer.finish(room);
        if (room.match_type === "practice" && !room.reward_confirmed) {
            fail("REWARD_PENDING");
        }
        const player = room.players.find((item) => item.id === id);
        if (player) {
            clearTimeout(player.timer);
            player.socket = null;
            player.connected = false;
        }
        memberships.delete(id);
        if (!room.players.some((item) => memberships.get(item.id) === room)) {
            clearTimeout(room.action_timer);
            rooms.delete(room.code);
        }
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
                    if (game.status === "round_end" && room.round_ready?.size && humans.every((item) => room.round_ready.has(item.id))) {
                        apply_action(room, humans[0].id, { type: "next_round" });
                    }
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
        socket.emit("announcements", { announcements: active_announcements(), server_time: Date.now() });
        const id = socket.data.player_id;
        const connections = online_accounts.get(id) || new Set();
        connections.add(socket.id);
        online_accounts.set(id, connections);
        io.emit("online_count", online_accounts.size);
        socket.on("online_queue_counts_get", (ack) => {
            if (typeof ack === "function") ack(queue_counts());
        });
        socket.on("online_count_get", (ack) => {
            if (typeof ack === "function") ack(online_accounts.size);
        });
        socket.once("disconnect", () => {
            connections.delete(socket.id);
            if (!connections.size) online_accounts.delete(id);
            io.emit("online_count", online_accounts.size);
        });
        socket.on("admin_presence", async function(ack) {
            if (typeof ack !== "function") return;
            try {
                const account = await authenticate(socket.data.auth_token, false);
                if (!socket.connected || account.id !== id || !is_admin_player(id)) {
                    return ack({ success: false });
                }
                const players = [];
                for (const [player_id, connection_ids] of online_accounts) {
                    const connection = Array.from(connection_ids).map((connection_id) => io.sockets.sockets.get(connection_id)).find((item) => item?.connected);
                    if (!connection) continue;
                    const room = memberships.get(player_id);
                    const queued = Array.from(queues.values()).some((queue) => queue.has(player_id));
                    players.push({
                        nickname: connection.data.nickname,
                        status: room?.game && room.game.status !== "match_end" ? "대국 중" : queued ? "매칭 중" : room && !room.game ? "대기실" : "로비"
                    });
                }
                return ack({ success: true, players });
            } catch {
                return ack({ success: false });
            }
        });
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
            socket.on(event, async function(payload, ack) {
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
                    if (["online_join", "room_create", "room_join", "practice_create"].includes(event)) {
                        const account = await authenticate(socket.data.auth_token, false);
                        if (!socket.connected || account.id !== id) fail("SESSION_INVALID");
                        socket.data.oshi_mark = account.oshi?.oshi_mark || null;
                        socket.data.nickname = account.nickname;
                    }
                    if (["online_join", "room_create", "room_join", "practice_create", "room_start"].includes(event)) {
                        const existing_room = memberships.get(id);
                        const resuming_online = ["online_join", "room_start"].includes(event) &&
                            existing_room?.match_type === "online" && existing_room.game &&
                            existing_room.game.status !== "match_end";
                        if (!resuming_online) {
                            try {
                                await refresh_announcements();
                            } catch (error) {
                                console.error("ANNOUNCEMENT_CHECK_ERROR", error.message);
                            }
                            if (!socket.connected) fail("SESSION_INVALID");
                            if (maintenance_active()) fail("서버 점검 중입니다. 신규 대국을 시작할 수 없습니다.");
                        }
                    }
                    const result = action(payload || {});
                    ack({ success: true, ...result });
                } catch (error) {
                    ack({ success: false, code: error.message });
                } finally {
                    publish_queue_counts();
                }
            });
        }

        socket.on("mode_statistics", async function(ack) {
            if (typeof ack !== "function" || !socket.connected) return;
            try {
                const { data, error } = await require("../config/supabase").rpc("get_mode_statistics", { p_player_id: id });
                if (error) throw error;
                ack({ success: true, ...data });
            } catch (error) {
                ack({ success: false, code: "STATISTICS_UNAVAILABLE" });
            }
        });

        handle("online_status", function() {
            const room = memberships.get(id);
            if (room?.match_type === "online" && room.game?.status !== "match_end") {
                return { room: snapshot(room), count: 4 };
            }
            for (const [mode, queue] of queues) {
                if (queue.has(id)) return { mode, count: queue.size };
            }
            return { count: 0 };
        });

        handle("online_cancel", function() {
            dequeue(id);
            const room = memberships.get(id);
            return room?.match_type === "online" && room.game?.status !== "match_end"
                ? { room: snapshot(room) } : {};
        });

        handle("online_join", function(payload) {
            release_finished_membership(id);
            const existing = memberships.get(id);
            const queue = queues.get(payload.game_mode);
            if (!queue) fail("INVALID_GAME_MODE");
            if (existing?.game) {
                if (existing.match_type === "online") return { room: snapshot(existing), count: 4 };
                fail("ACTIVE_MATCH_IN_ROOM");
            }
            const penalty_until = online_penalties.get(id) || 0;
            if (penalty_until > Date.now()) {
                fail(`ONLINE_PENALTY:${Math.ceil((penalty_until - Date.now()) / 1000)}`);
            }
            online_penalties.delete(id);
            if (existing) {
                const player = existing.players.find((item) => item.id === id);
                if (!player || player.socket !== socket) fail("SESSION_INVALID");
                remove_player(existing, player);
            }
            dequeue(id);
            queue.set(id, socket);
            for (const [key, connection] of queue) {
                if (!connection.connected || memberships.has(key)) queue.delete(key);
            }
            if (queue.size < 4) return { count: queue.size, mode: payload.game_mode };
            const selected = [...queue.entries()].slice(0, 4);
            let code;
            do {
                code = Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join("");
            } while (rooms.has(code));
            const room = { code, room_id: randomUUID(), host_id: selected[0][0], game_mode: payload.game_mode, match_type: "online", players: [] };
            try {
                for (const [key, connection] of selected) {
                    dequeue(key);
                    attach(room, connection).ready = true;
                }
                room.game = create_game(room.players, { game_mode: room.game_mode });
                initialize_match(room.game);
                rooms.set(code, room);
                writer.start(room);
                room.begun = true;
                room.round_start_at = Date.now() + 7000;
                schedule_action(room);
                publish(room);
                return { room: snapshot(room), count: 4 };
            } catch (error) {
                cancel_game(room);
                throw error;
            }
        });

        handle("room_create", function(payload) {
            if (Array.from(queues.values()).some((queue) => queue.has(id))) {
                fail("ONLINE_MATCH_PENDING");
            }
            release_finished_membership(id);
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
            if (Array.from(queues.values()).some((queue) => queue.has(id))) {
                fail("ONLINE_MATCH_PENDING");
            }
            release_finished_membership(id);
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
            if (Array.from(queues.values()).some((queue) => queue.has(id))) {
                fail("ONLINE_MATCH_PENDING");
            }
            release_finished_membership(id);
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

        socket.on("room_profiles", async function(payload, ack) {
            if (typeof ack !== "function") return;
            try {
                const room = current_room();
                if (payload?.room_id !== room.room_id) fail("ROOM_NOT_FOUND");
                const ids = room.players.filter((player) => !player.is_ai).map((player) => player.id);
                const { data, error } = await require("../config/supabase")
                    .from("equipped_skins")
                    .select("player_id,skin_id")
                    .eq("category", "profile")
                    .in("player_id", ids);
                if (error) fail("PROFILE_LOOKUP_FAILED");
                const [seasonal, paid] = await Promise.all([remote_christmas_profiles(ids), christmas_draw.profiles(ids)]);
                if (current_room() !== room) fail("ROOM_NOT_FOUND");
                const profiles = Object.fromEntries([...(data || []), ...seasonal, ...paid]
                    .filter((item) => room.players.some((player) => player.id === item.player_id && !player.is_ai))
                    .map((item) => [item.player_id, item.skin_id]));
                ack({ success: true, profiles });
            } catch (error) {
                ack({ success: false, code: error.message });
            }
        });

        handle("game_emote", function(payload) {
            const room = current_room();
            if (payload.room_id !== room.room_id || room.game?.status !== "playing") {
                fail("INVALID_EMOTE_ROOM");
            }
            if (!["hurry", "sad", "laugh"].includes(payload.emote_id)) {
                fail("INVALID_EMOTE");
            }
            const now = Date.now();
            if (!room.emote_deadlines) {
                room.emote_deadlines = new Map();
            }
            if ((room.emote_deadlines.get(id) || 0) > now) {
                fail("EMOTE_COOLDOWN");
            }
            room.emote_deadlines.set(id, now + 5000);
            const message = {
                room_id: room.room_id,
                player_id: id,
                emote_id: payload.emote_id
            };
            for (const player of room.players) {
                if (player.id !== id && player.socket?.connected) {
                    player.socket.emit("game_emote", message);
                }
            }
            return { message };
        });

        handle("room_get", function(payload) {
            const room = current_room();
            if (payload.room_id !== undefined && payload.room_id !== room.room_id) {
                fail("ROOM_NOT_FOUND");
            }
            return { room: snapshot(room) };
        });

        handle("room_leave", function() {
            if (!memberships.has(id)) return {};
            const room = current_room();
            if (room.game?.status === "match_end") {
                release_finished_membership(id);
                return {};
            }
            if (room.match_type === "online" && room.game) {
                online_penalties.set(id, Date.now() + online_penalty_ms);
            }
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
            const room = current_room();
            if (room.match_type === "online" && room.game) {
                return { room: snapshot(room), game: game_snapshot(room, id) };
            }
            if (room.host_id !== id) fail("HOST_ONLY");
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
            room.game = game;
            room.round_start_at = Date.now() + 3700;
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
            if ((room.round_start_at ?? 0) > Date.now()) fail("ROUND_LOADING");
            const previous_game = room.game;
            apply_action(room, id, payload);
            if (room.game !== previous_game && room.clock_id === id && room.action_deadline) {
                room.clock_banks[id] = Math.max(0, room.clock_bank - Math.max(0, Date.now() - room.clock_started - 5000));
                room.clock_key = null;
            }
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
            dequeue(id, socket);
            publish_queue_counts();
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
