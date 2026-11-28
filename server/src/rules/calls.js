const { get_tile_index } = require("./hand");

function get_reaction_player(game, player_id) {
    if (game.status !== "playing") {
        return null;
    }

    if (game.turn_phase !== "reaction") {
        return null;
    }

    if (game.last_discard === null) {
        return null;
    }

    const player = game.players.find(
        (item) => item.id === player_id
    );

    if (!player) {
        return null;
    }

    if (player.id === game.last_discard.player_id) {
        return null;
    }

    if (player.is_riichi) {
        return null;
    }

    if (game.live_wall.length === 0) {
        return null;
    }

    return player;
}

function get_matching_tiles(hand, target_tile) {
    const target_index = get_tile_index(target_tile);

    return hand.filter(
        (tile) => get_tile_index(tile) === target_index
    );
}

function get_combinations(tiles, count) {
    const combinations = [];

    function search(start_index, selected_tiles) {
        if (selected_tiles.length === count) {
            combinations.push([...selected_tiles]);

            return;
        }

        for (
            let index = start_index;
            index < tiles.length;
            index++
        ) {
            selected_tiles.push(tiles[index]);

            search(
                index + 1,
                selected_tiles
            );

            selected_tiles.pop();
        }
    }

    search(0, []);

    return combinations;
}

function get_chi_candidates(game, player_id) {
    const player = get_reaction_player(
        game,
        player_id
    );

    if (!player) {
        return [];
    }

    const player_index = game.players.indexOf(player);

    const next_player_index =
        (game.last_discard.player_index + 1) % 4;

    if (player_index !== next_player_index) {
        return [];
    }

    const target_tile = game.last_discard.tile;

    if (!["man", "pin", "sou"].includes(target_tile.type)) {
        return [];
    }

    const number = target_tile.number;

    const patterns = [
        [number - 2, number - 1],
        [number - 1, number + 1],
        [number + 1, number + 2]
    ];

    const candidates = [];

    for (const pattern of patterns) {
        const [first_number, second_number] = pattern;

        if (first_number < 1 || second_number > 9) {
            continue;
        }

        const first_tiles = player.hand.filter(
            (tile) =>
                tile.type === target_tile.type &&
                tile.number === first_number
        );

        const second_tiles = player.hand.filter(
            (tile) =>
                tile.type === target_tile.type &&
                tile.number === second_number
        );

        for (const first_tile of first_tiles) {
            for (const second_tile of second_tiles) {
                candidates.push({
                    type: "chi",
                    tile_ids: [
                        first_tile.id,
                        second_tile.id
                    ],
                    tiles: [
                        first_tile,
                        second_tile,
                        target_tile
                    ]
                });
            }
        }
    }

    return candidates;
}

function get_pon_candidates(game, player_id) {
    const player = get_reaction_player(
        game,
        player_id
    );

    if (!player) {
        return [];
    }

    const target_tile = game.last_discard.tile;

    const matching_tiles = get_matching_tiles(
        player.hand,
        target_tile
    );

    return get_combinations(
        matching_tiles,
        2
    ).map((tiles) => ({
        type: "pon",
        tile_ids: tiles.map((tile) => tile.id),
        tiles: [
            ...tiles,
            target_tile
        ]
    }));
}

function get_daiminkan_candidates(game, player_id) {
    const player = get_reaction_player(
        game,
        player_id
    );

    if (!player || game.kan_count >= 4) {
        return [];
    }

    const target_tile = game.last_discard.tile;

    const matching_tiles = get_matching_tiles(
        player.hand,
        target_tile
    );

    return get_combinations(
        matching_tiles,
        3
    ).map((tiles) => ({
        type: "daiminkan",
        tile_ids: tiles.map((tile) => tile.id),
        tiles: [
            ...tiles,
            target_tile
        ]
    }));
}

function get_self_kan_player(game, player_id) {
    if (game.status !== "playing") {
        return null;
    }

    if (game.turn_phase !== "discard") {
        return null;
    }

    if (game.kan_count >= 4) {
        return null;
    }

    if (game.live_wall.length === 0) {
        return null;
    }

    const player = game.players[game.current_player_index];

    if (player.id !== player_id) {
        return null;
    }

    if (player.drawn_tile === null) {
        return null;
    }

    return player;
}

function get_ankan_candidates(game, player_id) {
    const player = get_self_kan_player(
        game,
        player_id
    );

    if (!player || player.is_riichi) {
        return [];
    }

    const tiles = [
        ...player.hand,
        player.drawn_tile
    ];

    const groups = new Map();

    for (const tile of tiles) {
        const index = get_tile_index(tile);

        if (!groups.has(index)) {
            groups.set(index, []);
        }

        groups.get(index).push(tile);
    }

    const candidates = [];

    for (const group of groups.values()) {
        if (group.length !== 4) {
            continue;
        }

        candidates.push({
            type: "ankan",
            tile_ids: group.map((tile) => tile.id),
            tiles: group
        });
    }

    return candidates;
}

function get_kakan_candidates(game, player_id) {
    const player = get_self_kan_player(
        game,
        player_id
    );

    if (!player || player.is_riichi) {
        return [];
    }

    const tiles = [
        ...player.hand,
        player.drawn_tile
    ];

    const candidates = [];

    player.melds.forEach((meld, meld_index) => {
        if (meld.type !== "pon") {
            return;
        }

        const matching_tiles = get_matching_tiles(
            tiles,
            meld.tiles[0]
        );

        for (const tile of matching_tiles) {
            candidates.push({
                type: "kakan",
                meld_index: meld_index,
                tile_ids: [tile.id],
                tiles: [
                    ...meld.tiles,
                    tile
                ]
            });
        }
    });

    return candidates;
}

function get_call_candidates(game, player_id) {
    return {
        chi: get_chi_candidates(game, player_id),
        pon: get_pon_candidates(game, player_id),
        daiminkan: get_daiminkan_candidates(game, player_id),
        ankan: get_ankan_candidates(game, player_id),
        kakan: get_kakan_candidates(game, player_id)
    };
}

module.exports = {
    get_chi_candidates,
    get_pon_candidates,
    get_daiminkan_candidates,
    get_ankan_candidates,
    get_kakan_candidates,
    get_call_candidates
};