const suited_types = [
    "man",
    "pin",
    "sou"
];

function is_same_tile(first, second) {
    return (
        first.type === second.type &&
        first.number === second.number
    );
}

function get_combinations(tiles, count) {
    const combinations = [];

    function search(start_index, selected) {
        if (selected.length === count) {
            combinations.push([...selected]);

            return;
        }

        for (
            let index = start_index;
            index < tiles.length;
            index++
        ) {
            search(
                index + 1,
                [...selected, tiles[index]]
            );
        }
    }

    search(0, []);

    return combinations;
}

function create_candidate(type, tiles, target = null) {
    return {
        type: type,
        tile_ids: tiles.map((tile) => tile.id),
        tiles: target
            ? [...tiles, target]
            : [...tiles],
        target: target
    };
}

export function get_chi_candidates(
    player,
    target
) {
    if (
        !target ||
        player.is_riichi ||
        !suited_types.includes(target.type)
    ) {
        return [];
    }

    const candidates = [];

    const patterns = [
        [
            target.number - 2,
            target.number - 1
        ],
        [
            target.number - 1,
            target.number + 1
        ],
        [
            target.number + 1,
            target.number + 2
        ]
    ];

    for (const pattern of patterns) {
        const [first_number, second_number] = pattern;

        if (
            first_number < 1 ||
            second_number > 9
        ) {
            continue;
        }

        const first_tiles = player.hand.filter(
            (tile) =>
                tile.type === target.type &&
                tile.number === first_number
        );

        const second_tiles = player.hand.filter(
            (tile) =>
                tile.type === target.type &&
                tile.number === second_number
        );

        for (const first_tile of first_tiles) {
            for (const second_tile of second_tiles) {
                candidates.push(
                    create_candidate(
                        "chi",
                        [
                            first_tile,
                            second_tile
                        ],
                        target
                    )
                );
            }
        }
    }

    return candidates;
}

export function get_pon_candidates(
    player,
    target
) {
    if (!target || player.is_riichi) {
        return [];
    }

    const matching_tiles = player.hand.filter(
        (tile) => is_same_tile(tile, target)
    );

    return get_combinations(
        matching_tiles,
        2
    ).map((tiles) => {
        return create_candidate(
            "pon",
            tiles,
            target
        );
    });
}

export function get_daiminkan_candidates(
    player,
    target
) {
    if (!target || player.is_riichi) {
        return [];
    }

    const matching_tiles = player.hand.filter(
        (tile) => is_same_tile(tile, target)
    );

    return get_combinations(
        matching_tiles,
        3
    ).map((tiles) => {
        return create_candidate(
            "daiminkan",
            tiles,
            target
        );
    });
}

export function get_ankan_candidates(player) {
    if (player.is_riichi) {
        return [];
    }

    const tiles = [
        ...player.hand
    ];

    if (player.drawn_tile) {
        tiles.push(player.drawn_tile);
    }

    const groups = new Map();

    for (const tile of tiles) {
        const key =
            `${tile.type}_${tile.number}`;

        if (!groups.has(key)) {
            groups.set(key, []);
        }

        groups.get(key).push(tile);
    }

    const candidates = [];

    for (const group of groups.values()) {
        if (group.length === 4) {
            candidates.push(
                create_candidate(
                    "ankan",
                    group
                )
            );
        }
    }

    return candidates;
}

export function get_kakan_candidates(player) {
    if (player.is_riichi) {
        return [];
    }

    const tiles = [
        ...player.hand
    ];

    if (player.drawn_tile) {
        tiles.push(player.drawn_tile);
    }

    const candidates = [];

    const melds = player.melds || [];

    melds.forEach((meld, meld_index) => {
        if (meld.type !== "pon") {
            return;
        }

        const matching_tiles = tiles.filter(
            (tile) =>
                is_same_tile(
                    tile,
                    meld.tiles[0]
                )
        );

        for (const tile of matching_tiles) {
            candidates.push({
                type: "kakan",
                tile_ids: [tile.id],
                tiles: [
                    ...meld.tiles,
                    tile
                ],
                meld_index: meld_index
            });
        }
    });

    return candidates;
}

export function get_game_actions(
    game,
    player_index = 0
) {
    const actions = {
        chi: [],
        pon: [],
        daiminkan: [],
        ankan: [],
        kakan: [],
        riichi: [],
        ron: [],
        tsumo: []
    };

    if (game.status !== "playing") {
        return actions;
    }

    const player = game.players[player_index];

    if (!player) {
        return actions;
    }

    const can_kan =
        game.live_wall.length > 0 &&
        (game.kan_count ?? 0) < 4;

    if (
        game.turn_phase === "discard" &&
        game.current_player_index === player_index
    ) {
        if (can_kan && player.drawn_tile) {
            actions.ankan =
                get_ankan_candidates(player);

            actions.kakan =
                get_kakan_candidates(player);
        }

        return actions;
    }

    if (
        game.turn_phase !== "reaction" ||
        !game.last_discard ||
        game.last_discard.player_index === player_index ||
        game.live_wall.length === 0
    ) {
        return actions;
    }

    const target = game.last_discard.tile;

    const next_player_index =
        (game.last_discard.player_index + 1) % 4;

    if (next_player_index === player_index) {
        actions.chi =
            get_chi_candidates(
                player,
                target
            );
    }

    actions.pon =
        get_pon_candidates(
            player,
            target
        );

    if (can_kan) {
        actions.daiminkan =
            get_daiminkan_candidates(
                player,
                target
            );
    }

    return actions;
}