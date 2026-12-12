function is_admin_player(player_id) {
    const admin_ids = [process.env.ADMIN_PLAYER_ID, process.env.ADMIN_PLAYER_IDS]
        .filter(Boolean)
        .flatMap((value) => value.split(","))
        .map((value) => value.trim())
        .filter(Boolean);
    return typeof player_id === "string" && admin_ids.includes(player_id);
}

module.exports = { is_admin_player };
