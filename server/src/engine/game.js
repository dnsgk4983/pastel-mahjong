const { randomInt } = require("node:crypto");

const { create_wall } = require("./tiles");

const seat_winds = [
    "east",
    "south",
    "west",
    "north"
];

function create_player(player_id, nickname, seat_wind) {
    return {
        id: player_id,
        nickname: nickname,
        seat_wind: seat_wind,
        score: 25000,
        hand: [],
        drawn_tile: null,
        discards: [],
        melds: [],
        is_riichi: false,
        is_ippatsu: false,
        is_furiten: false
    };
}

function sort_hand(hand) {
    return hand.sort((a, b) => a.id - b.id);
}

function create_game(player_infos, options = {}) {
    if (!Array.isArray(player_infos) || player_infos.length !== 4) {
        throw new Error("플레이어는 반드시 4명이어야 합니다.");
    }

    const player_ids = new Set(
        player_infos.map((player) => player.id)
    );

    if (player_ids.size !== 4) {
        throw new Error("플레이어 ID가 중복되었습니다.");
    }

    const dealer_index = randomInt(4);

    const wall = create_wall(
        options.use_red_dora ?? true
    );

    const players = player_infos.map((info, index) => {
        const seat_index = (index - dealer_index + 4) % 4;

        return create_player(
            info.id,
            info.nickname,
            seat_winds[seat_index]
        );
    });

    for (let round = 0; round < 13; round++) {
        for (let offset = 0; offset < 4; offset++) {
            const player_index = (dealer_index + offset) % 4;

            players[player_index].hand.push(
                wall.live_wall.pop()
            );
        }
    }

    for (const player of players) {
        sort_hand(player.hand);
    }

    players[dealer_index].drawn_tile = wall.live_wall.pop();

    return {
        status: "playing",
        game_mode: options.game_mode ?? "hanchan",
        round_wind: "east",
        round_number: 1,
        honba: 0,
        riichi_sticks: 0,
        dealer_index: dealer_index,
        current_player_index: dealer_index,
        turn_phase: "discard",
        turn_number: 0,
        players: players,
        live_wall: wall.live_wall,
        dead_wall: wall.dead_wall,
        dora_indicators: [
            wall.dead_wall[4]
        ],
        ura_dora_indicators: [
            wall.dead_wall[5]
        ],
        kan_count: 0,
        last_discard: null,
        winner: null
    };
}

module.exports = {
    create_player,
    sort_hand,
    create_game
};