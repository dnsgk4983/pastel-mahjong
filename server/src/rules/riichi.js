const { get_waiting_tiles } = require("./hand");

function is_closed_hand(player) {
    return player.melds.every(
        (meld) => meld.type === "ankan"
    );
}

function get_riichi_candidates(game, player_id) {
    if (game.status !== "playing") {
        return [];
    }

    if (game.turn_phase !== "discard") {
        return [];
    }

    const player = game.players[game.current_player_index];

    if (player.id !== player_id) {
        return [];
    }

    if (player.is_riichi) {
        return [];
    }

    if (player.score < 1000) {
        return [];
    }

    if (game.live_wall.length < 4) {
        return [];
    }

    if (!is_closed_hand(player)) {
        return [];
    }

    if (player.drawn_tile === null) {
        return [];
    }

    const tiles = [
        ...player.hand,
        player.drawn_tile
    ];

    const candidates = [];

    for (const tile of tiles) {
        const remaining_tiles = tiles.filter(
            (item) => item.id !== tile.id
        );

        const waiting_tiles = get_waiting_tiles(
            remaining_tiles,
            player.melds
        );

        if (waiting_tiles.length === 0) {
            continue;
        }

        candidates.push({
            tile_id: tile.id,
            tile: tile,
            waiting_tiles: waiting_tiles
        });
    }

    return candidates;
}

function can_riichi(game, player_id) {
    return get_riichi_candidates(
        game,
        player_id
    ).length > 0;
}

module.exports = {
    is_closed_hand,
    get_riichi_candidates,
    can_riichi
};