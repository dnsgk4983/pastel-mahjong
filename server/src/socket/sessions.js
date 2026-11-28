const { authenticate } = require("../services/auth");
const { verify_token } = require("../utils/token");

const sessions = new Map();

function close_session(socket, reason) {
    socket.emit("session_ended", { reason });
    socket.disconnect(true);
}

function revoke_player_sessions(player_id, token_version) {
    const socket = sessions.get(player_id);

    if (socket && socket.data.token_version <= token_version) {
        close_session(socket, "SESSION_REVOKED");
    }
}

function setup_sessions(io) {
    io.use(async function(socket, next) {
        const token = socket.handshake.auth?.token;

        if (typeof token !== "string" || !token || token.length > 4096) {
            return next(new Error("로그인이 필요합니다."));
        }

        try {
            const player = await authenticate(token, false);
            const payload = verify_token(token);

            socket.data.player_id = player.id;
            socket.data.nickname = player.nickname;
            socket.data.oshi_mark = player.oshi?.oshi_mark || null;
            socket.data.auth_token = token;
            socket.data.token_version = player.token_version;
            socket.data.expires_at = payload.exp * 1000;

            return next();
        } catch {
            return next(new Error("유효하지 않은 로그인 정보입니다."));
        }
    });

    io.on("connection", function(socket) {
        const player_id = socket.data.player_id;
        const previous = sessions.get(player_id);

        if (previous && previous.data.token_version > socket.data.token_version) {
            close_session(socket, "SESSION_REVOKED");
            return;
        }

        sessions.set(player_id, socket);

        if (previous) {
            close_session(previous, "DUPLICATE_CONNECTION");
        }

        let pending_validation = null;
        let expiry_timer;

        function is_current() {
            return socket.connected && sessions.get(player_id) === socket;
        }

        async function validate_session() {
            if (!is_current()) {
                return false;
            }

            if (!pending_validation) {
                pending_validation = (async function() {
                    try {
                        await authenticate(socket.data.auth_token, false);
                        return is_current();
                    } catch {
                        if (is_current()) {
                            close_session(socket, "SESSION_INVALID");
                        }

                        return false;
                    }
                })().finally(function() {
                    pending_validation = null;
                });
            }

            return pending_validation;
        }

        function schedule_expiry() {
            const remaining = socket.data.expires_at - Date.now();

            if (remaining <= 0) {
                close_session(socket, "TOKEN_EXPIRED");
                return;
            }

            expiry_timer = setTimeout(schedule_expiry, Math.min(remaining, 2147483647));
        }

        const validation_timer = setInterval(validate_session, 30000);

        socket.on("disconnect", function() {
            clearInterval(validation_timer);
            clearTimeout(expiry_timer);

            if (sessions.get(player_id) === socket) {
                sessions.delete(player_id);
            }
        });

        socket.use(async function(packet, next) {
            if (await validate_session()) {
                return next();
            }

            return next(new Error("SESSION_INVALID"));
        });

        socket.on("error", function() {
            // Packet middleware errors are handled without crashing the process.
        });

        socket.on("session_check", function(ack) {
            if (typeof ack === "function") {
                ack({ success: true });
            }
        });

        schedule_expiry();

        if (is_current()) {
            socket.emit("connection_success", {
                success: true,
                player_id
            });
        }
    });
}

module.exports = {
    setup_sessions,
    revoke_player_sessions
};
