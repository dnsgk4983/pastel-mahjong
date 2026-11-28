const {
    get_tile_index
} = require("./hand");

const terminal_honor_indices = new Set([
    0, 8,
    9, 17,
    18, 26,
    27, 28, 29, 30,
    31, 32, 33
]);

const wind_indices = new Set([
    27, 28, 29, 30
]);

function has_calls(game) {
    return game.players.some((player) => {
        return player.melds.length > 0;
    });
}

function can_kyuushu_kyuuhai(game, player_id) {
    if (game.status !== "playing") {
        return false;
    }

    if (game.turn_phase !== "discard") {
        return false;
    }

    const player = game.players[
        game.current_player_index
    ];

    if (player.id !== player_id) {
        return false;
    }

    if (!player.drawn_tile) {
        return false;
    }

    if (player.discards.length > 0) {
        return false;
    }

    if (has_calls(game)) {
        return false;
    }

    const tiles = [
        ...player.hand,
        player.drawn_tile
    ];

    const unique_indices = new Set(
        tiles.map(get_tile_index).filter((index) => {
            return terminal_honor_indices.has(index);
        })
    );

    return unique_indices.size >= 9;
}

function is_suufon_renda(game) {
    if (has_calls(game)) {
        return false;
    }

    if (
        !game.players.every((player) => {
            return player.discards.length === 1;
        })
    ) {
        return false;
    }

    const first_discards = game.players.map(
        (player) => player.discards[0]
    );

    if (
        first_discards.some(
            (discard) => discard.is_called
        )
    ) {
        return false;
    }

    const first_index = get_tile_index(
        first_discards[0].tile
    );

    if (!wind_indices.has(first_index)) {
        return false;
    }

    return first_discards.every((discard) => {
        return get_tile_index(discard.tile) === first_index;
    });
}

function is_suucha_riichi(game) {
    return game.players.every((player) => {
        return player.is_riichi === true;
    });
}

function get_player_kan_count(player) {
    const kan_types = [
        "ankan",
        "kakan",
        "daiminkan"
    ];

    return player.melds.filter((meld) => {
        return kan_types.includes(meld.type);
    }).length;
}

function is_suukaikan(game) {
    if (game.kan_count !== 4) {
        return false;
    }

    const kan_players = game.players.filter((player) => {
        return get_player_kan_count(player) > 0;
    });

    return kan_players.length >= 2;
}

function is_sancha_hou(game, ron_player_ids) {
    if (
        game.match_options?.triple_ron_abortive_draw !== true
    ) {
        return false;
    }

    if (!Array.isArray(ron_player_ids)) {
        return false;
    }

    const unique_ids = new Set(ron_player_ids);

    if (unique_ids.size !== 3) {
        return false;
    }

    if (ron_player_ids.length !== 3) {
        return false;
    }

    if (!game.last_discard) {
        return false;
    }

    return ron_player_ids.every((player_id) => {
        return player_id !== game.last_discard.player_id &&
            game.players.some((player) => {
                return player.id === player_id;
            });
    });
}

function get_abortive_draw_reason(game) {
    if (game.status !== "playing") {
        return null;
    }

    if (game.turn_phase !== "reaction") {
        return null;
    }

    if (is_suukaikan(game)) {
        return "suukaikan";
    }

    if (is_suucha_riichi(game)) {
        return "suucha_riichi";
    }

    if (is_suufon_renda(game)) {
        return "suufon_renda";
    }

    return null;
}

module.exports = {
    has_calls,
    can_kyuushu_kyuuhai,
    is_suufon_renda,
    is_suucha_riichi,
    get_player_kan_count,
    is_suukaikan,
    is_sancha_hou,
    get_abortive_draw_reason
};