require("dotenv").config();

const jwt = require("jsonwebtoken");

const jwt_secret = process.env.JWT_SECRET;
const jwt_expires_in = process.env.JWT_EXPIRES_IN || "24h";

if (!jwt_secret || jwt_secret.length < 64) {
    throw new Error("JWT 인증키 설정을 확인해주세요.");
}

function create_token(player_id, token_version) {
    if (typeof player_id !== "string" || !player_id) {
        throw new Error("유효하지 않은 플레이어 ID입니다.");
    }

    if (
        !Number.isSafeInteger(token_version) ||
        token_version < 0
    ) {
        throw new Error("유효하지 않은 인증 버전입니다.");
    }

    return jwt.sign(
        {
            token_version
        },
        jwt_secret,
        {
            subject: player_id,
            expiresIn: jwt_expires_in,
            algorithm: "HS256",
            issuer: "pastel_mahjong",
            audience: "pastel_mahjong_client"
        }
    );
}

function verify_token(token) {
    const payload = jwt.verify(
        token,
        jwt_secret,
        {
            algorithms: ["HS256"],
            issuer: "pastel_mahjong",
            audience: "pastel_mahjong_client"
        }
    );

    if (
        typeof payload !== "object" ||
        typeof payload.sub !== "string" ||
        !Number.isSafeInteger(payload.token_version) ||
        payload.token_version < 0
    ) {
        throw new Error("유효하지 않은 인증 토큰입니다.");
    }

    return payload;
}

module.exports = {
    create_token,
    verify_token
};