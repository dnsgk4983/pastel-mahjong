const express = require("express");
const { require_auth } = require("../middleware/auth");
const { rateLimit } = require("express-rate-limit");
const {
    draw_skins,
    get_rates,
    get_history
} = require("../services/gacha");

const { get_christmas_catalog } = require("../services/christmas_catalog");
const { get_christmas, claim_christmas, window_config } = require("../services/christmas");

const router = express.Router();

const draw_limit = rateLimit({
    windowMs: 60000,
    limit: 30,
    keyGenerator: function(req) {
        return req.player.id;
    },
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: {
        success: false,
        message: "잠시 후 다시 시도해 주세요."
    }
});

router.use(function(req, res, next) {
    res.setHeader("Cache-Control", "no-store");

    next();
});

router.get(
    "/christmas",
    require_auth(),
    async function(req, res, next) {
        try {
            const catalog = await get_christmas_catalog();
            if (!window_config().members.length) return res.json(catalog);

            const event = await get_christmas(req.player);
            return res.json(event.available || event.claimed ? {
                ...catalog,
                ...event
            } : {
                ...catalog,
                opens_at: event.opens_at,
                closes_at: event.closes_at
            });
        } catch (error) {
            return next(error);
        }
    }
);

router.post(
    "/christmas",
    require_auth(),
    draw_limit,
    async function(req, res, next) {
        try {
            return res.json(await claim_christmas(req.player));
        } catch (error) {
            return next(error);
        }
    }
);

router.get(
    "/rates",
    require_auth(),
    async function(req, res, next) {
        try {
            const result = await get_rates(
                req.query.category
            );

            return res.json(result);
        } catch (error) {
            return next(error);
        }
    }
);

router.get(
    "/history",
    require_auth(),
    async function(req, res, next) {
        try {
            const result = await get_history(
                req.player
            );

            return res.json(result);
        } catch (error) {
            return next(error);
        }
    }
);

router.post(
    "/draw",
    require_auth(),
    draw_limit,
    async function(req, res, next) {
        try {
            const result = await draw_skins(
                req.player,
                req.body?.draw_count,
                req.body?.request_id,
                req.body?.category
            );

            return res.json(result);
        } catch (error) {
            return next(error);
        }
    }
);

module.exports = router;