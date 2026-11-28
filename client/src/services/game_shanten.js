import {
    get_tile_order
} from "./tile";

function create_counts(tiles) {
    const counts = Array(34).fill(0);

    for (const tile of tiles) {
        const index = get_tile_order(tile);

        if (index >= 0 && index < 34) {
            counts[index] += 1;
        }
    }

    return counts;
}

function calculate_standard_shanten(
    counts,
    meld_count
) {
    let minimum = 8;

    function search(
        index,
        completed,
        incomplete,
        pair
    ) {
        while (
            index < 34 &&
            counts[index] === 0
        ) {
            index += 1;
        }

        if (completed > 4) {
            return;
        }

        if (index === 34) {
            const usable_incomplete = Math.min(
                incomplete,
                4 - completed
            );

            minimum = Math.min(
                minimum,
                8 -
                    completed * 2 -
                    usable_incomplete -
                    pair
            );

            return;
        }

        if (counts[index] >= 3) {
            counts[index] -= 3;

            search(
                index,
                completed + 1,
                incomplete,
                pair
            );

            counts[index] += 3;
        }

        if (
            index < 27 &&
            index % 9 <= 6 &&
            counts[index + 1] > 0 &&
            counts[index + 2] > 0
        ) {
            counts[index] -= 1;
            counts[index + 1] -= 1;
            counts[index + 2] -= 1;

            search(
                index,
                completed + 1,
                incomplete,
                pair
            );

            counts[index] += 1;
            counts[index + 1] += 1;
            counts[index + 2] += 1;
        }

        if (counts[index] >= 2) {
            counts[index] -= 2;

            if (pair === 0) {
                search(
                    index,
                    completed,
                    incomplete,
                    1
                );
            }

            search(
                index,
                completed,
                incomplete + 1,
                pair
            );

            counts[index] += 2;
        }

        if (
            index < 27 &&
            index % 9 <= 7 &&
            counts[index + 1] > 0
        ) {
            counts[index] -= 1;
            counts[index + 1] -= 1;

            search(
                index,
                completed,
                incomplete + 1,
                pair
            );

            counts[index] += 1;
            counts[index + 1] += 1;
        }

        if (
            index < 27 &&
            index % 9 <= 6 &&
            counts[index + 2] > 0
        ) {
            counts[index] -= 1;
            counts[index + 2] -= 1;

            search(
                index,
                completed,
                incomplete + 1,
                pair
            );

            counts[index] += 1;
            counts[index + 2] += 1;
        }

        counts[index] -= 1;

        search(
            index,
            completed,
            incomplete,
            pair
        );

        counts[index] += 1;
    }

    search(
        0,
        meld_count,
        0,
        0
    );

    return minimum;
}

function calculate_seven_pairs_shanten(counts) {
    const pair_count = counts.filter(
        (count) => count >= 2
    ).length;

    const unique_count = counts.filter(
        (count) => count > 0
    ).length;

    return (
        6 -
        pair_count +
        Math.max(0, 7 - unique_count)
    );
}

function calculate_thirteen_orphans_shanten(counts) {
    const required_indices = [
        0,
        8,
        9,
        17,
        18,
        26,
        27,
        28,
        29,
        30,
        31,
        32,
        33
    ];

    let unique_count = 0;
    let has_pair = false;

    for (const index of required_indices) {
        if (counts[index] > 0) {
            unique_count += 1;
        }

        if (counts[index] >= 2) {
            has_pair = true;
        }
    }

    return (
        13 -
        unique_count -
        Number(has_pair)
    );
}

export function get_shanten_information(
    tiles,
    melds = []
) {
    const counts = create_counts(tiles);

    const standard = calculate_standard_shanten(
        [...counts],
        melds.length
    );

    const seven_pairs = melds.length === 0
        ? calculate_seven_pairs_shanten(counts)
        : Infinity;

    const thirteen_orphans = melds.length === 0
        ? calculate_thirteen_orphans_shanten(counts)
        : Infinity;

    const shanten = Math.min(
        standard,
        seven_pairs,
        thirteen_orphans
    );

    return {
        shanten: shanten,
        standard: standard,
        seven_pairs: seven_pairs,
        thirteen_orphans: thirteen_orphans,
        is_tenpai: shanten === 0,
        is_agari: shanten === -1
    };
}

export function calculate_shanten(
    tiles,
    melds = []
) {
    return get_shanten_information(
        tiles,
        melds
    ).shanten;
}

export function get_player_shanten(player) {
    const tiles = [
        ...player.hand
    ];

    if (player.drawn_tile) {
        tiles.push(player.drawn_tile);
    }

    return calculate_shanten(
        tiles,
        player.melds
    );
}