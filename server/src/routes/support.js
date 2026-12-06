const express = require("express");

const ticket_fields = "id,category,subject,body,created_at,reviewed_at,has_capture,resolved_at,fix_summary";
const uuid_pattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function is_uuid(value) {
    return typeof value === "string" && uuid_pattern.test(value);
}

function valid_capture(value) {
    if (typeof value !== "string" || value.length > 245760 || value.length % 4 !== 0
        || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) return false;
    const bytes = Buffer.from(value, "base64");
    if (bytes.length < 4 || bytes.length > 184320 || bytes.readUInt16BE(0) !== 0xffd8
        || bytes.readUInt16BE(bytes.length - 2) !== 0xffd9) return false;
    for (let at = 2; at + 4 < bytes.length; ) {
        if (bytes[at++] !== 255) return false;
        while (bytes[at] === 255) at++;
        if (at + 3 >= bytes.length) return false;
        const marker = bytes[at++];
        const length = bytes.readUInt16BE(at);
        if (length < 2 || at + length > bytes.length) return false;
        if ([0xc0, 0xc1, 0xc2].includes(marker) && length >= 8) {
            const height = bytes.readUInt16BE(at + 3);
            const width = bytes.readUInt16BE(at + 5);
            return height > 0 && width > 0 && Math.max(height, width) <= 1280;
        }
        if (marker === 0xda) return false;
        at += length;
    }
    return false;
}

function can_review(player_id) {
    const admin_ids = [process.env.ADMIN_PLAYER_ID, process.env.ADMIN_PLAYER_IDS]
        .filter(Boolean)
        .flatMap((value) => value.split(","))
        .map((value) => value.trim());
    return typeof player_id === "string" && player_id.length > 0 && admin_ids.includes(player_id);
}

function require_reviewer(req, res, next) {
    if (!can_review(req.player.id)) {
        return res.status(403).json({ success: false, message: "운영자만 문의를 볼 수 있습니다." });
    }
    return next();
}

function create_support_router({ auth, db }) {
    const router = express.Router();

    router.use((req, res, next) => {
        res.setHeader("Cache-Control", "no-store");
        next();
    }, auth);

    router.get("/access", (req, res) => {
        res.json({ success: true, can_review: can_review(req.player.id) });
    });

    router.post("/", async (req, res) => {
        const { request_key, category, subject: raw_subject, body: raw_body, capture = null } = req.body ?? {};
        const subject = typeof raw_subject === "string" ? raw_subject.trim() : "";
        const body = typeof raw_body === "string" ? raw_body.trim() : "";
        if (!is_uuid(request_key) || !["feature", "bug"].includes(category)
            || !subject || subject.length > 80 || !body || body.length > 2000) {
            return res.status(400).json({ success: false, message: "문의 유형, 제목과 내용을 확인해 주세요." });
        }
        if (capture !== null && (category !== "bug" || !valid_capture(capture))) {
            return res.status(400).json({ success: false, message: "버그 제보에는 180KB 이하 JPG 캡처 한 장만 첨부할 수 있어요." });
        }
        const { data, error } = await db.rpc("submit_support_with_capture", {
            p_player_id: req.player.id,
            p_request_key: request_key,
            p_category: category,
            p_subject: subject,
            p_body: body,
            p_capture: capture
        });
        if (error?.message === "SUPPORT_CAPTURE_FULL") {
            return res.status(409).json({ success: false, message: "캡처 보관함이 꽉 찼어요. 이미지를 빼고 제보를 보낼 수 있어요." });
        }
        if (error) throw error;
        if (!data) {
            return res.status(429).json({ success: false, message: "한 시간에 5건까지 접수할 수 있어요. 잠시 후 다시 시도해 주세요." });
        }
        return res.status(201).json({ success: true, id: data });
    });

    router.get("/inbox", require_reviewer, async (req, res) => {
        const page = Number(req.query.page ?? 0);
        if (!Number.isSafeInteger(page) || page < 0 || page > 1000) {
            return res.status(400).json({ success: false, message: "페이지 값을 확인해 주세요." });
        }
        let query = db.from("support_requests").select(ticket_fields);
        if (req.query.scope === "pending") query = query.is("reviewed_at", null);
        if (req.query.scope === "open") query = query.is("resolved_at", null);
        const { data, error } = await query.order("created_at", { ascending: false })
            .order("id", { ascending: false }).range(page * 20, page * 20 + 20);
        if (error) throw error;
        return res.json({ success: true, items: data.slice(0, 20), has_next: data.length > 20 });
    });

    router.post("/review", require_reviewer, async (req, res) => {
        const { id, reviewed } = req.body ?? {};
        if (!is_uuid(id) || typeof reviewed !== "boolean") {
            return res.status(400).json({ success: false, message: "문의 상태를 확인해 주세요." });
        }
        const { data, error } = await db.from("support_requests").update({
            reviewed_at: reviewed ? new Date().toISOString() : null
        }).eq("id", id).is("resolved_at", null).select("id").maybeSingle();
        if (error) throw error;
        if (!data) return res.status(404).json({ success: false, message: "문의를 찾을 수 없어요." });
        return res.json({ success: true });
    });

    router.get("/capture/:id", require_reviewer, async (req, res) => {
        if (!is_uuid(req.params.id)) return res.status(400).json({ success: false, message: "접수번호를 확인해 주세요." });
        const { data, error } = await db.from("support_requests").select("capture").eq("id", req.params.id).maybeSingle();
        if (error) throw error;
        if (!data?.capture) return res.status(404).json({ success: false, message: "첨부된 이미지가 없거나 이미 삭제됐어요." });
        const bytes = Buffer.from(data.capture.slice(2), "hex");
        return res.json({ success: true, capture: bytes.toString("base64") });
    });

    router.post("/resolve", require_reviewer, async (req, res) => {
        const { id, summary } = req.body ?? {};
        if (!is_uuid(id) || typeof summary !== "string" || !summary.trim() || summary.trim().length > 500) {
            return res.status(400).json({ success: false, message: "수정 내용을 500자 안으로 적어주세요." });
        }
        const now = new Date().toISOString();
        const { data, error } = await db.from("support_requests").update({
            reviewed_at: now, resolved_at: now, fix_summary: summary.trim(), capture: null
        }).eq("id", id).is("resolved_at", null).select("id").maybeSingle();
        if (error) throw error;
        if (!data) return res.status(409).json({ success: false, message: "이미 처리됐거나 문의를 찾을 수 없어요." });
        return res.json({ success: true });
    });

    router.get("/history", require_reviewer, async (req, res) => {
        const items = [];
        // Page the query rather than loading screenshots or reporter text into memory.
        for (let offset = 0; ; offset += 200) {
            const { data, error } = await db.from("support_requests").select("category,resolved_at,fix_summary")
                .not("resolved_at", "is", null).order("resolved_at", { ascending: false })
                .order("id", { ascending: false }).range(offset, offset + 199);
            if (error) throw error;
            items.push(...data);
            if (data.length < 200) break;
        }
        return res.json({ success: true, items });
    });

    return router;
}

module.exports = { create_support_router };
