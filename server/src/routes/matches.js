const express = require("express");
const { require_auth } = require("../middleware/auth");
const supabase = require("../config/supabase");
const router = express.Router();

router.get("/", require_auth(), async function(req, res, next) {
    res.setHeader("Cache-Control", "no-store");
    try {
        const [statistics, history] = await Promise.all([
            supabase.from("player_statistics").select("total_matches,first_place,second_place,third_place,fourth_place,total_score").eq("player_id", req.player.id).single(),
            supabase.from("match_players").select("match_id,final_score,final_rank,reward,is_abandoned,matches!inner(game_mode,match_type,status,started_at,ended_at)").eq("player_id", req.player.id).eq("matches.status", "completed").neq("matches.match_type", "practice").order("created_at", { ascending: false }).limit(50)
        ]);
        if (statistics.error || history.error) {
            throw new Error("MATCH_QUERY_FAILED");
        }
        return res.json({ success: true, statistics: statistics.data, history: history.data });
    } catch (error) {
        return next(error);
    }
});

module.exports = router;