import {
    settle_abortive_draw
} from "./game_abortive_draw";

export function can_suucha_riichi(game) {
    if (
        game.status !== "playing" ||
        game.turn_phase !== "reaction" ||
        game.is_settled ||
        game.pending_riichi ||
        game.players.length !== 4
    ) {
        return false;
    }

    return game.players.every(
        (player) => player.is_riichi === true
    );
}

export function check_suucha_riichi(game) {
    if (!can_suucha_riichi(game)) {
        return game;
    }

    return settle_abortive_draw(
        game,
        "suucha_riichi"
    );
}