import {
    is_closed_hand
} from "./game_hand";

function is_outside_index(index) {
    return (
        index >= 27 ||
        index % 9 === 0 ||
        index % 9 === 8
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

function create_fu_detail(id, name, fu) {
    return {
        id: id,
        name: name,
        fu: fu
    };
}

function get_pair_fu(
    game,
    player,
    pair_index
) {
    let fu = 0;

    if (pair_index >= 31) {
        fu += 2;
    }

    if (
        pair_index === get_wind_index(
            player.seat_wind
        )
    ) {
        fu += 2;
    }

    if (
        pair_index === get_wind_index(
            game.round_wind
        )
    ) {
        fu += 2;
    }

    return fu;
}

function get_group_fu(group) {
    if (group.type === "sequence") {
        return 0;
    }

    const is_open =
        group.is_open ||
        group.completed_by_ron;

    const is_outside = is_outside_index(
        group.indices[0]
    );

    let fu = 0;

    if (group.type === "triplet") {
        fu = is_open ? 2 : 4;
    }

    if (group.type === "quad") {
        fu = is_open ? 8 : 16;
    }

    if (is_outside) {
        fu *= 2;
    }

    return fu;
}

function get_group_name(group) {
    const is_open =
        group.is_open ||
        group.completed_by_ron;

    const tile_name = is_outside_index(
        group.indices[0]
    )
        ? "요구패"
        : "중장패";

    if (group.type === "triplet") {
        return `${tile_name} ${is_open ? "명커" : "안커"}`;
    }

    if (group.type === "quad") {
        return `${tile_name} ${is_open ? "명깡" : "암깡"}`;
    }

    return "슌쯔";
}

function get_wait_fu(wait_type) {
    if (
        [
            "tanki",
            "kanchan",
            "penchan"
        ].includes(wait_type)
    ) {
        return 2;
    }

    return 0;
}

function get_wait_name(wait_type) {
    const wait_names = {
        tanki: "단기 대기",
        kanchan: "간짱 대기",
        penchan: "변짱 대기"
    };

    return wait_names[wait_type] || "대기 형태";
}

function create_fu_result(
    raw_fu,
    fu,
    details
) {
    return {
        raw_fu: raw_fu,
        fu: fu,
        fu_details: details
    };
}

export function calculate_fu(
    game,
    player,
    evaluation,
    win_type
) {
    if (
        !evaluation?.valid ||
        !evaluation.pattern ||
        !["ron", "tsumo"].includes(win_type)
    ) {
        return create_fu_result(
            0,
            0,
            []
        );
    }

    if (evaluation.yakuman > 0) {
        return create_fu_result(
            0,
            0,
            []
        );
    }

    const pattern = evaluation.pattern;

    if (pattern.type === "seven_pairs") {
        return create_fu_result(
            25,
            25,
            [
                create_fu_detail(
                    "chiitoitsu",
                    "치또이츠 고정 부수",
                    25
                )
            ]
        );
    }

    if (pattern.type !== "standard") {
        return create_fu_result(
            0,
            0,
            []
        );
    }

    const is_closed = is_closed_hand(player);

    const is_pinfu = evaluation.yaku.some(
        (item) => item.id === "pinfu"
    );

    const details = [
        create_fu_detail(
            "base",
            "기본 부수",
            20
        )
    ];

    if (
        is_pinfu &&
        win_type === "tsumo"
    ) {
        return create_fu_result(
            20,
            20,
            details
        );
    }

    if (
        win_type === "ron" &&
        is_closed
    ) {
        details.push(
            create_fu_detail(
                "closed_ron",
                "멘젠 론",
                10
            )
        );
    }

    if (win_type === "tsumo") {
        details.push(
            create_fu_detail(
                "tsumo",
                "쯔모",
                2
            )
        );
    }

    const pair_fu = get_pair_fu(
        game,
        player,
        pattern.pair_index
    );

    if (pair_fu > 0) {
        details.push(
            create_fu_detail(
                "value_pair",
                "역패 머리",
                pair_fu
            )
        );
    }

    for (
        let index = 0;
        index < pattern.groups.length;
        index++
    ) {
        const group = pattern.groups[index];

        const group_fu = get_group_fu(group);

        if (group_fu <= 0) {
            continue;
        }

        details.push(
            create_fu_detail(
                `group_${index}`,
                get_group_name(group),
                group_fu
            )
        );
    }

    const wait_fu = get_wait_fu(
        pattern.wait_type
    );

    if (wait_fu > 0) {
        details.push(
            create_fu_detail(
                "wait",
                get_wait_name(
                    pattern.wait_type
                ),
                wait_fu
            )
        );
    }

    const raw_fu = details.reduce(
        (total, detail) =>
            total + detail.fu,
        0
    );

    let rounded_fu =
        Math.ceil(raw_fu / 10) * 10;

    if (
        !is_closed &&
        win_type === "ron" &&
        rounded_fu === 20
    ) {
        rounded_fu = 30;
    }

    if (rounded_fu > raw_fu) {
        details.push(
            create_fu_detail(
                "rounding",
                "부수 올림 및 최소 부수 보정",
                rounded_fu - raw_fu
            )
        );
    }

    return create_fu_result(
        raw_fu,
        rounded_fu,
        details
    );
}