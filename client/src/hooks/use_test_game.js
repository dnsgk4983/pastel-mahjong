import {
    create_chankan_reaction,
    is_chankan_reaction,
    get_chankan_actions,
    get_chankan_candidates,
    confirm_pending_kan
} from "../services/game_chankan";

import {
    check_suukan_sanra,
    can_declare_additional_kan
} from "../services/game_suukan_sanra";

import {
    check_suucha_riichi
} from "../services/game_suucha_riichi";

import {
    check_suufon_renda
} from "../services/game_suufon_renda";

import {
    useCallback,
    useEffect,
    useMemo,
    useState
} from "react";

import {
    create_preview_tiles,
    sort_tiles,
    get_tile_order
} from "../services/tile";

import {
    can_discard_tile,
    execute_meld,
    get_available_actions
} from "../services/game_meld";

import {
    get_riichi_candidates
} from "../services/game_hand";

import {
    declare_riichi,
    confirm_riichi
} from "../services/game_riichi";

import {
    register_ron_pass,
    clear_temporary_furiten
} from "../services/game_furiten";

import {
    get_ron_candidate,
    get_win_actions
} from "../services/game_win";

import {
    settle_ron,
    settle_tsumo,
    settle_exhaustive_draw
} from "../services/game_settlement";

import {
    get_ai_self_action,
    resolve_reaction_priority
} from "../services/ai_actions";

import {
    get_next_round_information,
    get_next_seat_wind,
    get_round_rules,
    finish_match
} from "../services/game_round";

import {
    get_abortive_draw_actions,
    get_kyuushu_candidate,
    declare_kyuushu_kyuuhai
} from "../services/game_abortive_draw";

import {
    get_ai_discard_tile as select_efficient_discard
} from "../services/ai_discard";

const ai_delays = {
    draw: 180,
    discard: 350,
    reaction: 120
};

function create_test_wall() {
    const preview_tiles = create_preview_tiles().filter(
        (tile) => !tile.is_red
    );

    const wall = [];

    for (const tile of preview_tiles) {
        for (let index = 0; index < 4; index++) {
            wall.push({
                ...tile,
                id: `${tile.type}_${tile.number}_${index}`,
                is_red:
                    ["man", "pin", "sou"].includes(tile.type) &&
                    tile.number === 5 &&
                    index === 0
            });
        }
    }

    for (
        let index = wall.length - 1;
        index > 0;
        index--
    ) {
        const random_index = Math.floor(
            Math.random() * (index + 1)
        );

        const temporary_tile = wall[index];

        wall[index] = wall[random_index];

        wall[random_index] = temporary_tile;
    }

    return wall;
}

function create_test_game(
    player_infos,
    previous_game = null,
    game_mode = "hanchan"
) {
    const wall = create_test_wall();

    const dead_wall = wall.splice(
        wall.length - 14,
        14
    );

    const round_information =
        previous_game
            ? get_next_round_information(previous_game)
            : {
                dealer_index: 0,
                round_wind: "east",
                round_number: 1,
                honba: 0,
                riichi_sticks: 0
            };

    const dealer_index =
        round_information.dealer_index;

    const source_players = [
        ...player_infos
    ].filter(Boolean);

    const local_index = source_players.findIndex(
        (player) => player.is_local
    );

    if (local_index > 0) {
        const local_player = source_players.splice(
            local_index,
            1
        )[0];

        source_players.unshift(local_player);
    }

    const players = Array.from(
        { length: 4 },
        (_, player_index) => {
            const information =
                source_players[player_index] || {};

            const previous_player =
                previous_game?.players[player_index];

            return {
                id:
                    previous_player?.id ||
                    information.id ||
                    `player_${player_index}`,
                oshi_mark: previous_player?.oshi_mark || information.oshi_mark || "",
                nickname:
                    previous_player?.nickname ||
                    information.nickname ||
                    (
                        player_index === 0
                            ? "플레이어"
                            : `AI ${player_index}`
                    ),
                score:
                    previous_player?.score ??
                    get_round_rules(previous_game || {}).starting_score,
                initial_seat_index:
                    previous_player?.initial_seat_index ?? player_index,
                is_local:
                    player_index === 0,
                is_bot:
                    player_index !== 0,
                seat_wind:
                    get_next_seat_wind(
                        player_index,
                        dealer_index
                    ),
                hand: sort_tiles(
                    wall.splice(0, 13)
                ),
                drawn_tile: null,
                discards: [],
                melds: [],
                forbidden_discard_indices: [],
                is_riichi: false,
                is_double_riichi: false,
                is_ippatsu: false,
                is_rinshan: false,
                is_tenhou: false,
                is_chiihou: false,
                is_temporary_furiten: false,
                is_riichi_furiten: false,
                riichi_turn: null,
                riichi_discard_index: null,
                riichi_waiting_tiles: [],
                riichi_waiting_indices: [],
                draw_count: 0
            };
        }
    );

    players[dealer_index] = {
        ...players[dealer_index],
        drawn_tile: wall.pop(),
        draw_count: 1,
        is_tenhou: true
    };

    return {
        dealer_index: dealer_index,
        round_wind: round_information.round_wind,
        round_number: round_information.round_number,
        honba: round_information.honba,
        riichi_sticks: round_information.riichi_sticks,
        game_mode: previous_game?.game_mode || game_mode,
        rules: get_round_rules(previous_game || {}),
        match_result: null,
        players: players,
        live_wall: wall,
        dead_wall: dead_wall,
        dora_indicators: [
            dead_wall[4]
        ],
        current_player_index:
            dealer_index,
        turn_number: 0,
        kan_count: 0,
        status: "playing",
        turn_phase: "discard",
        last_discard: null,
        last_action: null,
        pending_riichi: null,
        pending_kan: null,
        round_result: null,
        is_settled: false,
        has_called: false
    };
}

function get_player_actions(
    game,
    player_index
) {
    if (is_chankan_reaction(game)) {
        return get_chankan_actions(game, player_index);
    }

    const meld_actions =
        get_available_actions(
            game,
            player_index
        );

    if (!can_declare_additional_kan(game)) {
        meld_actions.ankan = [];
        meld_actions.kakan = [];
        meld_actions.daiminkan = [];
    }

    const win_actions =
        get_win_actions(
            game,
            player_index
        );

    const riichi_actions =
        get_riichi_candidates(
            game,
            player_index
        );

    return {
        ...meld_actions,
        ...win_actions,
        ...get_abortive_draw_actions(game, player_index),
        riichi: riichi_actions
    };
}

function has_reaction_actions(actions) {
    return (
        (actions.ron || []).length > 0 ||
        (actions.chi || []).length > 0 ||
        (actions.pon || []).length > 0 ||
        (actions.daiminkan || []).length > 0
    );
}

function draw_player_tile(game) {
    if (
        game.status !== "playing" ||
        game.turn_phase !== "draw"
    ) {
        return game;
    }

    if (game.live_wall.length === 0) {
        return settle_exhaustive_draw(game);
    }

    const player_index =
        game.current_player_index;

    const working_game =
        clear_temporary_furiten(
            game,
            player_index
        );

    const live_wall = [
        ...working_game.live_wall
    ];

    const drawn_tile = live_wall.pop();

    const players = working_game.players.map(
        (player, index) => {
            if (index !== player_index) {
                return player;
            }

            const is_first_draw =
                player.draw_count === 0;

            return {
                ...player,
                drawn_tile: drawn_tile,
                draw_count:
                    player.draw_count + 1,
                is_rinshan: false,
                is_tenhou: false,
                is_chiihou:
                    is_first_draw &&
                    player.seat_wind !== "east" &&
                    !working_game.has_called &&
                    player.discards.length === 0
            };
        }
    );

    return {
        ...working_game,
        players: players,
        live_wall: live_wall,
        turn_phase: "discard",
        last_action: null
    };
}

function execute_discard(
    game,
    player_index,
    tile_id
) {
    if (
        game.status !== "playing" ||
        game.turn_phase !== "discard" ||
        game.current_player_index !== player_index
    ) {
        return game;
    }

    const player = game.players[player_index];

    const available_tiles = [
        ...player.hand,
        ...(player.drawn_tile
            ? [player.drawn_tile]
            : [])
    ];

    const tile = available_tiles.find(
        (current_tile) =>
            current_tile.id === tile_id
    );

    if (
        !tile ||
        !can_discard_tile(player, tile)
    ) {
        return game;
    }

    const is_tsumogiri =
        player.drawn_tile?.id === tile_id;

    const remaining_tiles = available_tiles.filter(
        (current_tile) =>
            current_tile.id !== tile_id
    );

    const discard = {
        tile: tile,
        is_tsumogiri: is_tsumogiri,
        is_called: false,
        is_riichi_declaration: false,
        is_houtei:
            game.live_wall.length === 0 &&
            Boolean(player.drawn_tile) &&
            !player.is_rinshan,
        turn_number: game.turn_number
    };

    const discard_index =
        player.discards.length;

    const players = game.players.map(
        (current_player, index) => {
            if (index !== player_index) {
                return current_player;
            }

            return {
                ...current_player,
                hand: sort_tiles(
                    remaining_tiles
                ),
                drawn_tile: null,
                discards: [
                    ...current_player.discards,
                    discard
                ],
                forbidden_discard_indices: [],
                is_ippatsu:
                    current_player.is_riichi
                        ? false
                        : current_player.is_ippatsu,
                is_rinshan: false,
                is_tenhou: false,
                is_chiihou: false
            };
        }
    );

    return {
        ...game,
        players: players,
        turn_number:
            game.turn_number + 1,
        turn_phase: "reaction",
        last_action: null,
        last_discard: {
            ...discard,
            player_id: player.id,
            player_index: player_index,
            discard_index: discard_index
        }
    };
}

function execute_riichi_discard(
    game,
    player_index,
    tile_id
) {
    const player =
        game.players[player_index];

    if (!player) {
        return game;
    }

    const is_double_riichi =
        player.discards.length === 0 &&
        !game.has_called;

    const next_game = declare_riichi(
        game,
        player_index,
        tile_id,
        execute_discard
    );

    if (next_game === game) {
        return game;
    }

    return {
        ...next_game,
        last_action: {
            ...next_game.last_action,
            type: is_double_riichi ? "double_riichi" : "riichi",
            turn_number: next_game.turn_number
        },
        pending_riichi: {
            ...next_game.pending_riichi,
            is_double_riichi:
                is_double_riichi
        }
    };
}

function confirm_pending_riichi(game) {
    const pending =
        game.pending_riichi;

    if (!pending) {
        return game;
    }

    const next_game =
        confirm_riichi(game);

    if (
        next_game === game ||
        next_game.pending_riichi
    ) {
        return next_game;
    }

    return {
        ...next_game,
        players: next_game.players.map(
            (player, index) => {
                if (
                    index !== pending.player_index
                ) {
                    return player;
                }

                return {
                    ...player,
                    is_double_riichi:
                        pending.is_double_riichi === true
                };
            }
        )
    };
}

function execute_game_meld(
    game,
    player_index,
    candidate,
    is_confirmed = false
) {
    const is_kan_action = ["ankan", "kakan", "daiminkan"].includes(candidate.type);

    if (is_kan_action && !can_declare_additional_kan(game)) {
        return game;
    }

    if (!is_confirmed && ["ankan", "kakan"].includes(candidate.type)) {
        return create_chankan_reaction(game, player_index, candidate);
    }

    const next_game = execute_meld(
        game,
        player_index,
        candidate
    );

    if (next_game === game) {
        return game;
    }

    const is_kan = [
        "ankan",
        "kakan",
        "daiminkan"
    ].includes(candidate.type);

    let working_game = {
        ...next_game,
        has_called: true,
        players: next_game.players.map(
            (player) => ({
                ...player,
                is_tenhou: false,
                is_chiihou: false,
                is_ippatsu: false
            })
        )
    };

    if (is_kan) {
        working_game =
            clear_temporary_furiten(
                working_game,
                player_index
            );
    }

    return working_game;
}

function advance_reaction(game) {
    if (
        game.status !== "playing" ||
        game.turn_phase !== "reaction" ||
        !game.last_discard
    ) {
        return game;
    }

    const working_game =
        confirm_pending_riichi(game);

    const suukan_result =
        check_suukan_sanra(working_game);

    if (suukan_result !== working_game) {
        return suukan_result;
    }

    const suucha_result =
        check_suucha_riichi(working_game);

    if (suucha_result !== working_game) {
        return suucha_result;
    }

    const suufon_result =
        check_suufon_renda(working_game);

    if (suufon_result !== working_game) {
        return suufon_result;
    }

    if (working_game.live_wall.length === 0) {
        return settle_exhaustive_draw(
            working_game
        );
    }

    return {
        ...working_game,
        current_player_index:
            (
                working_game.last_discard.player_index +
                1
            ) % 4,
        turn_phase: "draw",
        last_action: null
    };
}

function resolve_reaction(
    game,
    local_candidate = null
) {
    if (
        game.status !== "playing" ||
        game.turn_phase !== "reaction" ||
        !game.last_discard
    ) {
        return game;
    }

    if (is_chankan_reaction(game)) {
        const candidates = get_chankan_candidates(game);
        const local_ron = candidates.find((candidate) => candidate.player_index === 0);
        let working_game = game;

        if (local_ron && local_candidate?.type !== "ron") {
            working_game = register_ron_pass(working_game, 0);
        }

        const winner_indices = candidates.filter(
            (candidate) => candidate.player_index !== 0 || local_candidate?.type === "ron"
        ).map((candidate) => candidate.player_index);

        if (winner_indices.length > 0) {
            return settle_ron(working_game, winner_indices);
        }

        return confirm_pending_kan(
            working_game,
            (current_game, player_index, candidate) => execute_game_meld(
                current_game, player_index, candidate, true
            )
        );
    }

    let working_game = game;

    const local_ron = get_ron_candidate(
        working_game,
        0
    );

    if (
        local_ron &&
        local_candidate?.type !== "ron"
    ) {
        working_game = register_ron_pass(
            working_game,
            0
        );
    }

    const resolution =
        resolve_reaction_priority(
            working_game,
            local_candidate
        );

    if (!resolution) {
        return working_game;
    }

    if (resolution.type === "ron") {
        return settle_ron(
            working_game,
            resolution.winner_indices
        );
    }

    if (resolution.type === "pass") {
        return advance_reaction(
            working_game
        );
    }

    working_game =
        confirm_pending_riichi(
            working_game
        );

    for (const check of [check_suukan_sanra, check_suucha_riichi, check_suufon_renda]) {
        const result = check(working_game);

        if (result !== working_game) {
            return result;
        }
    }

    const next_game = execute_game_meld(
        working_game,
        resolution.player_index,
        resolution.candidate
    );

    if (next_game !== working_game) {
        return next_game;
    }

    return advance_reaction(
        working_game
    );
}

function get_ai_discard_tile(
    game,
    player_index
) {
    const player = game.players[player_index];

    if (!player) {
        return null;
    }

    if (player.is_riichi) {
        return player.drawn_tile;
    }

    const selected_tile = select_efficient_discard(
        game,
        player_index
    );

    if (
        selected_tile &&
        can_discard_tile(player, selected_tile)
    ) {
        return selected_tile;
    }

    const available_tiles = [
        ...player.hand,
        ...(player.drawn_tile
            ? [player.drawn_tile]
            : [])
    ];

    return available_tiles.find(
        (tile) => can_discard_tile(
            player,
            tile
        )
    ) || null;
}

function has_same_tile_ids(
    first,
    second
) {
    const first_ids = [
        ...(first.tile_ids || [])
    ].sort();

    const second_ids = [
        ...(second.tile_ids || [])
    ].sort();

    return (
        first_ids.length === second_ids.length &&
        first_ids.every(
            (id, index) =>
                id === second_ids[index]
        )
    );
}

function get_action_candidates(
    actions,
    action_type
) {
    if (action_type === "kan") {
        return [
            ...(actions.daiminkan || []),
            ...(actions.ankan || []),
            ...(actions.kakan || [])
        ];
    }

    return actions[action_type] || [];
}

function create_declaration_fixture(player_infos, game_mode, type, actor = 0) {
    const game = create_test_game(player_infos, null, game_mode);
    const pool = create_test_wall();
    const take = (code) => {
        const [tile_type, number] = code.split(":");
        const index = pool.findIndex((tile) => tile.type === tile_type && tile.number === (number ? Number(number) : null));
        if (index < 0) {
            throw new Error(`테스트 패 부족: ${code}`);
        }
        return pool.splice(index, 1)[0];
    };
    const base = ["man:1", "man:2", "man:3", "man:4", "man:5", "man:6", "man:7", "man:8", "man:9", "pin:2", "pin:3", "pin:5", "pin:5"];
    const reaction = ["chi", "pon", "daiminkan", "ron"].includes(type);
    let codes = [...base];
    let draw_code = "north";
    let target_code = "pin:4";
    let melds = [];
    if (type === "pon" || type === "daiminkan") {
        codes = [...base.slice(0, type === "pon" ? 11 : 10), ...Array(type === "pon" ? 2 : 3).fill("red")];
        target_code = "red";
    }
    if (type === "ankan") {
        codes = [...base.slice(0, 10), "red", "red", "red"];
        draw_code = "red";
    }
    if (type === "kakan") {
        codes = base.slice(0, 10);
        draw_code = "red";
        melds = [{ type: "pon", tiles: [take("red"), take("red"), take("red")], from_player_index: (actor + 3) % 4, called_tile_index: 2 }];
    }
    if (type === "ron") {
        codes = ["man:1", "man:2", "man:3", "man:4", "man:5", "man:6", "red", "red", "red", "pin:2", "pin:3", "pin:5", "pin:5"];
    }
    if (type === "tsumo") {
        draw_code = "pin:4";
    }
    if (type === "kyuushu_kyuuhai") {
        codes = ["man:1", "man:9", "pin:1", "pin:9", "sou:1", "sou:9", "east", "south", "west", "north", "white", "green", "red"];
        draw_code = "man:2";
    }
    const hand = sort_tiles(codes.map(take));
    const drawn_tile = reaction ? null : take(draw_code);
    const target = reaction ? take(target_code) : null;
    const prior_discard = type === "furiten_preview" ? take("pin:4") : type === "riichi" ? take("west") : null;
    const source_index = (actor + 3) % 4;
    const discard = target ? { tile: target, is_called: false, is_tsumogiri: false, turn_number: 1 } : null;
    game.players = game.players.map((player, index) => ({
        ...player,
        hand: index === actor ? hand : sort_tiles(pool.splice(0, 13)),
        drawn_tile: index === actor ? drawn_tile : null,
        melds: index === actor ? melds : [],
        discards: index === source_index && discard ? [discard] : index === actor && prior_discard ? [{ tile: prior_discard, is_called: false, turn_number: 0 }] : [],
        draw_count: index === actor ? 1 : 0,
        is_tenhou: false,
        is_chiihou: false,
        is_riichi: type === "riichi_layout" || (type === "danger_preview" && index === 1),
        score: type === "riichi_layout" ? 24000 : 25000
    }));
    game.dead_wall = pool.splice(0, 14);
    game.dora_indicators = [game.dead_wall[4]];
    game.live_wall = pool;
    game.current_player_index = reaction ? source_index : actor;
    game.turn_phase = reaction ? "reaction" : "discard";
    game.turn_number = type === "double_riichi" || type === "kyuushu_kyuuhai" ? 0 : 1;
    game.has_called = melds.length > 0;
    game.last_discard = discard ? { ...discard, player_index: source_index, player_id: game.players[source_index].id, discard_index: 0 } : null;
    if (type === "riichi_layout") {
        game.riichi_sticks = 4;
    }
    if (type === "exhaustive_draw") {
        game.live_wall = [];
        return settle_exhaustive_draw(game);
    }
    return game;
}

export default function use_test_game(
    player_infos,
    game_mode = "hanchan",
    is_declaration_test = false
) {
    const [game, set_game] = useState(
        () => create_test_game(player_infos, null, game_mode)
    );

    const [
        selected_tile_id,
        set_selected_tile_id
    ] = useState(null);

    const [
        selected_action,
        set_selected_action
    ] = useState(null);

    const [
        is_riichi_selecting,
        set_is_riichi_selecting
    ] = useState(false);

    const actions = useMemo(
        () => get_player_actions(game, 0),
        [game]
    );

    const is_local_turn =
        game.status === "playing" &&
        !game.round_loading &&
        game.current_player_index === 0 &&
        game.turn_phase === "discard";

    const is_reaction_waiting =
        game.status === "playing" &&
        !game.round_loading &&
        game.turn_phase === "reaction" &&
        has_reaction_actions(actions);

    const riichi_discard_ids = useMemo(
        () => actions.riichi.map(
            (candidate) => candidate.tile_id
        ),
        [actions]
    );

    const action_candidates = useMemo(
        () => get_action_candidates(
            actions,
            selected_action
        ),
        [actions, selected_action]
    );

    const clear_selection = useCallback(
        () => {
            set_selected_tile_id(null);

            set_selected_action(null);

            set_is_riichi_selecting(false);
        },
        []
    );

    const load_declaration_test = useCallback((type, actor = 0) => {
        if (!is_declaration_test) {
            return;
        }
        if (type === "round_loading") {
            set_game((previous) => ({ ...create_test_game(player_infos, null, game_mode), dev_fixture_id: (previous.dev_fixture_id ?? 0) + 1, round_loading: true, round_transition: "cleanup", round_start_at: Date.now() + 3000 }));
            clear_selection();
            return;
        }
        if (type === "tsumogiri_test" || type === "tedashi_test") {
            set_game((previous) => {
                const fixture = create_declaration_fixture(player_infos, game_mode, type, actor);
                const player = fixture.players[actor];
                const tile = type === "tsumogiri_test" ? player.drawn_tile : player.hand[0];
                if (!tile) return { ...previous, dev_error: "테스트할 패가 없어요." };
                const next = execute_discard(fixture, actor, tile.id);
                const discard = next.players[actor]?.discards.at(-1);
                const expected = type === "tsumogiri_test";
                return {
                    ...next,
                    dev_fixture_id: (previous.dev_fixture_id ?? 0) + 1,
                    dev_discard_result: discard?.tile.id === tile.id && discard.is_tsumogiri === expected
                        ? (expected ? "쯔모기리 확인: 방금 받은 패를 버렸어요." : "테다시 확인: 손패에서 패를 버렸어요.")
                        : "타패 종류를 확인하지 못했어요."
                };
            });
            clear_selection();
            return;
        }
        set_game((previous) => ({
            ...create_declaration_fixture(player_infos, game_mode, type, actor),
            dev_actor: actor,
            dev_pending: actor !== 0 && ["chi", "pon", "daiminkan", "ankan", "kakan", "ron", "tsumo", "riichi", "double_riichi", "kyuushu_kyuuhai"].includes(type) ? type : null,
            dev_fixture_id: (previous.dev_fixture_id ?? 0) + 1
        }));
        clear_selection();
    }, [player_infos, game_mode, is_declaration_test, clear_selection]);

    useEffect(() => {
        if (!is_declaration_test || !game.dev_pending) return;
        const timer = window.setTimeout(() => {
            set_game((previous) => {
                if (previous !== game) return previous;
                const actor = previous.dev_actor;
                const type = previous.dev_pending === "double_riichi" ? "riichi" : previous.dev_pending;
                const candidate = get_player_actions(previous, actor)[type]?.[0];
                const ready = { ...previous, dev_pending: null };
                if (!candidate) return { ...ready, dev_error: `선언 조건 불충족: ${type}` };
                if (type === "ron") return settle_ron(ready, [actor]);
                if (type === "tsumo") return settle_tsumo(ready, actor);
                if (type === "riichi") return execute_riichi_discard(ready, actor, candidate.tile_id);
                if (type === "kyuushu_kyuuhai") return declare_kyuushu_kyuuhai(ready, actor);
                return execute_game_meld(confirm_pending_riichi(ready), actor, candidate);
            });
        }, 800);
        return () => window.clearTimeout(timer);
    }, [game, is_declaration_test]);

    useEffect(() => {
        if (!game.round_loading) return;
        const timer = window.setTimeout(() => {
            set_game((previous) => ({ ...previous, round_loading: false, round_transition: null, round_start_at: null }));
        }, Math.max(0, game.round_start_at - Date.now()));
        return () => window.clearTimeout(timer);
    }, [game.round_loading, game.round_start_at]);

    const cancel_selection = useCallback(
        () => {
            set_selected_tile_id(null);
        },
        []
    );

    const cancel_action = useCallback(
        () => {
            clear_selection();
        },
        [clear_selection]
    );

    const discard_tile = useCallback(
        (tile_id) => {
            if (!tile_id) {
                return;
            }

            set_game(
                (previous_game) => {
                    if (is_riichi_selecting) {
                        return execute_riichi_discard(
                            previous_game,
                            0,
                            tile_id
                        );
                    }

                    return execute_discard(
                        previous_game,
                        0,
                        tile_id
                    );
                }
            );

            clear_selection();
        },
        [
            is_riichi_selecting,
            clear_selection
        ]
    );

    const select_tile = useCallback(
        (tile) => {
            if (
                !is_local_turn ||
                !tile ||
                selected_action ||
                !can_discard_tile(
                    game.players[0],
                    tile
                )
            ) {
                return;
            }

            if (
                is_riichi_selecting &&
                !riichi_discard_ids.includes(tile.id)
            ) {
                return;
            }

            if (selected_tile_id === tile.id) {
                discard_tile(tile.id);

                return;
            }

            set_selected_tile_id(tile.id);
        },
        [
            game,
            is_local_turn,
            selected_action,
            selected_tile_id,
            is_riichi_selecting,
            riichi_discard_ids,
            discard_tile
        ]
    );

    const submit_action = useCallback(
        (candidate) => {
            if (!candidate) {
                return;
            }

            set_game(
                (previous_game) => {
                    const current_actions =
                        get_player_actions(
                            previous_game,
                            0
                        );

                    const valid_candidate = (
                        current_actions[candidate.type] || []
                    ).find(
                        (current_candidate) =>
                            current_candidate.type === candidate.type &&
                            current_candidate.meld_index === candidate.meld_index &&
                            has_same_tile_ids(
                                current_candidate,
                                candidate
                            )
                    );

                    if (!valid_candidate) {
                        return previous_game;
                    }

                    if (valid_candidate.type === "kyuushu_kyuuhai") {
                        return declare_kyuushu_kyuuhai(
                            previous_game,
                            0
                        );
                    }

                    if (
                        valid_candidate.type === "tsumo"
                    ) {
                        return settle_tsumo(
                            previous_game,
                            0
                        );
                    }

                    if (
                        valid_candidate.type === "riichi"
                    ) {
                        return execute_riichi_discard(
                            previous_game,
                            0,
                            valid_candidate.tile_id
                        );
                    }

                    if (
                        previous_game.turn_phase === "reaction"
                    ) {
                        return resolve_reaction(
                            previous_game,
                            valid_candidate
                        );
                    }

                    return execute_game_meld(
                        previous_game,
                        0,
                        valid_candidate
                    );
                }
            );

            clear_selection();
        },
        [clear_selection]
    );

    const select_action = useCallback(
        (action_type) => {
            if (action_type === "riichi") {
                if (
                    !is_local_turn ||
                    actions.riichi.length === 0
                ) {
                    return;
                }

                set_selected_tile_id(null);

                set_selected_action(null);

                set_is_riichi_selecting(true);

                return;
            }

            const candidates =
                get_action_candidates(
                    actions,
                    action_type
                );

            if (candidates.length === 0) {
                return;
            }

            if (candidates.length === 1) {
                submit_action(
                    candidates[0]
                );

                return;
            }

            set_selected_tile_id(null);

            set_is_riichi_selecting(false);

            set_selected_action(action_type);
        },
        [
            actions,
            is_local_turn,
            submit_action
        ]
    );

    const pass_action = useCallback(
        () => {
            set_game(
                (previous_game) => {
                    if (
                        previous_game.status !== "playing" ||
                        previous_game.turn_phase !== "reaction"
                    ) {
                        return previous_game;
                    }

                    return resolve_reaction(
                        previous_game
                    );
                }
            );

            clear_selection();
        },
        [clear_selection]
    );

    const advance_test_turn = useCallback(
        (expected_game = null) => {
            set_game(
                (previous_game) => {
                    if (
                        (expected_game && previous_game !== expected_game) ||
                        previous_game.status !== "playing"
                    ) {
                        return previous_game;
                    }

                    if (
                        previous_game.turn_phase === "reaction"
                    ) {
                        const local_actions =
                            get_player_actions(
                                previous_game,
                                0
                            );

                        if (
                            has_reaction_actions(
                                local_actions
                            )
                        ) {
                            return previous_game;
                        }

                        return resolve_reaction(
                            previous_game
                        );
                    }

                    if (
                        previous_game.turn_phase === "draw"
                    ) {
                        return draw_player_tile(
                            previous_game
                        );
                    }

                    const player_index =
                        previous_game.current_player_index;

                    if (
                        player_index === 0 ||
                        previous_game.turn_phase !== "discard"
                    ) {
                        return previous_game;
                    }

                    const ai_action =
                        get_ai_self_action(
                            previous_game,
                            player_index
                        );

                    const kyuushu_candidate = get_kyuushu_candidate(
                        previous_game,
                        player_index
                    );

                    if (
                        ai_action?.type !== "tsumo" &&
                        kyuushu_candidate?.terminal_honor_count === 9
                    ) {
                        return declare_kyuushu_kyuuhai(
                            previous_game,
                            player_index
                        );
                    }

                    if (ai_action) {
                        let next_game =
                            previous_game;

                        if (
                            ai_action.type === "tsumo"
                        ) {
                            next_game = settle_tsumo(
                                previous_game,
                                player_index
                            );
                        } else if (
                            ai_action.type === "riichi"
                        ) {
                            next_game =
                                execute_riichi_discard(
                                    previous_game,
                                    player_index,
                                    ai_action.tile_id
                                );
                        } else {
                            next_game =
                                execute_game_meld(
                                    previous_game,
                                    player_index,
                                    ai_action
                                );
                        }

                        if (
                            next_game !== previous_game
                        ) {
                            return next_game;
                        }
                    }

                    const discard =
                        get_ai_discard_tile(
                            previous_game,
                            player_index
                        );

                    if (!discard) {
                        return previous_game;
                    }

                    return execute_discard(
                        previous_game,
                        player_index,
                        discard.id
                    );
                }
            );
        },
        []
    );

    useEffect(
        () => {
            if (
                game.status !== "playing" ||
                game.round_loading ||
                game.dev_pending ||
                is_local_turn ||
                is_reaction_waiting
            ) {
                return;
            }

            const timer = window.setTimeout(
                () => advance_test_turn(game),
                ai_delays[game.turn_phase] ?? 350
            );

            return () => {
                window.clearTimeout(timer);
            };
        },
        [
            game,
            is_local_turn,
            is_reaction_waiting,
            advance_test_turn
        ]
    );

    useEffect(
        () => {
            if (!selected_tile_id) {
                return;
            }

            function handle_pointer_down(event) {
                const target = event.target;

                if (!(target instanceof Element)) {
                    return;
                }

                if (
                    target.closest(
                        ".game_hand_bottom .mahjong_tile"
                    ) ||
                    target.closest(
                        ".game_interaction_buttons button"
                    ) ||
                    target.closest(
                        ".game_actions"
                    )
                ) {
                    return;
                }

                cancel_selection();
            }

            document.addEventListener(
                "pointerdown",
                handle_pointer_down
            );

            return () => {
                document.removeEventListener(
                    "pointerdown",
                    handle_pointer_down
                );
            };
        },
        [
            selected_tile_id,
            cancel_selection
        ]
    );

    useEffect(
        () => {
            function handle_key_down(event) {
                if (event.repeat) {
                    return;
                }

                const target = event.target;

                if (
                    target instanceof HTMLElement &&
                    (
                        ["INPUT", "TEXTAREA", "SELECT"].includes(
                            target.tagName
                        ) ||
                        target.isContentEditable
                    )
                ) {
                    return;
                }

                if (event.key === "Escape") {
                    clear_selection();

                    return;
                }

                if (
                    event.key === "Enter" &&
                    is_local_turn &&
                    !selected_action &&
                    selected_tile_id
                ) {
                    event.preventDefault();

                    discard_tile(
                        selected_tile_id
                    );
                }
            }

            window.addEventListener(
                "keydown",
                handle_key_down
            );

            return () => {
                window.removeEventListener(
                    "keydown",
                    handle_key_down
                );
            };
        },
        [
            is_local_turn,
            selected_action,
            selected_tile_id,
            discard_tile,
            clear_selection
        ]
    );

    const reset_game = useCallback(
        () => {
            set_game(
                (previous_game) => {
                    if (
                        previous_game.status !== "round_end"
                    ) {
                        return previous_game;
                    }

                    const next_round =
                        get_next_round_information(previous_game);

                    if (!next_round) {
                        return previous_game;
                    }

                    if (next_round.is_match_end) {
                        return finish_match(previous_game);
                    }

                    return { ...create_test_game(player_infos, previous_game, game_mode), round_loading: true, round_transition: "cleanup", round_start_at: Date.now() + 3000 };
                }
            );

            clear_selection();
        },
        [
            player_infos,
            game_mode,
            clear_selection
        ]
    );

    return {
        game: game,
        actions: actions,
        action_candidates:
            action_candidates,
        selected_action:
            selected_action,
        selected_tile_id:
            selected_tile_id,
        is_local_turn:
            is_local_turn,
        is_reaction_waiting:
            is_reaction_waiting,
        is_riichi_selecting:
            is_riichi_selecting,
        riichi_discard_ids:
            riichi_discard_ids,
        select_tile:
            select_tile,
        discard_tile:
            discard_tile,
        cancel_selection:
            cancel_selection,
        select_action:
            select_action,
        submit_action:
            submit_action,
        cancel_action:
            cancel_action,
        pass_action:
            pass_action,
        advance_test_turn:
            advance_test_turn,
        load_declaration_test,
        reset_game:
            reset_game
    };
}