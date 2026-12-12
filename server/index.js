require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const http = require("node:http");
const { Server } = require("socket.io");
const auth_router = require("./src/routes/auth");
const oshi_router = require("./src/routes/oshi");
const availability_router = require("./src/routes/availability");
const skins_router = require("./src/routes/skins");
const matches_router = require("./src/routes/matches");
const gacha_router = require("./src/routes/gacha");
const { error_handler } = require("./src/middleware/error");
const { setup_sessions } = require("./src/socket/sessions");
const { setup_rooms } = require("./src/socket/rooms");
const app = express();
const server = http.createServer(app);
const port = Number(process.env.PORT || 3000);
const allowed_origins = ["http://localhost:5173", "http://127.0.0.1:5173"];
if (process.env.NODE_ENV !== "production") {
    allowed_origins.push("http://localhost:5174", "http://127.0.0.1:5174");
}
if (process.env.CLIENT_ORIGIN) {
    allowed_origins.push(process.env.CLIENT_ORIGIN);
}
const cors_options = {
    origin: allowed_origins,
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: false
};
const io = new Server(server, {
    cors: cors_options,
    maxHttpBufferSize: 100000,
    pingInterval: 25000,
    pingTimeout: 20000,
    allowRequest: function(req, callback) {
        const origin = req.headers.origin;
        callback(null, !origin || allowed_origins.includes(origin));
    }
});
app.disable("x-powered-by");
app.use(helmet());
app.use(cors(cors_options));
app.use("/api/support", express.json({ limit: "260kb" }), require("./src/routes/support").create_support_router({
    auth: require("./src/middleware/auth").require_auth(),
    db: require("./src/config/supabase")
}));
app.use(express.json({ limit: "16kb" }));
app.get("/api/health", function(req, res) {
    return res.json({ success: true, service: "PASTEL MAHJONG", status: "online" });
});
app.use("/api/auth", availability_router);
app.use("/api/auth", auth_router);
app.use("/api/oshi", oshi_router);
app.use("/api/skins", skins_router);
app.use("/api/gacha", gacha_router);
app.use("/api/matches", matches_router);
app.use("/api/loading-trivia", require("./src/routes/loading_trivia").create_loading_trivia_router({
    auth: require("./src/middleware/auth").require_auth(),
    db: require("./src/config/supabase"),
    is_admin_player: require("./src/utils/admin").is_admin_player
}));

app.use(function(req, res) {
    return res.status(404).json({ success: false, message: "존재하지 않는 API입니다." });
});
app.use(error_handler);
setup_sessions(io);
setup_rooms(io);
server.listen(port, function() {
    console.log(`PASTEL MAHJONG SERVER: http://localhost:${port}`);
    console.log("인증 / 오시 / 스킨 / 뽑기 API 활성화");
    console.log("Socket.IO 실시간 세션 / 친구 대국 방 활성화");
});
