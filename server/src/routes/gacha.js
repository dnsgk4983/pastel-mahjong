const express = require("express");
const { require_auth } = require("../middleware/auth");
const { rateLimit } = require("express-rate-limit");
const { draw_skins, get_history } = require("../services/gacha");
const router = express.Router();
const draw_limit = rateLimit({
    windowMs: 60000,
    limit: 30,
    keyGenerator: function(req) {
        return req.player.id;
    },
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { success: false, message: "잠시 후 다시 시도해주세요." }
});

router.use(function(req, res, next) {
    res.setHeader("Cache-Control", "no-store");
    next();
});

router.get("/history", require_auth(), async function(req, res, next) {
    try {
        return res.json(await get_history(req.player));
    } catch (error) {
        return next(error);
    }
});

router.post("/draw", require_auth(), draw_limit, async function(req, res, next) {
    try {
        return res.json(await draw_skins(req.player, req.body?.draw_count, req.body?.request_id));
    } catch (error) {
        return next(error);
    }
});

module.exports = router;
