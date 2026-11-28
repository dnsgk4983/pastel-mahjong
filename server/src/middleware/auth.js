const {
    authenticate
} = require("../services/auth");

function get_token(req) {
    const authorization = req.headers.authorization;

    if (typeof authorization !== "string") {
        return null;
    }

    const match = authorization.match(
        /^Bearer ([^\s]+)$/i
    );

    return match ? match[1] : null;
}

function require_auth(allow_password_change = false) {
    return async function (req, res, next) {
        const token = get_token(req);

        if (!token) {
            return res.status(401).json({
                success: false,
                message: "로그인이 필요합니다."
            });
        }

        try {
            const player = await authenticate(
                token,
                allow_password_change
            );

            req.auth_token = token;
            req.player = player;

            return next();
        } catch (error) {
            return next(error);
        }
    };
}

module.exports = {
    get_token,
    require_auth
};