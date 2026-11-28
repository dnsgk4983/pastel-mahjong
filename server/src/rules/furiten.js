const {
    get_tile_index,
    get_waiting_tiles
} = require("./hand");

function is_discard_furiten(player) {
    const waiting_tiles = get_waiting_tiles(
        player.hand,
        player.melds
    );

    const waiting_indices = new Set(
        waiting_tiles.map(get_tile_index)
    );

    return player.discards.some((discard) => {
        return waiting_indices.has(
            get_tile_index(discard.tile)
        );
    });
}

function is_temporary_furiten(player) {
    return player.is_temporary_furiten === true;
}

function is_riichi_furiten(player) {
    return player.is_riichi_furiten === true;
}

function is_furiten(player) {
    return is_discard_furiten(player) ||
        is_temporary_furiten(player) ||
        is_riichi_furiten(player);
}

function get_furiten_status(player) {
    const discard = is_discard_furiten(player);

    const temporary = is_temporary_furiten(player);

    const riichi = is_riichi_furiten(player);

    return {
        discard: discard,
        temporary: temporary,
        riichi: riichi,
        active: discard || temporary || riichi
    };
}

function register_ron_pass(player) {
    if (player.is_riichi) {
        player.is_riichi_furiten = true;
    } else {
        player.is_temporary_furiten = true;
    }
}

function clear_temporary_furiten(player) {
    player.is_temporary_furiten = false;
}

module.exports = {
    is_discard_furiten,
    is_temporary_furiten,
    is_riichi_furiten,
    is_furiten,
    get_furiten_status,
    register_ron_pass,
    clear_temporary_furiten
};