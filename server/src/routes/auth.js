const express = require("express");

const {
    login,
    change_password,
    logout,
    sanitize_player
} = require("../services/auth");

const { register } = require("../services/register");
const { require_auth } = require("../middleware/auth");

const {
    login_rate_limit,
    password_rate_limit,
    register_rate_limit
} = require("../middleware/rate_limit");

const { revoke_player_sessions } = require("../socket/sessions");

const router = express.Router();

router.use(function(req, res, next) {
    res.setHeader("Cache-Control", "no-store");

    next();
});

router.get("/announcements", async function(req, res, next) {
    try {
        const { refresh_announcements } = require("../services/announcements");
        return res.json({ success: true, announcements: await refresh_announcements(), server_time: Date.now() });
    } catch (error) {
        return next(error);
    }
});

router.post(
    "/register",
    register_rate_limit,
    async function(req, res, next) {
        try {
            const {
                account_id,
                password,
                nickname
            } = req.body || {};

            const result = await register(
                account_id,
                password,
                nickname
            );

            return res.status(201).json(result);
        } catch (error) {
            return next(error);
        }
    }
);

router.post(
    "/login",
    login_rate_limit,
    async function(req, res, next) {
        try {
            const {
                account_id,
                password
            } = req.body || {};

            const result = await login(
                account_id,
                password
            );

            return res.json({
                success: true,
                ...result
            });
        } catch (error) {
            return next(error);
        }
    }
);

router.get(
    "/me",
    require_auth(true),
    function(req, res) {
        return res.json({
            success: true,
            player: sanitize_player(req.player)
        });
    }
);

router.post(
    "/change-password",
    password_rate_limit,
    require_auth(true),
    async function(req, res, next) {
        try {
            const {
                current_password,
                new_password
            } = req.body || {};

            const result = await change_password(
                req.auth_token,
                current_password,
                new_password
            );

            revoke_player_sessions(req.player.id, req.player.token_version);

            return res.json({
                success: true,
                ...result
            });
        } catch (error) {
            return next(error);
        }
    }
);

router.post(
    "/logout",
    require_auth(true),
    async function(req, res, next) {
        try {
            const result = await logout(
                req.auth_token
            );

            revoke_player_sessions(req.player.id, req.player.token_version);

            return res.json(result);
        } catch (error) {
            return next(error);
        }
    }
);

const features = require("../services/player_features");
router.get("/features", require_auth(), async function(req, res, next) {
    try { res.json({ success: true, features: await features.get_features(req.player.id) }); } catch (error) { next(error); }
});
router.post("/attendance", require_auth(), async function(req, res, next) {
    try { res.json({ success: true, ...await features.claim(req.player.id) }); } catch (error) { next(error); }
});
router.post("/features", require_auth(), async function(req, res, next) {
    try { res.json({ success: true, features: await features.update(req.player.id, req.body || {}) }); } catch (error) { next(error); }
});
router.get("/public-profile/:id", require_auth(), async function(req, res, next) {
    try { res.json({ success: true, profile: await features.public_profile(req.params.id) }); } catch (error) { next(error); }
});
module.exports = router;
