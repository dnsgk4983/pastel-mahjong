const {
    get_agari_types
} = require("./hand");

const {
    is_furiten
} = require("./furiten");

function get_ron_candidate(game, player_id) {
    if (game.status !== "playing") {
        return null;
    }

    if (game.turn_phase !== "reaction") {
        return null;
    }

    if (!game.last_discard) {
        return null;
    }

    if (game.last_discard.player_id === player_id) {
        return null;
    }

    const player = game.players.find(
        (item) => item.id === player_id
    );

    if (!player || is_furiten(player)) {
        return null;
    }

    const winning_tile = game.last_discard.tile;

    const tiles = [
        ...player.hand,
        winning_tile
    ];

    const agari_types = get_agari_types(
        tiles,
        player.melds
    );

    if (agari_types.length === 0 || (game.pending_kakan?.type === "ankan" && !agari_types.includes("thirteen_orphans"))) {
        return null;
    }

    return {
        type: "ron",
        player_id: player.id,
        from_player_id: game.last_discard.player_id,
        winning_tile: winning_tile,
        agari_types: agari_types,
        is_chankan: game.pending_kakan != null
    };
}

function get_tsumo_candidate(game, player_id) {
    if (game.status !== "playing") {
        return null;
    }

    if (game.turn_phase !== "discard") {
        return null;
    }

    const player = game.players[game.current_player_index];

    if (player.id !== player_id) {
        return null;
    }

    if (player.drawn_tile === null) {
        return null;
    }

    const tiles = [
        ...player.hand,
        player.drawn_tile
    ];

    const agari_types = get_agari_types(
        tiles,
        player.melds
    );

    if (agari_types.length === 0) {
        return null;
    }

    return {
        type: "tsumo",
        player_id: player.id,
        winning_tile: player.drawn_tile,
        agari_types: agari_types,
        is_rinshan: player.is_rinshan === true
    };
}

module.exports = {
    get_ron_candidate,
    get_tsumo_candidate
};