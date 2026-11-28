import {
    settle_abortive_draw
} from "./game_abortive_draw";

const wind_types = [
    "east",
    "south",
    "west",
    "north"
];

export function can_suufon_renda(game) {
    if (
        game.status !== "playing" ||
        game.turn_phase !== "reaction" ||
        game.has_called ||
        game.turn_number !== 4 ||
        game.players.length !== 4
    ) {
        return false;
    }

    const first_discards = [];

    for (const player of game.players) {
        if (
            player.discards.length !== 1 ||
            player.melds.length > 0
        ) {
            return false;
        }

        const discard = player.discards[0];

        if (
            !discard.tile ||
            discard.is_called ||
            !wind_types.includes(discard.tile.type)
        ) {
            return false;
        }

        first_discards.push(discard.tile.type);
    }

    return first_discards.every(
        (wind) => wind === first_discards[0]
    );
}

export function check_suufon_renda(game) {
    if (!can_suufon_renda(game)) {
        return game;
    }

    return settle_abortive_draw(
        game,
        "suufon_renda"
    );
}