const express = require("express");

const {
    get_oshi_members,
    select_oshi
} = require("../services/oshi");

const { require_auth } = require("../middleware/auth");
const { rateLimit } = require("express-rate-limit");

const router = express.Router();

const oshi_rate_limit = rateLimit({
    windowMs: 60 * 1000,
    limit: 10,
    keyGenerator: function(req) {
        return `oshi:${req.player.id}`;
    },
    standardHeaders: false,
    legacyHeaders: false,
    skipFailedRequests: true,
    handler: function(req, res) {
        res.removeHeader("Retry-After");
        return res.status(429).json({
            success: false,
            message: "오시 변경 요청이 너무 많습니다. 잠시 후 다시 시도해 주세요."
        });
    }
});

router.use(function(req, res, next) {
    res.setHeader("Cache-Control", "no-store");

    next();
});

router.get(
    "/members",
    require_auth(),
    async function(req, res, next) {
        try {
            const members = await get_oshi_members();

            return res.json({
                success: true,
                members
            });
        } catch (error) {
            return next(error);
        }
    }
);

router.post(
    "/select",
    require_auth(),
    oshi_rate_limit,
    async function(req, res, next) {
        try {
            const { oshi_id } = req.body || {};

            const result = await select_oshi(
                req.player.id,
                oshi_id,
                req.player.token_version
            );

            return res.json(result);
        } catch (error) {
            return next(error);
        }
    }
);

module.exports = router;
