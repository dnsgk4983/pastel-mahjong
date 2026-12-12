const express = require("express");

const fields = "id,member_name,body";
const page_size = 500;
const cache_ms = 30000;

function create_loading_trivia_router({ auth, db, is_admin_player }) {
    const router = express.Router();
    let cached = null;
    let pending = null;
    let generation = 0;

    async function fetch_items() {
        const items = [];
        for (let start = 0; ; start += page_size) {
            const { data, error } = await db.from("loading_trivia").select(fields)
                .order("id", { ascending: true }).range(start, start + page_size - 1);
            if (error) throw error;
            items.push(...data);
            if (data.length < page_size) return items;
        }
    }

    function load() {
        if (cached && cached.expires_at > Date.now()) return Promise.resolve(cached.items);
        if (pending) return pending;
        const current_generation = generation;
        const job = fetch_items().then((items) => {
            if (current_generation === generation) cached = { items, expires_at: Date.now() + cache_ms };
            return items;
        }).finally(() => {
            if (pending === job) pending = null;
        });
        pending = job;
        return job;
    }

    router.use((req, res, next) => {
        res.setHeader("Cache-Control", "no-store");
        next();
    });

    router.get("/", async (req, res) => {
        try {
            return res.json({ success: true, items: await load() });
        } catch (error) {
            if (process.env.NODE_ENV !== "production" && error?.code === "PGRST205") {
                return res.json({ success: true, items: [], available: false });
            }
            throw error;
        }
    });

    router.post("/", auth, async (req, res) => {
        if (!is_admin_player(req.player?.id)) {
            return res.status(403).json({ success: false, message: "운영자만 TMI를 등록할 수 있어요." });
        }
        const { member_id, body: raw_body } = req.body ?? {};
        const body = typeof raw_body === "string" ? raw_body.replace(/\s+/gu, " ").trim() : "";
        if (typeof member_id !== "string" || !/^[a-z0-9_]{1,64}$/iu.test(member_id) || !body || body.length > 90 || /[\p{Cc}]/u.test(body)) {
            return res.status(400).json({ success: false, message: "멤버와 90자 이내의 문구를 확인해 주세요." });
        }

        const { data: member, error: member_error } = await db.from("oshi_members")
            .select("name").eq("id", member_id).eq("is_active", true).maybeSingle();
        if (member_error) throw member_error;
        if (!member) return res.status(400).json({ success: false, message: "등록할 수 없는 멤버예요." });

        const { data, error } = await db.from("loading_trivia").insert({ member_name: member.name, body }).select(fields).single();
        if (error?.code === "23505") {
            return res.status(409).json({ success: false, message: "이미 등록한 TMI예요." });
        }
        if (error) throw error;
        generation += 1;
        cached = null;
        pending = null;
        return res.status(201).json({ success: true, item: data });
    });

    return router;
}

module.exports = { create_loading_trivia_router };
