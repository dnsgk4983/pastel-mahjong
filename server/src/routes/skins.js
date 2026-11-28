const express = require("express");
const { require_auth } = require("../middleware/auth");
const { get_skins, equip_skin } = require("../services/skins");
const router = express.Router();

router.use(function(req, res, next) {
    res.setHeader("Cache-Control", "no-store");
    next();
});

router.get("/", require_auth(), async function(req, res, next) {
    try {
        return res.json(await get_skins(req.player));
    } catch (error) {
        return next(error);
    }
});

router.post("/equip", require_auth(), async function(req, res, next) {
    try {
        return res.json(await equip_skin(req.player, req.body?.skin_id));
    } catch (error) {
        return next(error);
    }
});

module.exports = router;
