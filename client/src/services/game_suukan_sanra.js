import {
    settle_abortive_draw
} from "./game_abortive_draw";

const kan_types = [
    "ankan",
    "kakan",
    "daiminkan"
];

export function get_player_kan_count(player) {
    return player.melds.filter(
        (meld) => kan_types.includes(meld.type)
    ).length;
}

export function get_kan_information(game) {
    const player_kan_counts = game.players.map(
        (player) => get_player_kan_count(player)
    );

    const total_kan_count = player_kan_counts.reduce(
        (total, count) => total + count,
        0
    );

    const kan_player_count = player_kan_counts.filter(
        (count) => count > 0
    ).length;

    return {
        total_kan_count: total_kan_count,
        kan_player_count: kan_player_count,
        player_kan_counts: player_kan_counts
    };
}

export function can_suukan_sanra(game) {
    if (
        game.status !== "playing" ||
        game.turn_phase !== "reaction" ||
        game.is_settled ||
        !game.last_discard
    ) {
        return false;
    }

    const information = get_kan_information(game);

    return (
        information.total_kan_count === 4 &&
        information.kan_player_count >= 2
    );
}

export function check_suukan_sanra(game) {
    if (!can_suukan_sanra(game)) {
        return game;
    }

    return settle_abortive_draw(
        game,
        "suukan_sanra"
    );
}

export function can_declare_additional_kan(game) {
    if (
        game.status !== "playing" ||
        game.live_wall.length === 0
    ) {
        return false;
    }

    const information = get_kan_information(game);

    return information.total_kan_count < 4;
}