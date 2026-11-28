const {
    get_tile_index
} = require("./hand");

const {
    is_closed_hand
} = require("./riichi");

function is_outside_index(index) {
    return index >= 27 ||
        index % 9 === 0 ||
        index % 9 === 8;
}

function calculate_group_fu(group) {
    if (group.type === "sequence") {
        return 0;
    }

    const is_open =
        group.is_open ||
        group.completed_by_ron;

    const is_outside = is_outside_index(
        group.indices[0]
    );

    let fu = group.type === "quad" ? 8 : 2;

    if (!is_open) {
        fu *= 2;
    }

    if (is_outside) {
        fu *= 2;
    }

    return fu;
}

function calculate_pair_fu(game, player, pair_index) {
    let fu = 0;

    const seat_wind_index = get_tile_index({
        type: player.seat_wind,
        number: null
    });

    const round_wind_index = get_tile_index({
        type: game.round_wind,
        number: null
    });

    if (pair_index >= 31) {
        fu += 2;
    }

    if (pair_index === seat_wind_index) {
        fu += 2;
    }

    if (pair_index === round_wind_index) {
        fu += 2;
    }

    return fu;
}

function calculate_wait_fu(wait_type) {
    const fu_waits = [
        "tanki",
        "kanchan",
        "penchan"
    ];

    return fu_waits.includes(wait_type) ? 2 : 0;
}

function calculate_fu(game, player, result) {
    const pattern = result.pattern;

    const details = [];

    function add_fu(id, name, fu) {
        if (fu <= 0) {
            return;
        }

        details.push({
            id: id,
            name: name,
            fu: fu
        });
    }

    if (result.yakuman > 0) {
        return {
            raw_fu: 0,
            fu: 0,
            details: []
        };
    }

    if (pattern.type === "seven_pairs") {
        return {
            raw_fu: 25,
            fu: 25,
            details: [
                {
                    id: "chiitoitsu",
                    name: "치또이츠 고정 부수",
                    fu: 25
                }
            ]
        };
    }

    const is_tsumo = result.type === "tsumo";

    const closed = is_closed_hand(player);

    const has_pinfu = result.yaku.some(
        (item) => item.id === "pinfu"
    );

    add_fu(
        "base",
        "기본 부수",
        20
    );

    if (has_pinfu && is_tsumo) {
        return {
            raw_fu: 20,
            fu: 20,
            details: details
        };
    }

    if (closed && !is_tsumo) {
        add_fu(
            "closed_ron",
            "멘젠 론",
            10
        );
    }

    if (is_tsumo) {
        add_fu(
            "tsumo",
            "쯔모",
            2
        );
    }

    for (const group of pattern.groups) {
        add_fu(
            group.type,
            group.type === "quad"
                ? "깡 부수"
                : "커쯔 부수",
            calculate_group_fu(group)
        );
    }

    add_fu(
        "pair",
        "역패 머리",
        calculate_pair_fu(
            game,
            player,
            pattern.pair_index
        )
    );

    add_fu(
        "wait",
        "대기 형태",
        calculate_wait_fu(
            pattern.wait_type
        )
    );

    let raw_fu = details.reduce(
        (total, item) => total + item.fu,
        0
    );

    if (!closed && !is_tsumo && raw_fu === 20) {
        add_fu(
            "open_minimum",
            "울기 론 최소 부수",
            10
        );

        raw_fu += 10;
    }

    return {
        raw_fu: raw_fu,
        fu: Math.ceil(raw_fu / 10) * 10,
        details: details
    };
}

module.exports = {
    is_outside_index,
    calculate_group_fu,
    calculate_pair_fu,
    calculate_wait_fu,
    calculate_fu
};