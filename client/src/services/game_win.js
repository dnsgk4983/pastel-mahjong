import {
    is_closed_hand
} from "./game_hand";

import {
    is_furiten
} from "./game_furiten";

import {
    get_tile_order
} from "./tile";

import {
    get_winning_patterns
} from "./game_decomposition";

import {
    evaluate_advanced_yaku
} from "./game_advanced_yaku";

const suit_types = [
    "man",
    "pin",
    "sou"
];

const dragon_types = [
    "white",
    "green",
    "red"
];

const wind_types = [
    "east",
    "south",
    "west",
    "north"
];

function is_honor(tile) {
    return !suit_types.includes(tile.type);
}

function is_terminal(tile) {
    return (
        !is_honor(tile) &&
        (
            tile.number === 1 ||
            tile.number === 9
        )
    );
}

function is_simple(tile) {
    return (
        !is_honor(tile) &&
        !is_terminal(tile)
    );
}

function create_yaku(id, name, han) {
    return {
        id: id,
        name: name,
        han: han
    };
}

function create_yakuman(id, name, count = 1) {
    return {
        id: id,
        name: name,
        han: 0,
        yakuman: count
    };
}

function create_empty_evaluation() {
    return {
        valid: false,
        yaku: [],
        han: 0,
        yakuman: 0,
        pattern: null,
        evaluations: []
    };
}

function get_all_tiles(player, winning_tile) {
    return [
        ...player.hand,
        winning_tile,
        ...(player.melds || []).flatMap(
            (meld) => meld.tiles
        )
    ];
}

function count_tile_type(tiles, type) {
    return tiles.filter(
        (tile) => tile.type === type
    ).length;
}

function remove_duplicate_yaku(yaku) {
    const unique_yaku = new Map();

    for (const item of yaku) {
        const previous = unique_yaku.get(
            item.id
        );

        if (!previous) {
            unique_yaku.set(
                item.id,
                item
            );

            continue;
        }

        const previous_value =
            previous.yakuman || previous.han;

        const current_value =
            item.yakuman || item.han;

        if (current_value > previous_value) {
            unique_yaku.set(
                item.id,
                item
            );
        }
    }

    return [...unique_yaku.values()];
}

function evaluate_chuuren(
    player,
    winning_tile
) {
    if (
        !is_closed_hand(player) ||
        (player.melds || []).length > 0
    ) {
        return null;
    }

    const tiles = [
        ...player.hand,
        winning_tile
    ];

    if (tiles.length !== 14) {
        return null;
    }

    if (tiles.some(is_honor)) {
        return null;
    }

    const suit = tiles[0].type;

    if (
        !tiles.every(
            (tile) => tile.type === suit
        )
    ) {
        return null;
    }

    const required_counts = [
        3, 1, 1, 1, 1, 1, 1, 1, 3
    ];

    const counts = Array(9).fill(0);

    for (const tile of tiles) {
        counts[tile.number - 1]++;
    }

    const is_chuuren = required_counts.every(
        (count, index) =>
            counts[index] >= count
    );

    if (!is_chuuren) {
        return null;
    }

    const original_counts = Array(9).fill(0);

    for (const tile of player.hand) {
        original_counts[tile.number - 1]++;
    }

    const is_pure_chuuren =
        required_counts.every(
            (count, index) =>
                original_counts[index] === count
        );

    return create_yakuman(
        "chuuren",
        is_pure_chuuren
            ? "순정 구련보등"
            : "구련보등",
        is_pure_chuuren ? 2 : 1
    );
}

function evaluate_base_yakuman(
    game,
    player,
    winning_tile,
    pattern,
    win_type
) {
    const tiles = get_all_tiles(
        player,
        winning_tile
    );

    const yaku = [];

    if (
        pattern.type === "thirteen_orphans"
    ) {
        yaku.push(
            create_yakuman(
                "kokushi",
                pattern.is_thirteen_wait
                    ? "국사무쌍 13면 대기"
                    : "국사무쌍",
                pattern.is_thirteen_wait ? 2 : 1
            )
        );
    }

    if (
        dragon_types.every(
            (type) =>
                count_tile_type(
                    tiles,
                    type
                ) >= 3
        )
    ) {
        yaku.push(
            create_yakuman(
                "daisangen",
                "대삼원"
            )
        );
    }

    if (tiles.every(is_honor)) {
        yaku.push(
            create_yakuman(
                "tsuuiisou",
                "자일색"
            )
        );
    }

    if (tiles.every(is_terminal)) {
        yaku.push(
            create_yakuman(
                "chinroutou",
                "청노두"
            )
        );
    }

    const green_indices = new Set([
        19,
        20,
        21,
        23,
        25,
        32
    ]);

    if (
        tiles.every(
            (tile) =>
                green_indices.has(
                    get_tile_order(tile)
                )
        )
    ) {
        yaku.push(
            create_yakuman(
                "ryuuiisou",
                "녹일색"
            )
        );
    }

    const wind_counts = wind_types.map(
        (type) =>
            count_tile_type(
                tiles,
                type
            )
    );

    const wind_triplet_count =
        wind_counts.filter(
            (count) => count >= 3
        ).length;

    if (wind_triplet_count === 4) {
        yaku.push(
            create_yakuman(
                "daisuushii",
                "대사희",
                2
            )
        );
    } else if (
        wind_triplet_count === 3 &&
        wind_counts.includes(2)
    ) {
        yaku.push(
            create_yakuman(
                "shousuushii",
                "소사희"
            )
        );
    }

    const chuuren = evaluate_chuuren(
        player,
        winning_tile
    );

    if (chuuren) {
        yaku.push(chuuren);
    }

    if (win_type === "tsumo") {
        if (
            player.seat_wind === "east" &&
            player.is_tenhou === true
        ) {
            yaku.push(
                create_yakuman(
                    "tenhou",
                    "천화"
                )
            );
        }

        if (
            player.seat_wind !== "east" &&
            player.is_chiihou === true
        ) {
            yaku.push(
                create_yakuman(
                    "chiihou",
                    "지화"
                )
            );
        }
    }

    return yaku;
}

function evaluate_base_yaku(
    game,
    player,
    winning_tile,
    pattern,
    win_type
) {
    const tiles = get_all_tiles(
        player,
        winning_tile
    );

    const is_closed = is_closed_hand(player);

    const yaku = [];

    if (
        player.is_riichi &&
        is_closed
    ) {
        if (player.is_double_riichi) {
            yaku.push(
                create_yaku(
                    "double_riichi",
                    "더블 리치",
                    2
                )
            );
        } else {
            yaku.push(
                create_yaku(
                    "riichi",
                    "리치",
                    1
                )
            );
        }

        if (player.is_ippatsu) {
            yaku.push(
                create_yaku(
                    "ippatsu",
                    "일발",
                    1
                )
            );
        }
    }

    if (
        win_type === "tsumo" &&
        is_closed
    ) {
        yaku.push(
            create_yaku(
                "menzen_tsumo",
                "멘젠쯔모",
                1
            )
        );
    }

    if (tiles.every(is_simple)) {
        yaku.push(
            create_yaku(
                "tanyao",
                "탕야오",
                1
            )
        );
    }

    const dragon_names = {
        white: "백",
        green: "발",
        red: "중"
    };

    for (const type of dragon_types) {
        if (
            count_tile_type(
                tiles,
                type
            ) >= 3
        ) {
            yaku.push(
                create_yaku(
                    `yakuhai_${type}`,
                    `역패 ${dragon_names[type]}`,
                    1
                )
            );
        }
    }

    if (
        count_tile_type(
            tiles,
            player.seat_wind
        ) >= 3
    ) {
        yaku.push(
            create_yaku(
                "seat_wind",
                "자풍패",
                1
            )
        );
    }

    if (
        count_tile_type(
            tiles,
            game.round_wind
        ) >= 3
    ) {
        yaku.push(
            create_yaku(
                "round_wind",
                "장풍패",
                1
            )
        );
    }

    if (pattern.type === "seven_pairs") {
        yaku.push(
            create_yaku(
                "chiitoitsu",
                "치또이츠",
                2
            )
        );
    }

    if (
        tiles.every(
            (tile) =>
                is_terminal(tile) ||
                is_honor(tile)
        )
    ) {
        yaku.push(
            create_yaku(
                "honroutou",
                "혼노두",
                2
            )
        );
    }

    const used_suits = new Set(
        tiles.filter(
            (tile) => !is_honor(tile)
        ).map(
            (tile) => tile.type
        )
    );

    const has_honor = tiles.some(is_honor);

    if (used_suits.size === 1) {
        if (has_honor) {
            yaku.push(
                create_yaku(
                    "honitsu",
                    "혼일색",
                    is_closed ? 3 : 2
                )
            );
        } else {
            yaku.push(
                create_yaku(
                    "chinitsu",
                    "청일색",
                    is_closed ? 6 : 5
                )
            );
        }
    }

    if (
        win_type === "tsumo" &&
        player.is_rinshan
    ) {
        yaku.push(
            create_yaku(
                "rinshan",
                "영상개화",
                1
            )
        );
    }

    if (
        win_type === "tsumo" &&
        game.live_wall.length === 0 &&
        !player.is_rinshan
    ) {
        yaku.push(
            create_yaku(
                "haitei",
                "해저로월",
                1
            )
        );
    }

    if (
        win_type === "ron" &&
        game.last_discard?.is_houtei === true
    ) {
        yaku.push(
            create_yaku(
                "houtei",
                "하저로어",
                1
            )
        );
    }

    if (
        win_type === "ron" &&
        game.last_discard?.is_chankan === true
    ) {
        yaku.push(
            create_yaku(
                "chankan",
                "창깡",
                1
            )
        );
    }

    return yaku;
}

function evaluate_pattern(
    game,
    player,
    winning_tile,
    pattern,
    win_type
) {
    const base_yakuman =
        evaluate_base_yakuman(
            game,
            player,
            winning_tile,
            pattern,
            win_type
        );

    const advanced =
        evaluate_advanced_yaku(
            game,
            player,
            pattern
        );

    const yakuman_yaku =
        remove_duplicate_yaku([
            ...base_yakuman,
            ...advanced.yaku.filter(
                (item) => item.yakuman > 0
            )
        ]);

    if (yakuman_yaku.length > 0) {
        return {
            valid: true,
            pattern: pattern,
            yaku: yakuman_yaku,
            han: 0,
            yakuman: yakuman_yaku.reduce(
                (total, item) =>
                    total + item.yakuman,
                0
            )
        };
    }

    const base_yaku = evaluate_base_yaku(
        game,
        player,
        winning_tile,
        pattern,
        win_type
    );

    const combined_yaku =
        remove_duplicate_yaku([
            ...base_yaku,
            ...advanced.yaku
        ]);

    const han = combined_yaku.reduce(
        (total, item) =>
            total + item.han,
        0
    );

    return {
        valid: han > 0,
        pattern: pattern,
        yaku: combined_yaku,
        han: han,
        yakuman: 0
    };
}

function compare_evaluations(first, second) {
    if (first.yakuman !== second.yakuman) {
        return second.yakuman - first.yakuman;
    }

    if (first.han !== second.han) {
        return second.han - first.han;
    }

    return 0;
}

export function evaluate_yaku(
    game,
    player_index,
    winning_tile,
    win_type
) {
    const player = game.players[player_index];

    if (
        !player ||
        !winning_tile ||
        !["ron", "tsumo"].includes(win_type)
    ) {
        return create_empty_evaluation();
    }

    const patterns = get_winning_patterns(
        player.hand,
        winning_tile,
        player.melds || [],
        win_type
    );

    if (patterns.length === 0) {
        return create_empty_evaluation();
    }

    const evaluations = patterns.map(
        (pattern) =>
            evaluate_pattern(
                game,
                player,
                winning_tile,
                pattern,
                win_type
            )
    ).filter(
        (evaluation) => evaluation.valid
    ).sort(
        compare_evaluations
    );

    if (evaluations.length === 0) {
        return create_empty_evaluation();
    }

    return {
        ...evaluations[0],
        evaluations: evaluations
    };
}

export function get_ron_candidate(
    game,
    player_index = 0
) {
    if (
        game.status !== "playing" ||
        game.turn_phase !== "reaction" ||
        !game.last_discard ||
        game.last_discard.player_index === player_index
    ) {
        return null;
    }

    const player = game.players[player_index];

    if (
        !player ||
        is_furiten(player)
    ) {
        return null;
    }

    const winning_tile =
        game.last_discard.tile;

    const evaluation = evaluate_yaku(
        game,
        player_index,
        winning_tile,
        "ron"
    );

    if (!evaluation.valid) {
        return null;
    }

    return {
        type: "ron",
        player_index: player_index,
        player_id: player.id,
        from_player_index:
            game.last_discard.player_index,
        from_player_id:
            game.last_discard.player_id,
        winning_tile: winning_tile,
        tile_ids: [winning_tile.id],
        tiles: [winning_tile],
        evaluation: evaluation
    };
}

export function get_tsumo_candidate(
    game,
    player_index = 0
) {
    if (
        game.status !== "playing" ||
        game.turn_phase !== "discard" ||
        game.current_player_index !== player_index
    ) {
        return null;
    }

    const player = game.players[player_index];

    if (
        !player ||
        !player.drawn_tile
    ) {
        return null;
    }

    const winning_tile =
        player.drawn_tile;

    const evaluation = evaluate_yaku(
        game,
        player_index,
        winning_tile,
        "tsumo"
    );

    if (!evaluation.valid) {
        return null;
    }

    return {
        type: "tsumo",
        player_index: player_index,
        player_id: player.id,
        winning_tile: winning_tile,
        tile_ids: [winning_tile.id],
        tiles: [winning_tile],
        evaluation: evaluation
    };
}

export function can_ron(
    game,
    player_index = 0
) {
    return Boolean(
        get_ron_candidate(
            game,
            player_index
        )
    );
}

export function can_tsumo(
    game,
    player_index = 0
) {
    return Boolean(
        get_tsumo_candidate(
            game,
            player_index
        )
    );
}

export function get_win_actions(
    game,
    player_index = 0
) {
    const ron = get_ron_candidate(
        game,
        player_index
    );

    const tsumo = get_tsumo_candidate(
        game,
        player_index
    );

    return {
        ron: ron ? [ron] : [],
        tsumo: tsumo ? [tsumo] : []
    };
}

export function get_ron_candidates(game) {
    return game.players.map(
        (_, player_index) =>
            get_ron_candidate(
                game,
                player_index
            )
    ).filter(Boolean).sort(
        (first, second) => {
            const source_index =
                game.last_discard.player_index;

            const first_distance =
                (
                    first.player_index -
                    source_index +
                    4
                ) % 4;

            const second_distance =
                (
                    second.player_index -
                    source_index +
                    4
                ) % 4;

            return first_distance - second_distance;
        }
    );
}