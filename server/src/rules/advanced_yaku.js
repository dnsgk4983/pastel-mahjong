const {
    get_tile_index
} = require("./hand");

const {
    is_closed_hand
} = require("./riichi");

function is_honor_index(index) {
    return index >= 27;
}

function is_terminal_index(index) {
    return index < 27 &&
        (index % 9 === 0 || index % 9 === 8);
}

function is_outside_index(index) {
    return is_honor_index(index) ||
        is_terminal_index(index);
}

function evaluate_advanced_yaku(game, player, pattern) {
    const yaku = [];

    const yakuman_yaku = [];

    function add_yaku(id, name, han) {
        yaku.push({
            id: id,
            name: name,
            han: han
        });
    }

    function add_yakuman(id, name, multiplier = 1) {
        yakuman_yaku.push({
            id: id,
            name: name,
            yakuman: multiplier
        });
    }

    if (pattern.type !== "standard") {
        return {
            yaku: [],
            han: 0,
            yakuman: 0
        };
    }

    const closed = is_closed_hand(player);

    const groups = pattern.groups;

    const sequences = groups.filter(
        (group) => group.type === "sequence"
    );

    const triplets = groups.filter(
        (group) =>
            group.type === "triplet" ||
            group.type === "quad"
    );

    const quads = groups.filter(
        (group) => group.type === "quad"
    );

    const concealed_triplets = triplets.filter(
        (group) =>
            !group.is_open &&
            !group.completed_by_ron
    );

    const sequence_starts = sequences.map(
        (group) => group.indices[0]
    );

    const triplet_indices = triplets.map(
        (group) => group.indices[0]
    );

    const seat_wind_index = get_tile_index({
        type: player.seat_wind,
        number: null
    });

    const round_wind_index = get_tile_index({
        type: game.round_wind,
        number: null
    });

    const value_pair =
        pattern.pair_index >= 31 ||
        pattern.pair_index === seat_wind_index ||
        pattern.pair_index === round_wind_index;

    if (
        closed &&
        sequences.length === 4 &&
        !value_pair &&
        pattern.wait_type === "ryanmen"
    ) {
        add_yaku(
            "pinfu",
            "핑후",
            1
        );
    }

    if (closed) {
        const sequence_counts = new Map();

        for (const start of sequence_starts) {
            sequence_counts.set(
                start,
                (sequence_counts.get(start) ?? 0) + 1
            );
        }

        const identical_pairs = [
            ...sequence_counts.values()
        ].reduce(
            (total, count) =>
                total + Math.floor(count / 2),
            0
        );

        if (identical_pairs >= 2) {
            add_yaku(
                "ryanpeikou",
                "량페코",
                3
            );
        } else if (identical_pairs === 1) {
            add_yaku(
                "iipeikou",
                "이페코",
                1
            );
        }
    }

    for (let number = 0; number <= 6; number++) {
        if (
            sequence_starts.includes(number) &&
            sequence_starts.includes(number + 9) &&
            sequence_starts.includes(number + 18)
        ) {
            add_yaku(
                "sanshoku_doujun",
                "삼색동순",
                closed ? 2 : 1
            );

            break;
        }
    }

    for (let suit = 0; suit < 3; suit++) {
        const offset = suit * 9;

        if (
            sequence_starts.includes(offset) &&
            sequence_starts.includes(offset + 3) &&
            sequence_starts.includes(offset + 6)
        ) {
            add_yaku(
                "ittsu",
                "일기통관",
                closed ? 2 : 1
            );

            break;
        }
    }

    if (triplets.length === 4) {
        add_yaku(
            "toitoi",
            "또이또이",
            2
        );
    }

    if (concealed_triplets.length >= 3) {
        add_yaku(
            "sanankou",
            "삼암각",
            2
        );
    }

    for (let number = 0; number < 9; number++) {
        if (
            triplet_indices.includes(number) &&
            triplet_indices.includes(number + 9) &&
            triplet_indices.includes(number + 18)
        ) {
            add_yaku(
                "sanshoku_doukou",
                "삼색동각",
                2
            );

            break;
        }
    }

    if (quads.length === 3) {
        add_yaku(
            "sankantsu",
            "삼깡즈",
            2
        );
    }

    const all_outside =
        is_outside_index(pattern.pair_index) &&
        groups.every((group) => {
            return group.indices.some(
                is_outside_index
            );
        });

    const has_honor =
        is_honor_index(pattern.pair_index) ||
        groups.some((group) => {
            return group.indices.some(
                is_honor_index
            );
        });

    if (all_outside && sequences.length > 0) {
        if (has_honor) {
            add_yaku(
                "chanta",
                "찬타",
                closed ? 2 : 1
            );
        } else {
            add_yaku(
                "junchan",
                "준찬타",
                closed ? 3 : 2
            );
        }
    }

    const dragon_triplets = triplet_indices.filter(
        (index) => index >= 31
    );

    if (
        dragon_triplets.length === 2 &&
        pattern.pair_index >= 31
    ) {
        add_yaku(
            "shousangen",
            "소삼원",
            2
        );
    }

    if (
        closed &&
        concealed_triplets.length === 4
    ) {
        const is_tanki =
            pattern.wait_type === "tanki";

        add_yakuman(
            "suuankou",
            is_tanki
                ? "사암각 단기"
                : "사암각",
            is_tanki ? 2 : 1
        );
    }

    if (quads.length === 4) {
        add_yakuman(
            "suukantsu",
            "사깡즈"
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

    return {
        yaku: yaku,
        han: yaku.reduce(
            (total, item) => total + item.han,
            0
        ),
        yakuman: 0
    };
}

module.exports = {
    evaluate_advanced_yaku
};