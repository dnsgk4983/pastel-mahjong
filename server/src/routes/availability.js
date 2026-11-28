const express = require("express");
const { rateLimit } = require("express-rate-limit");
const supabase = require("../config/supabase");
const { validate_account_id } = require("../utils/account_id");

const { validate_nickname_length } = require("../utils/nickname_length");

const router = express.Router();
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: function(req, res) {
        return res.status(429).json({ success: false, message: "중복 확인 요청이 너무 많습니다." });
    }
});

router.post("/availability", limiter, async function(req, res, next) {
    res.setHeader("Cache-Control", "no-store");
    try {
        const { field, value } = req.body || {};
        if (typeof value !== "string" || !["account_id", "nickname"].includes(field)) {
            return res.status(400).json({ success: false, message: "잘못된 요청입니다." });
        }
        const normalized = field === "account_id" ? value.toLowerCase() : value.trim();
        const validation = field === "account_id"
            ? validate_account_id(value)
            : validate_nickname_length(normalized);
        if (validation) {
            return res.json({ success: true, available: false, message: validation });
        }
        let query = supabase.from("players").select("id").limit(1);
        if (field === "account_id") {
            query = query.eq(field, normalized);
        } else {
            query = query.ilike(field, normalized.replace(/[\\%_*]/g, "\\$&"));
        }
        const { data, error } = await query;
        if (error) {
            throw error;
        }
        const available = data.length === 0;
        const label = field === "account_id" ? "ID" : "닉네임";
        const message = available
            ? `사용 가능한 ${label}입니다.`
            : `이미 사용 중인 ${label}입니다.`;

        return res.json({
            success: true,
            available,
            message
        });
    } catch (error) {
        return next(error);
    }
});

module.exports = router;
