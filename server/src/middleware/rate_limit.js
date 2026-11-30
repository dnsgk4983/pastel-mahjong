const { rateLimit } = require("express-rate-limit");

function create_rate_limit_handler(message) {
    return function(req, res) {
        const reset_time = req.rateLimit?.resetTime?.getTime()
            ?? Date.now() + 5 * 60 * 1000;

        const retry_seconds = Math.max(
            1,
            Math.ceil((reset_time - Date.now()) / 1000)
        );

        const retry_minutes = Math.ceil(retry_seconds / 60);

        res.setHeader("Retry-After", retry_seconds);

        return res.status(429).json({
            success: false,
            retry_after: retry_seconds,
            message: `${message} 약 ${retry_minutes}분 후 다시 시도해주세요.`
        });
    };
}

const login_rate_limit = rateLimit({
    windowMs: 5 * 60 * 1000,
    limit: 30,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    handler: create_rate_limit_handler(
        "로그인 시도가 너무 많습니다."
    )
});

const password_rate_limit = rateLimit({
    windowMs: 5 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: create_rate_limit_handler(
        "비밀번호 변경 시도가 너무 많습니다."
    )
});

const register_rate_limit = rateLimit({
    windowMs: 5 * 60 * 1000,
    limit: 50,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: create_rate_limit_handler(
        "회원가입 시도가 너무 많습니다."
    )
});

module.exports = {
    login_rate_limit,
    password_rate_limit,
    register_rate_limit
};