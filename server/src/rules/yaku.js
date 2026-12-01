const {
    get_tile_index,
    create_tile_counts,
    get_agari_types
} = require("./hand");

const {
    is_closed_hand
} = require("./riichi");

function is_honor(tile) {
    return get_tile_index(tile) >= 27;
}

function is_terminal(tile) {
    return !is_honor(tile) &&
        (tile.number === 1 || tile.number === 9);
}

function is_simple(tile) {
    return !is_honor(tile) &&
        !is_terminal(tile);
}

function evaluate_yaku(game, candidate) {
    const player = game.players.find(
        (item) => item.id === candidate.player_id
    );

    if (!player) {
        throw new Error("존재하지 않는 플레이어입니다.");
    }

    const concealed_tiles = [
        ...player.hand,
        candidate.winning_tile
    ];

    const agari_types = get_agari_types(
        concealed_tiles,
        player.melds
    );

    if (agari_types.length === 0) {
        return {
            valid: false,
            yaku: [],
            han: 0,
            yakuman: 0
        };
    }

    const tiles = [
        ...concealed_tiles,
        ...player.melds.flatMap(
            (meld) => meld.tiles
        )
    ];

    const counts = create_tile_counts(tiles);

    const closed = is_closed_hand(player);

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

    if (agari_types.includes("thirteen_orphans")) {
        const waiting_counts = create_tile_counts(
            player.hand
        );

        const orphan_indices = [
            0, 8,
            9, 17,
            18, 26,
            27, 28, 29, 30,
            31, 32, 33
        ];

        const is_thirteen_wait = orphan_indices.every(
            (index) => waiting_counts[index] === 1
        );

        add_yakuman(
            "kokushi_musou",
            is_thirteen_wait
                ? "국사무쌍 13면 대기"
                : "국사무쌍",
            is_thirteen_wait ? 2 : 1
        );
    }

    if (
        counts[31] >= 3 &&
        counts[32] >= 3 &&
        counts[33] >= 3
    ) {
        add_yakuman(
            "daisangen",
            "대삼원"
        );
    }

    if (tiles.every(is_honor)) {
        add_yakuman(
            "tsuuiisou",
            "자일색"
        );
    }

    if (tiles.every(is_terminal)) {
        add_yakuman(
            "chinroutou",
            "청노두"
        );
    }

    const wind_counts = counts.slice(27, 31);

    const wind_triplets = wind_counts.filter(
        (count) => count >= 3
    ).length;

    const wind_pairs = wind_counts.filter(
        (count) => count === 2
    ).length;

    if (wind_triplets === 4) {
        add_yakuman(
            "daisuushii",
            "대사희",
            2
        );
    } else if (
        wind_triplets === 3 &&
        wind_pairs === 1
    ) {
        add_yakuman(
            "shousuushii",
            "소사희"
        );
    }

    if (yakuman_yaku.length > 0) {
        return {
            valid: true,
            yaku: yakuman_yaku,
            han: 0,
            yakuman: yakuman_yaku.reduce(
                (total, item) => total + item.yakuman,
                0
            )
        };
    }

    if (closed && player.is_riichi) {
        add_yaku(
            "riichi",
            "리치",
            1
        );

        if (player.is_ippatsu) {
            add_yaku(
                "ippatsu",
                "일발",
                1
            );
        }
    }

    if (closed && candidate.type === "tsumo") {
        add_yaku(
            "menzen_tsumo",
            "멘젠쯔모",
            1
        );
    }

    if (tiles.every(is_simple)) {
        add_yaku(
            "tanyao",
            "탕야오",
            1
        );
    }

    const dragon_yaku = [
        {
            index: 31,
            id: "haku",
            name: "역패 백"
        },
        {
            index: 32,
            id: "hatsu",
            name: "역패 발"
        },
        {
            index: 33,
            id: "chun",
            name: "역패 중"
        }
    ];

    for (const dragon of dragon_yaku) {
        if (counts[dragon.index] >= 3) {
            add_yaku(
                dragon.id,
                dragon.name,
                1
            );
        }
    }

    const seat_wind_index = get_tile_index({
        type: player.seat_wind,
        number: null
    });

    const round_wind_index = get_tile_index({
        type: game.round_wind,
        number: null
    });

    if (counts[seat_wind_index] >= 3) {
        add_yaku(
            "seat_wind",
            "자풍패",
            1
        );
    }

    if (counts[round_wind_index] >= 3) {
        add_yaku(
            "round_wind",
            "장풍패",
            1
        );
    }

    if (agari_types.includes("seven_pairs")) {
        add_yaku(
            "chiitoitsu",
            "치또이츠",
            2
        );
    }

    if (
        tiles.every(
            (tile) => is_terminal(tile) || is_honor(tile)
        )
    ) {
        add_yaku(
            "honroutou",
            "혼노두",
            2
        );
    }

    const suits = new Set(
        tiles
            .filter((tile) => !is_honor(tile))
            .map((tile) => tile.type)
    );

    const has_honor = tiles.some(is_honor);

    if (suits.size === 1) {
        if (has_honor) {
            add_yaku(
                "honitsu",
                "혼일색",
                closed ? 3 : 2
            );
        } else {
            add_yaku(
                "chinitsu",
                "청일색",
                closed ? 6 : 5
            );
        }
    }

    if (
        candidate.type === "tsumo" &&
        player.is_rinshan === true
    ) {
        add_yaku(
            "rinshan_kaihou",
            "영상개화",
            1
        );
    }

    if (candidate.type === "tsumo" && game.live_wall.length === 0 && !player.is_rinshan) {
        add_yaku("haitei", "해저로월", 1);
    }

    if (candidate.type === "ron" && game.last_discard?.is_houtei === true && !candidate.is_chankan) {
        add_yaku("houtei", "하저로어", 1);
    }

    if (candidate.type === "ron" && candidate.is_chankan === true) {
        add_yaku("chankan", "창깡", 1);
    }

    const han = yaku.reduce(
        (total, item) => total + item.han,
        0
    );

    return {
        valid: han > 0,
        yaku: yaku,
        han: han,
        yakuman: 0
    };
}

module.exports = {
    is_honor,
    is_terminal,
    is_simple,
    evaluate_yaku
};