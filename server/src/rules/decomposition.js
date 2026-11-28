const {
    get_tile_index,
    create_tile_counts,
    get_agari_types
} = require("./hand");

function normalize_meld(meld) {
    const indices = meld.tiles
        .map(get_tile_index)
        .sort((a, b) => a - b);

    return {
        type: meld.type === "chi"
            ? "sequence"
            : indices.length === 4
                ? "quad"
                : "triplet",
        indices: indices,
        is_open: meld.type !== "ankan",
        is_fixed: true
    };
}

function search_groups(counts, remaining, groups, results) {
    const index = counts.findIndex(
        (count) => count > 0
    );

    if (index === -1) {
        if (remaining === 0) {
            results.push([...groups]);
        }

        return;
    }

    if (remaining <= 0) {
        return;
    }

    if (counts[index] >= 3) {
        counts[index] -= 3;

        groups.push({
            type: "triplet",
            indices: [index, index, index],
            is_open: false,
            is_fixed: false
        });

        search_groups(
            counts,
            remaining - 1,
            groups,
            results
        );

        groups.pop();

        counts[index] += 3;
    }

    const can_sequence =
        index < 27 &&
        index % 9 <= 6 &&
        counts[index + 1] > 0 &&
        counts[index + 2] > 0;

    if (can_sequence) {
        counts[index] -= 1;
        counts[index + 1] -= 1;
        counts[index + 2] -= 1;

        groups.push({
            type: "sequence",
            indices: [
                index,
                index + 1,
                index + 2
            ],
            is_open: false,
            is_fixed: false
        });

        search_groups(
            counts,
            remaining - 1,
            groups,
            results
        );

        groups.pop();

        counts[index] += 1;
        counts[index + 1] += 1;
        counts[index + 2] += 1;
    }
}

function get_wait_type(group, winning_index) {
    if (group.type === "triplet") {
        return "shanpon";
    }

    const start = group.indices[0];

    const position = winning_index - start;

    if (position === 1) {
        return "kanchan";
    }

    if (
        start % 9 === 0 &&
        position === 2
    ) {
        return "penchan";
    }

    if (
        start % 9 === 6 &&
        position === 0
    ) {
        return "penchan";
    }

    return "ryanmen";
}

function get_winning_patterns(
    hand,
    winning_tile,
    melds = [],
    win_type = "ron"
) {
    const tiles = [
        ...hand,
        winning_tile
    ];

    const agari_types = get_agari_types(
        tiles,
        melds
    );

    if (agari_types.length === 0) {
        return [];
    }

    const counts = create_tile_counts(tiles);

    const winning_index = get_tile_index(
        winning_tile
    );

    const patterns = [];

    if (agari_types.includes("seven_pairs")) {
        patterns.push({
            type: "seven_pairs",
            pair_indices: counts
                .map((count, index) => ({
                    count: count,
                    index: index
                }))
                .filter((item) => item.count === 2)
                .map((item) => item.index),
            groups: [],
            wait_type: "tanki",
            winning_group_index: null
        });
    }

    if (agari_types.includes("thirteen_orphans")) {
        patterns.push({
            type: "thirteen_orphans",
            groups: [],
            wait_type: "special",
            winning_group_index: null
        });
    }

    if (!agari_types.includes("standard")) {
        return patterns;
    }

    const fixed_groups = melds.map(
        normalize_meld
    );

    for (let pair_index = 0; pair_index < 34; pair_index++) {
        if (counts[pair_index] < 2) {
            continue;
        }

        counts[pair_index] -= 2;

        const results = [];

        search_groups(
            counts,
            4 - melds.length,
            [],
            results
        );

        counts[pair_index] += 2;

        for (const concealed_groups of results) {
            const groups = [
                ...concealed_groups,
                ...fixed_groups
            ];

            if (pair_index === winning_index) {
                patterns.push({
                    type: "standard",
                    pair_index: pair_index,
                    groups: groups.map((group) => ({
                        ...group,
                        completed_by_ron: false
                    })),
                    wait_type: "tanki",
                    winning_group_index: null
                });
            }

            for (
                let group_index = 0;
                group_index < concealed_groups.length;
                group_index++
            ) {
                const group = groups[group_index];

                if (!group.indices.includes(winning_index)) {
                    continue;
                }

                const pattern_groups = groups.map(
                    (item, index) => ({
                        ...item,
                        completed_by_ron:
                            win_type === "ron" &&
                            index === group_index &&
                            item.type === "triplet"
                    })
                );

                patterns.push({
                    type: "standard",
                    pair_index: pair_index,
                    groups: pattern_groups,
                    wait_type: get_wait_type(
                        group,
                        winning_index
                    ),
                    winning_group_index: group_index
                });
            }
        }
    }

    const unique_patterns = new Map();

    for (const pattern of patterns) {
        const key = JSON.stringify(pattern);

        unique_patterns.set(
            key,
            pattern
        );
    }

    return [...unique_patterns.values()];
}

module.exports = {
    normalize_meld,
    get_wait_type,
    get_winning_patterns
};