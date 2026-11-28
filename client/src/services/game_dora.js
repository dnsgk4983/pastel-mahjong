import {
    get_tile_order
} from "./tile";

import {
    create_tile_from_index
} from "./game_hand";

export function get_dora_index(indicator) {
    if (!indicator) {
        return null;
    }

    const index = get_tile_order(indicator);

    if (
        !Number.isInteger(index) ||
        index < 0 ||
        index >= 34
    ) {
        return null;
    }

    if (index < 27) {
        const suit_offset =
            Math.floor(index / 9) * 9;

        const number_index =
            index % 9;

        return (
            suit_offset +
            (number_index + 1) % 9
        );
    }

    if (index <= 30) {
        return (
            27 +
            (index - 27 + 1) % 4
        );
    }

    return (
        31 +
        (index - 31 + 1) % 3
    );
}

export function get_dora_tile(indicator) {
    const index = get_dora_index(indicator);

    if (index === null) {
        return null;
    }

    return create_tile_from_index(index);
}

export function get_dora_tiles(indicators = []) {
    return indicators.map(
        (indicator) => get_dora_tile(indicator)
    ).filter(Boolean);
}

export function count_indicator_dora(
    tiles,
    indicators = []
) {
    const dora_indices = indicators.map(
        (indicator) => get_dora_index(indicator)
    ).filter(
        (index) => index !== null
    );

    let count = 0;

    for (const tile of tiles) {
        const tile_index = get_tile_order(tile);

        for (const dora_index of dora_indices) {
            if (tile_index === dora_index) {
                count++;
            }
        }
    }

    return count;
}

export function count_red_dora(tiles) {
    return tiles.filter(
        (tile) =>
            tile.is_red === true &&
            tile.number === 5 &&
            ["man", "pin", "sou"].includes(tile.type)
    ).length;
}

export function get_ura_dora_indicators(game) {
    const indicator_count =
        (game.dora_indicators || []).length;

    if (
        Array.isArray(game.ura_dora_indicators)
    ) {
        return game.ura_dora_indicators.slice(
            0,
            indicator_count
        ).filter(Boolean);
    }

    const dead_wall = game.dead_wall || [];

    const indicators = [];

    for (
        let index = 0;
        index < indicator_count;
        index++
    ) {
        const indicator_index =
            5 + index * 2;

        const indicator =
            dead_wall[indicator_index];

        if (indicator) {
            indicators.push(indicator);
        }
    }

    return indicators;
}

export function get_winning_tiles(
    player,
    winning_tile
) {
    const tiles = [
        ...player.hand
    ];

    if (winning_tile) {
        const already_exists = tiles.some(
            (tile) =>
                winning_tile.id != null &&
                tile.id === winning_tile.id
        );

        if (!already_exists) {
            tiles.push(winning_tile);
        }
    } else if (player.drawn_tile) {
        const already_exists = tiles.some(
            (tile) =>
                player.drawn_tile.id != null &&
                tile.id === player.drawn_tile.id
        );

        if (!already_exists) {
            tiles.push(player.drawn_tile);
        }
    }

    for (const meld of player.melds || []) {
        tiles.push(
            ...meld.tiles
        );
    }

    return tiles;
}

export function calculate_dora(
    game,
    player,
    winning_tile
) {
    if (!game || !player) {
        return {
            dora: 0,
            red_dora: 0,
            ura_dora: 0,
            total: 0,
            dora_indicators: [],
            ura_dora_indicators: [],
            dora_tiles: [],
            ura_dora_tiles: []
        };
    }

    const tiles = get_winning_tiles(
        player,
        winning_tile
    );

    const dora_indicators =
        game.dora_indicators || [];

    const ura_dora_indicators =
        player.is_riichi === true
            ? get_ura_dora_indicators(game)
            : [];

    const dora = count_indicator_dora(
        tiles,
        dora_indicators
    );

    const red_dora = count_red_dora(
        tiles
    );

    const ura_dora = count_indicator_dora(
        tiles,
        ura_dora_indicators
    );

    return {
        dora: dora,
        red_dora: red_dora,
        ura_dora: ura_dora,
        total:
            dora +
            red_dora +
            ura_dora,
        dora_indicators:
            dora_indicators,
        ura_dora_indicators:
            ura_dora_indicators,
        dora_tiles:
            get_dora_tiles(dora_indicators),
        ura_dora_tiles:
            get_dora_tiles(ura_dora_indicators)
    };
}

export function get_dora_yaku(dora_result) {
    const yaku = [];

    if (dora_result.dora > 0) {
        yaku.push({
            id: "dora",
            name: "도라",
            han: dora_result.dora,
            is_bonus: true
        });
    }

    if (dora_result.red_dora > 0) {
        yaku.push({
            id: "red_dora",
            name: "적도라",
            han: dora_result.red_dora,
            is_bonus: true
        });
    }

    if (dora_result.ura_dora > 0) {
        yaku.push({
            id: "ura_dora",
            name: "우라도라",
            han: dora_result.ura_dora,
            is_bonus: true
        });
    }

    return yaku;
}

export function apply_dora(
    game,
    player,
    winning_tile,
    evaluation
) {
    if (!evaluation || !evaluation.valid) {
        return evaluation;
    }

    const dora_result = calculate_dora(
        game,
        player,
        winning_tile
    );

    const base_yaku = (
        evaluation.yaku || []
    ).filter(
        (item) => !item.is_bonus
    );

    if (evaluation.yakuman > 0) {
        return {
            ...evaluation,
            yaku: base_yaku,
            yaku_han: 0,
            dora: dora_result,
            dora_han: 0,
            total_han: 0
        };
    }

    const yaku_han = base_yaku.reduce(
        (total, item) =>
            total + (item.han || 0),
        0
    );

    if (yaku_han <= 0) {
        return {
            ...evaluation,
            valid: false,
            yaku: base_yaku,
            yaku_han: 0,
            dora: dora_result,
            dora_han: 0,
            total_han: 0
        };
    }

    const dora_yaku = get_dora_yaku(
        dora_result
    );

    return {
        ...evaluation,
        yaku: [
            ...base_yaku,
            ...dora_yaku
        ],
        yaku_han: yaku_han,
        dora: dora_result,
        dora_han: dora_result.total,
        total_han:
            yaku_han +
            dora_result.total
    };
}