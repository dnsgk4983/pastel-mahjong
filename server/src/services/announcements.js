const supabase = require("../config/supabase");

let announcements = [];
let refreshed_at = 0;
let pending = null;

function active_announcements(now = Date.now()) {
    return announcements.filter((item) =>
        Date.parse(item.starts_at) <= now &&
        (!item.ends_at || Date.parse(item.ends_at) > now)
    );
}

async function refresh_announcements() {
    if (pending) return pending;
    if (Date.now() - refreshed_at < 5000) return active_announcements();

    pending = (async function() {
        const { data, error } = await supabase
            .from("announcements")
            .select("id,title,body,kind,starts_at,ends_at,maintenance_at,block_new_matches,updated_at")
            .eq("enabled", true)
            .order("starts_at", { ascending: false });

        if (error) throw error;
        announcements = data || [];
        refreshed_at = Date.now();
        return active_announcements();
    })();

    try {
        return await pending;
    } finally {
        pending = null;
    }
}

function maintenance_active(items = active_announcements()) {
    return items.some((item) => item.block_new_matches &&
        (!item.maintenance_at || Date.parse(item.maintenance_at) <= Date.now()));
}

module.exports = { refresh_announcements, active_announcements, maintenance_active };
