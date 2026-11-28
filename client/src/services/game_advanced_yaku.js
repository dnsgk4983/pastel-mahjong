import {
    is_closed_hand
} from "./game_hand";

import {
    get_group_information
} from "./game_decomposition";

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

function is_honor_index(index) {
    return index >= 27;
}

function is_terminal_index(index) {
    return (
        index < 27 &&
        (
            index % 9 === 0 ||
            index % 9 === 8
        )
    );
}

function is_outside_index(index) {
    return (
        is_honor_index(index) ||
        is_terminal_index(index)
    );
}

function get_wind_index(wind) {
    const wind_indices = {
        east: 27,
        south: 28,
        west: 29,
        north: 30
    };

    return wind_indices[wind] ?? -1;
}

function is_value_pair(game, player, pair_index) {
    return (
        pair_index >= 31 ||
        pair_index === get_wind_index(game.round_wind) ||
        pair_index === get_wind_index(player.seat_wind)
    );
}

function get_sequence_counts(sequences) {
    const counts = new Map();

    for (const sequence of sequences) {
        const key = sequence.indices[0];

        counts.set(
            key,
            (counts.get(key) || 0) + 1
        );
    }

    return counts;
}

function get_identical_sequence_count(sequences) {
    const counts = get_sequence_counts(sequences);

    let pair_count = 0;

    for (const count of counts.values()) {
        pair_count += Math.floor(count / 2);
    }

    return pair_count;
}

function has_sanshoku_doujun(sequences) {
    const sequence_indices = new Set(
        sequences.map(
            (sequence) => sequence.indices[0]
        )
    );

    for (let number = 0; number <= 6; number++) {
        if (
            sequence_indices.has(number) &&
            sequence_indices.has(number + 9) &&
            sequence_indices.has(number + 18)
        ) {
            return true;
        }
    }

    return false;
}

function has_ittsu(sequences) {
    const sequence_indices = new Set(
        sequences.map(
            (sequence) => sequence.indices[0]
        )
    );

    for (let suit = 0; suit < 3; suit++) {
        const offset = suit * 9;

        if (
            sequence_indices.has(offset) &&
            sequence_indices.has(offset + 3) &&
            sequence_indices.has(offset + 6)
        ) {
            return true;
        }
    }

    return false;
}

function has_sanshoku_doukou(groups) {
    const triplet_indices = new Set(
        groups.filter(
            (group) =>
                group.type === "triplet" ||
                group.type === "quad"
        ).map(
            (group) => group.indices[0]
        )
    );

    for (let number = 0; number < 9; number++) {
        if (
            triplet_indices.has(number) &&
            triplet_indices.has(number + 9) &&
            triplet_indices.has(number + 18)
        ) {
            return true;
        }
    }

    return false;
}

function has_chanta(pattern) {
    if (
        !is_outside_index(pattern.pair_index)
    ) {
        return false;
    }

    const has_sequence = pattern.groups.some(
        (group) => group.type === "sequence"
    );

    const has_honor =
        is_honor_index(pattern.pair_index) ||
        pattern.groups.some(
            (group) =>
                group.indices.some(is_honor_index)
        );

    const has_outside_groups =
        pattern.groups.every(
            (group) =>
                group.indices.some(is_outside_index)
        );

    return (
        has_sequence &&
        has_honor &&
        has_outside_groups
    );
}

function has_junchan(pattern) {
    if (
        !is_terminal_index(pattern.pair_index)
    ) {
        return false;
    }

    const has_sequence = pattern.groups.some(
        (group) => group.type === "sequence"
    );

    const has_honor = pattern.groups.some(
        (group) =>
            group.indices.some(is_honor_index)
    );

    const has_terminal_groups =
        pattern.groups.every(
            (group) =>
                group.indices.some(is_terminal_index)
        );

    return (
        has_sequence &&
        !has_honor &&
        has_terminal_groups
    );
}

function has_shousangen(pattern) {
    if (
        pattern.pair_index < 31 ||
        pattern.pair_index > 33
    ) {
        return false;
    }

    const dragon_groups = pattern.groups.filter(
        (group) => {
            return (
                (
                    group.type === "triplet" ||
                    group.type === "quad"
                ) &&
                group.indices[0] >= 31 &&
                group.indices[0] <= 33
            );
        }
    );

    return dragon_groups.length === 2;
}

export function evaluate_advanced_yaku(
    game,
    player,
    pattern
) {
    if (
        !game ||
        !player ||
        !pattern ||
        pattern.type !== "standard"
    ) {
        return {
            yaku: [],
            han: 0,
            yakuman: 0
        };
    }

    const is_closed = is_closed_hand(player);

    const information =
        get_group_information(pattern);

    const {
        sequences,
        sequence_count,
        triplet_count,
        quad_count,
        concealed_triplet_count
    } = information;

    const yaku = [];

    const yakuman_yaku = [];

    if (
        is_closed &&
        concealed_triplet_count === 4
    ) {
        const is_tanki =
            pattern.wait_type === "tanki";

        yakuman_yaku.push(
            create_yakuman(
                "suuankou",
                is_tanki
                    ? "스안커 단기"
                    : "스안커",
                is_tanki ? 2 : 1
            )
        );
    }

    if (quad_count === 4) {
        yakuman_yaku.push(
            create_yakuman(
                "suukantsu",
                "스깡쯔"
            )
        );
    }

    if (yakuman_yaku.length > 0) {
        return {
            yaku: yakuman_yaku,
            han: 0,
            yakuman: yakuman_yaku.reduce(
                (total, item) =>
                    total + item.yakuman,
                0
            )
        };
    }

    const is_pinfu =
        is_closed &&
        sequence_count === 4 &&
        pattern.wait_type === "ryanmen" &&
        !is_value_pair(
            game,
            player,
            pattern.pair_index
        );

    if (is_pinfu) {
        yaku.push(
            create_yaku(
                "pinfu",
                "핑후",
                1
            )
        );
    }

    if (is_closed) {
        const identical_sequence_count =
            get_identical_sequence_count(
                sequences
            );

        if (identical_sequence_count >= 2) {
            yaku.push(
                create_yaku(
                    "ryanpeikou",
                    "량페코",
                    3
                )
            );
        } else if (
            identical_sequence_count === 1
        ) {
            yaku.push(
                create_yaku(
                    "iipeikou",
                    "이페코",
                    1
                )
            );
        }
    }

    if (has_sanshoku_doujun(sequences)) {
        yaku.push(
            create_yaku(
                "sanshoku_doujun",
                "삼색동순",
                is_closed ? 2 : 1
            )
        );
    }

    if (has_ittsu(sequences)) {
        yaku.push(
            create_yaku(
                "ittsu",
                "일기통관",
                is_closed ? 2 : 1
            )
        );
    }

    if (
        triplet_count + quad_count === 4
    ) {
        yaku.push(
            create_yaku(
                "toitoi",
                "또이또이",
                2
            )
        );
    }

    if (concealed_triplet_count >= 3) {
        yaku.push(
            create_yaku(
                "sanankou",
                "산안커",
                2
            )
        );
    }

    if (
        has_sanshoku_doukou(
            pattern.groups
        )
    ) {
        yaku.push(
            create_yaku(
                "sanshoku_doukou",
                "삼색동각",
                2
            )
        );
    }

    if (quad_count === 3) {
        yaku.push(
            create_yaku(
                "sankantsu",
                "산깡쯔",
                2
            )
        );
    }

    if (has_junchan(pattern)) {
        yaku.push(
            create_yaku(
                "junchan",
                "준찬타",
                is_closed ? 3 : 2
            )
        );
    } else if (has_chanta(pattern)) {
        yaku.push(
            create_yaku(
                "chanta",
                "찬타",
                is_closed ? 2 : 1
            )
        );
    }

    if (has_shousangen(pattern)) {
        yaku.push(
            create_yaku(
                "shousangen",
                "소삼원",
                2
            )
        );
    }

    return {
        yaku: yaku,
        han: yaku.reduce(
            (total, item) =>
                total + item.han,
            0
        ),
        yakuman: 0
    };
}