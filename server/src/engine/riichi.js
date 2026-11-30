const {
    get_riichi_candidates
} = require("../rules/riichi");

const {
    discard_tile
} = require("./turn");

function declare_riichi(game, player_id, tile_id) {
    const candidates = get_riichi_candidates(
        game,
        player_id
    );

    const candidate = candidates.find(
        (item) => item.tile_id === tile_id
    );

    if (!candidate) {
        throw new Error("리치를 선언할 수 없는 패입니다.");
    }

    const player = game.players.find((item) => item.id === player_id);
    const is_double_riichi = player.discards.length === 0 && game.players.every((item) => item.melds.length === 0);

    const discard = discard_tile(
        game,
        player_id,
        tile_id
    );

    discard.is_riichi_declaration = true;

    game.last_discard.is_riichi_declaration = true;

    game.pending_riichi = {
        player_id: player_id,
        tile_id: tile_id,
        waiting_tiles: candidate.waiting_tiles,
        is_double_riichi: is_double_riichi
    };

    return discard;
}

function confirm_riichi(game) {
    if (!game.pending_riichi) {
        return null;
    }

    if (game.turn_phase !== "reaction") {
        throw new Error("리치를 확정할 수 없는 단계입니다.");
    }

    const player = game.players.find(
        (item) => item.id === game.pending_riichi.player_id
    );

    player.score -= 1000;

    player.is_riichi = true;
    player.is_double_riichi = game.pending_riichi.is_double_riichi === true;

    player.is_ippatsu = true;

    player.riichi_waiting_tiles =
        game.pending_riichi.waiting_tiles;

    game.riichi_sticks += 1;

    game.pending_riichi = null;

    return player;
}

function cancel_riichi(game) {
    game.pending_riichi = null;
}

module.exports = {
    declare_riichi,
    confirm_riichi,
    cancel_riichi
};