const express = require("express");
const { require_auth } = require("../middleware/auth");
const supabase = require("../config/supabase");
const router = express.Router();

router.get("/", require_auth(), async function(req, res, next) {
    res.setHeader("Cache-Control", "no-store");
    try {
        const [statistics, history] = await Promise.all([
            supabase.from("player_statistics").select("total_matches,first_place,second_place,third_place,fourth_place,total_score").eq("player_id", req.player.id).maybeSingle(),
            supabase.from("match_players").select("match_id,final_score,final_rank,reward,is_abandoned,matches!inner(game_mode,match_type,status,started_at,ended_at)").eq("player_id", req.player.id).eq("matches.status", "completed").neq("matches.match_type", "practice").order("created_at", { ascending: false }).limit(50)
        ]);
        if (statistics.error || history.error) {
            console.error("MATCH_QUERY_FAILED", {
                statistics: statistics.error,
                history: history.error
            });
            throw new Error("MATCH_QUERY_FAILED");
        }

        return res.json({
            success: true,
            statistics: statistics.data ?? {
                total_matches: 0,
                first_place: 0,
                second_place: 0,
                third_place: 0,
                fourth_place: 0,
                total_score: 0
            },
            history: history.data ?? []
        });
    } catch (error) {
        return next(error);
    }
});

module.exports = router;