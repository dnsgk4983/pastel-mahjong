const { rateLimit } = require("express-rate-limit");

const login_rate_limit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    handler: function(req, res) {
        return res.status(429).json({
            success: false,
            message: "로그인 시도가 너무 많습니다. 잠시 후 다시 시도해주세요."
        });
    }
});

const password_rate_limit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: function(req, res) {
        return res.status(429).json({
            success: false,
            message: "비밀번호 변경 시도가 너무 많습니다. 잠시 후 다시 시도해주세요."
        });
    }
});

const register_rate_limit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: function(req, res) {
        return res.status(429).json({
            success: false,
            message: "회원가입 시도가 너무 많습니다. 잠시 후 다시 시도해주세요."
        });
    }
});

module.exports = {
    login_rate_limit,
    password_rate_limit,
    register_rate_limit
};