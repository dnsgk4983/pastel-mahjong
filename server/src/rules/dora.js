const {
    get_tile_index,
    create_tile_from_index
} = require("./hand");

function get_dora_index(indicator) {
    const index = get_tile_index(indicator);

    if (index < 27) {
        const suit_offset = Math.floor(index / 9) * 9;

        return suit_offset + (index % 9 + 1) % 9;
    }

    if (index <= 30) {
        return 27 + (index - 27 + 1) % 4;
    }

    return 31 + (index - 31 + 1) % 3;
}

function get_dora_tile(indicator) {
    return create_tile_from_index(
        get_dora_index(indicator)
    );
}

function count_indicator_dora(tiles, indicators) {
    let count = 0;

    for (const indicator of indicators) {
        const dora_index = get_dora_index(indicator);

        for (const tile of tiles) {
            if (get_tile_index(tile) === dora_index) {
                count += 1;
            }
        }
    }

    return count;
}

function count_red_dora(tiles) {
    return tiles.filter(
        (tile) => tile.is_red === true
    ).length;
}

function calculate_dora(game, player, winning_tile) {
    const tiles = [
        ...player.hand,
        winning_tile,
        ...player.melds.flatMap(
            (meld) => meld.tiles
        )
    ];

    const dora = count_indicator_dora(
        tiles,
        game.dora_indicators
    );

    const red_dora = count_red_dora(tiles);

    const ura_dora = player.is_riichi
        ? count_indicator_dora(
            tiles,
            game.ura_dora_indicators
        )
        : 0;

    return {
        dora: dora,
        red_dora: red_dora,
        ura_dora: ura_dora,
        total: dora + red_dora + ura_dora
    };
}

module.exports = {
    get_dora_index,
    get_dora_tile,
    count_indicator_dora,
    count_red_dora,
    calculate_dora
};