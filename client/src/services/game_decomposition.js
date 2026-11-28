import {
    get_tile_order
} from "./tile";

import {
    create_tile_counts,
    get_agari_types
} from "./game_hand";

function normalize_meld(meld) {
    const indices = meld.tiles.map(
        (tile) => get_tile_order(tile)
    ).sort(
        (first, second) => first - second
    );

    let type;

    switch (meld.type) {
        case "chi":
            type = "sequence";
            break;

        case "pon":
            type = "triplet";
            break;

        case "ankan":
        case "kakan":
        case "daiminkan":
            type = "quad";
            break;

        default:
            return null;
    }

    return {
        type: type,
        indices: indices,
        is_open: meld.type !== "ankan",
        is_fixed: true,
        completed_by_ron: false
    };
}

function decompose_melds(
    counts,
    required_melds,
    current_groups,
    results
) {
    const first_index = counts.findIndex(
        (count) => count > 0
    );

    if (first_index === -1) {
        if (current_groups.length === required_melds) {
            results.push(
                current_groups.map(
                    (group) => ({
                        ...group,
                        indices: [...group.indices]
                    })
                )
            );
        }

        return;
    }

    if (current_groups.length >= required_melds) {
        return;
    }

    if (counts[first_index] >= 3) {
        counts[first_index] -= 3;

        current_groups.push({
            type: "triplet",
            indices: [
                first_index,
                first_index,
                first_index
            ],
            is_open: false,
            is_fixed: false,
            completed_by_ron: false
        });

        decompose_melds(
            counts,
            required_melds,
            current_groups,
            results
        );

        current_groups.pop();

        counts[first_index] += 3;
    }

    const can_form_sequence =
        first_index < 27 &&
        first_index % 9 <= 6 &&
        counts[first_index + 1] > 0 &&
        counts[first_index + 2] > 0;

    if (can_form_sequence) {
        counts[first_index]--;
        counts[first_index + 1]--;
        counts[first_index + 2]--;

        current_groups.push({
            type: "sequence",
            indices: [
                first_index,
                first_index + 1,
                first_index + 2
            ],
            is_open: false,
            is_fixed: false,
            completed_by_ron: false
        });

        decompose_melds(
            counts,
            required_melds,
            current_groups,
            results
        );

        current_groups.pop();

        counts[first_index]++;
        counts[first_index + 1]++;
        counts[first_index + 2]++;
    }
}

export function get_wait_type(
    group,
    winning_index
) {
    if (
        !group ||
        !group.indices.includes(winning_index)
    ) {
        return null;
    }

    if (group.type === "triplet") {
        return "shanpon";
    }

    if (group.type !== "sequence") {
        return null;
    }

    const [
        first_index,
        middle_index,
        last_index
    ] = group.indices;

    if (winning_index === middle_index) {
        return "kanchan";
    }

    const first_number =
        first_index % 9 + 1;

    if (
        first_number === 1 &&
        winning_index === last_index
    ) {
        return "penchan";
    }

    if (
        first_number === 7 &&
        winning_index === first_index
    ) {
        return "penchan";
    }

    return "ryanmen";
}

function create_standard_patterns(
    counts,
    fixed_groups,
    winning_index,
    win_type
) {
    const patterns = [];

    const required_melds =
        4 - fixed_groups.length;

    for (
        let pair_index = 0;
        pair_index < 34;
        pair_index++
    ) {
        if (counts[pair_index] < 2) {
            continue;
        }

        const working_counts = [...counts];

        working_counts[pair_index] -= 2;

        const decompositions = [];

        decompose_melds(
            working_counts,
            required_melds,
            [],
            decompositions
        );

        for (const decomposition of decompositions) {
            const groups = [
                ...decomposition,
                ...fixed_groups
            ];

            if (pair_index === winning_index) {
                patterns.push({
                    type: "standard",
                    pair_index: pair_index,
                    groups: groups.map(
                        (group) => ({
                            ...group,
                            indices: [...group.indices]
                        })
                    ),
                    wait_type: "tanki",
                    winning_group_index: null
                });
            }

            for (
                let group_index = 0;
                group_index < decomposition.length;
                group_index++
            ) {
                const group =
                    decomposition[group_index];

                if (
                    !group.indices.includes(
                        winning_index
                    )
                ) {
                    continue;
                }

                const wait_type = get_wait_type(
                    group,
                    winning_index
                );

                if (!wait_type) {
                    continue;
                }

                const winning_groups = groups.map(
                    (current_group, index) => ({
                        ...current_group,
                        indices: [
                            ...current_group.indices
                        ],
                        completed_by_ron:
                            win_type === "ron" &&
                            index === group_index &&
                            current_group.type === "triplet"
                    })
                );

                patterns.push({
                    type: "standard",
                    pair_index: pair_index,
                    groups: winning_groups,
                    wait_type: wait_type,
                    winning_group_index: group_index
                });
            }
        }
    }

    return patterns;
}

function create_seven_pairs_pattern(counts) {
    const pair_indices = [];

    for (
        let index = 0;
        index < 34;
        index++
    ) {
        if (counts[index] === 2) {
            pair_indices.push(index);
        }
    }

    return {
        type: "seven_pairs",
        pair_indices: pair_indices,
        groups: [],
        wait_type: "tanki",
        winning_group_index: null
    };
}

function create_thirteen_orphans_pattern(hand) {
    const unique_indices = new Set(
        hand.map(
            (tile) => get_tile_order(tile)
        )
    );

    return {
        type: "thirteen_orphans",
        groups: [],
        wait_type: "special",
        is_thirteen_wait:
            unique_indices.size === 13,
        winning_group_index: null
    };
}

function remove_duplicate_patterns(patterns) {
    const unique_patterns = new Map();

    for (const pattern of patterns) {
        const key = JSON.stringify(pattern);

        if (!unique_patterns.has(key)) {
            unique_patterns.set(
                key,
                pattern
            );
        }
    }

    return [...unique_patterns.values()];
}

export function get_winning_patterns(
    hand,
    winning_tile,
    melds = [],
    win_type = "ron"
) {
    if (
        !winning_tile ||
        !["ron", "tsumo"].includes(win_type) ||
        melds.length > 4
    ) {
        return [];
    }

    const completed_hand = [
        ...hand,
        winning_tile
    ];

    const counts = create_tile_counts(
        completed_hand
    );

    if (!counts) {
        return [];
    }

    const agari_types = get_agari_types(
        completed_hand,
        melds
    );

    if (agari_types.length === 0) {
        return [];
    }

    const fixed_groups = melds.map(
        (meld) => normalize_meld(meld)
    );

    if (fixed_groups.some(
        (group) => group === null
    )) {
        return [];
    }

    const winning_index =
        get_tile_order(winning_tile);

    const patterns = [];

    if (agari_types.includes("standard")) {
        patterns.push(
            ...create_standard_patterns(
                counts,
                fixed_groups,
                winning_index,
                win_type
            )
        );
    }

    if (agari_types.includes("seven_pairs")) {
        patterns.push(
            create_seven_pairs_pattern(counts)
        );
    }

    if (agari_types.includes("thirteen_orphans")) {
        patterns.push(
            create_thirteen_orphans_pattern(hand)
        );
    }

    return remove_duplicate_patterns(patterns);
}

export function get_wait_name(wait_type) {
    const wait_names = {
        ryanmen: "양면 대기",
        kanchan: "간짱 대기",
        penchan: "변짱 대기",
        shanpon: "샤보 대기",
        tanki: "단기 대기",
        special: "특수 대기"
    };

    return wait_names[wait_type] || "알 수 없음";
}

export function get_group_information(pattern) {
    const groups = pattern.groups || [];

    const sequences = groups.filter(
        (group) => group.type === "sequence"
    );

    const triplets = groups.filter(
        (group) => group.type === "triplet"
    );

    const quads = groups.filter(
        (group) => group.type === "quad"
    );

    const concealed_triplets = groups.filter(
        (group) => {
            return (
                ["triplet", "quad"].includes(group.type) &&
                !group.is_open &&
                !group.completed_by_ron
            );
        }
    );

    return {
        sequences: sequences,
        triplets: triplets,
        quads: quads,
        concealed_triplets: concealed_triplets,
        sequence_count: sequences.length,
        triplet_count: triplets.length,
        quad_count: quads.length,
        concealed_triplet_count:
            concealed_triplets.length
    };
}