import { get_riichi_presentation } from "../services/game_riichi";
import PlayerTitle, { use_player_title } from "./player_title";
import { get_player, request as feature_request } from "../services/auth";
import { UiButton, UiClose } from "./ui_controls";
import { createPortal } from "react-dom";
import use_game_sounds from "../hooks/use_game_sounds";
import { GameEmoteBubble, GameEmoteMenu, use_game_emotes } from "./game_emotes";
import { get_emote_member } from "../config/rin_emotes";
import { ProfilePortrait } from "./profile_frame";
import ProfilePreview from "./profile_preview";
import { get_matches } from "../services/matches";
import Entry from "../pages/entry";
import StarGauge from "./star_gauge";
import { get_waiting_tiles } from "../services/game_hand";
import WinnerArt from "./winner_art";
import { get_settings } from "../services/settings";
import { get_equipped_skins, get_display_profile, skin_catalog, use_skin_revision } from "../services/skins";
import KyuushuButton from "./kyuushu_button";
import { get_furiten_reason } from "../services/game_furiten";

import MatchResult, { ResultScreen } from "./match_result";

import RoundStatus from "./round_status";

import {
    useLayoutEffect,
    useEffect,
    useState,
    useRef
} from "react";

import gsap from "gsap";

import MahjongTile from "./mahjong_tile";
import { get_dora_tiles } from "../services/game_dora";
import { get_tile_order } from "../services/tile";

function is_dora_tile(tile, indicators = []) {
    return Boolean(tile && get_dora_tiles(indicators).some(
        (dora) => get_tile_order(dora) === get_tile_order(tile)
    ));
}

function DoraPreview({ indicators = [], label = "실제 도라" }) {
    const tiles = get_dora_tiles(indicators);

    return (
        <div className="game_dora_preview">
            <span>{label}</span>
            <div className="game_dora_preview_tiles">
                {tiles.map((tile, index) => (
                    <MahjongTile key={index} tile={tile} size="small" is_dora={true} />
                ))}
            </div>
        </div>
    );
}

import use_test_game from "../hooks/use_test_game";

import use_riichi_auto_discard from "../hooks/use_riichi_auto_discard";

import {
    can_discard_tile
} from "../services/game_meld";

import {
    get_tile_name
} from "../services/tile";

import {
    get_score_name
} from "../services/game_score";

import {
    get_abortive_draw_name
} from "../services/game_abortive_draw";

import "../styles/components/_game_interaction.scss";
import "../styles/components/_game_position.scss";
import "../styles/components/_game_dealer.scss";
import "../styles/components/_game_skin_display.scss";
import "../styles/components/_game_extra.scss";
import "../styles/components/_pastel_arena.scss";
import "../styles/components/_pastel_arena_ui.scss";
import "../styles/components/_arena_hud.scss";

const seat_positions = [
    "bottom",
    "right",
    "top",
    "left"
];

const wind_characters = {
    east: "동",
    south: "남",
    west: "서",
    north: "북"
};

const wind_names = {
    east: "동",
    south: "남",
    west: "서",
    north: "북"
};

const action_names = {
    chi: "치",
    pon: "퐁",
    kan: "깡",
    daiminkan: "대명깡",
    ankan: "안깡",
    kakan: "가깡",
    riichi: "리치",
    ron: "론",
    tsumo: "쯔모"
};

const result_names = {
    ron: "론",
    tsumo: "쯔모",
    exhaustive_draw: "유국",
    abortive_draw: "도중유국"
};

function format_score(score) {
    return Number(score).toLocaleString("ko-KR");
}

function get_player_profile_skin(player) {
    if (player.is_bot || player.is_ai) {
        return null;
    }

    const assigned_skin = skin_catalog.find(
        (skin) => skin.category === "profile" && skin.id === player.profile_skin_id
    );
    if (player.is_local) {
        return get_display_profile({ ...player, ...get_player() }, get_equipped_skins().profile);
    }

    return get_display_profile(player, assigned_skin ?? null);
}

function ProfileSkinImage({ skin }) {
    return skin.image ? <ProfilePortrait skin={skin} /> : skin.symbol;
}

function PlayerInformation({
    player,
    position,
    is_current,
    on_profile,
    emote_id
}) {
    const equipped_title = use_player_title(player.id, Boolean(player.is_local), Boolean(player.is_bot || player.is_ai));
    const profile_skin = get_player_profile_skin(player);
    const is_dealer =
        player.seat_wind === "east";

    const class_name = [
        "game_player",
        `game_player_${position}`,
        is_current ? "is_current" : "",
        player.is_riichi ? "is_riichi" : "",
        player.is_bot || player.is_ai ? "is_ai_seat" : player.is_local ? "is_local_seat" : "",
        is_dealer ? "is_dealer" : ""
    ].filter(Boolean).join(" ");

    return (
        <div className={class_name}>
            <button className="game_player_profile_hit" type="button" aria-label={`${player.nickname} 프로필 보기`} onClick={(event) => on_profile(player.id, event.currentTarget)} />
            <span className="game_player_starlight" aria-hidden="true">
                <svg viewBox="0 0 16 16" focusable="false"><path d="M8 0C8.8 5.4 10.6 7.2 16 8c-5.4.8-7.2 2.6-8 8C7.2 10.6 5.4 8.8 0 8c5.4-.8 7.2-2.6 8-8Z" /></svg>
                <svg viewBox="0 0 16 16" focusable="false"><path d="M8 0C8.8 5.4 10.6 7.2 16 8c-5.4.8-7.2 2.6-8 8C7.2 10.6 5.4 8.8 0 8c5.4-.8 7.2-2.6 8-8Z" /></svg>
            </span>
            <GameEmoteBubble emote_id={emote_id} member={get_emote_member(profile_skin, player)} />
            <div className="game_player_avatar" aria-hidden="true" style={profile_skin && !profile_skin.image ? { background: profile_skin.color } : undefined}>
                {player.is_bot || player.is_ai
                    ? "AI"
                    : profile_skin ? <ProfileSkinImage skin={profile_skin} /> : player.nickname?.slice(0, 1) || "✦"}
            </div>

            <div className="game_player_information">
                <div className="game_player_name">
                    <span className="game_player_wind arena_seat_wind" data-wind={player.seat_wind} aria-label={is_dealer ? "동 · 선" : wind_characters[player.seat_wind]}>
                        {wind_characters[player.seat_wind]}
                    </span>

                    {is_dealer && <span className="game_dealer_badge">선</span>}
                    {player.oshi_mark && <span className="game_player_oshi">{player.oshi_mark}</span>}
                </div>

                <div className="game_player_identity">
                    <PlayerTitle title={equipped_title} />
                    <strong className="game_player_nickname" title={player.nickname}>{player.nickname}</strong>
                </div>
                <div className="game_player_score">
                    {format_score(player.score)}
                </div>
                {player.is_local && (
                    <span className="game_player_turn_slot" role="status" aria-atomic="true">
                        {is_current && <span className="game_player_turn_badge">내 차례</span>}
                    </span>
                )}
                {player.is_riichi && (
                    <div className="game_player_status">
                        <span className="game_player_riichi">
                            {player.is_double_riichi
                                ? "더블 리치"
                                : "리치"}
                        </span>

                        {player.is_local && (
                            <span className="game_player_auto_discard" aria-label="자동 타패 활성화">
                                자동 타패
                            </span>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}

function PlayerHand({
    player,
    position,
    is_local_turn,
    selected_tile_id,
    selected_action,
    is_riichi_selecting,
    riichi_discard_ids,
    call_tile_ids = [],
    call_preview_ids = [],
    danger_tile_ids = [],
    dora_indicators = [],
    preview_scope,
    on_select
}) {
    const [preview, set_preview] = useState(null);
    const can_preview = player.is_local && !is_local_turn && preview_scope != null;

    function is_previewed(tile) {
        return call_preview_ids.includes(tile.id) || (can_preview && preview?.scope === preview_scope && preview?.id === tile.id);
    }

    function handle_tile(tile) {
        if (!tile) return;
        if (can_preview) {
            set_preview(is_previewed(tile) ? null : { scope: preview_scope, id: tile.id });
        } else if (!is_tile_disabled(tile)) {
            on_select(tile);
        }
    }
    const class_name = [
        "game_hand",
        player.is_local ? "is_local_hand" : "",
        `game_hand_${position}`,
        player.is_local && !is_local_turn
            ? "is_waiting"
            : "",
        player.is_local && is_riichi_selecting
            ? "is_riichi_selecting"
            : ""
    ].filter(Boolean).join(" ");

    function is_tile_disabled(tile) {
        if (
            !is_local_turn ||
            selected_action ||
            !(player.legal_discard_ids ? player.legal_discard_ids.includes(tile.id) : can_discard_tile(player, tile))
        ) {
            return true;
        }

        if (
            is_riichi_selecting &&
            !riichi_discard_ids.includes(tile.id)
        ) {
            return true;
        }

        return false;
    }

    if (player.is_local) {
        return (
            <div className={class_name}>
                {player.hand.map(
                    (tile) => (
                        <MahjongTile
                            key={tile.id}
                            tile={tile}
                            is_danger={danger_tile_ids.includes(tile.id)}
                            is_call_candidate={call_tile_ids.includes(tile.id) || (is_riichi_selecting && riichi_discard_ids.includes(tile.id))}
                            is_dora={is_dora_tile(tile, dora_indicators)}
                            is_selected={
                                selected_tile_id === tile.id
                            }
                            is_preview={is_previewed(tile)}
                            is_preview_control={can_preview}
                            is_disabled={!can_preview && is_tile_disabled(tile)}
                            on_click={handle_tile}
                        />
                    )
                )}

                {player.drawn_tile && (
                    <MahjongTile
                        key={player.drawn_tile.id}
                        tile={player.drawn_tile}
                        is_danger={danger_tile_ids.includes(player.drawn_tile.id)}
                        is_call_candidate={call_tile_ids.includes(player.drawn_tile.id) || (is_riichi_selecting && riichi_discard_ids.includes(player.drawn_tile.id))}
                        is_dora={is_dora_tile(player.drawn_tile, dora_indicators)}
                        is_drawn={true}
                        is_selected={
                            selected_tile_id ===
                            player.drawn_tile.id
                        }
                        is_preview={is_previewed(player.drawn_tile)}
                        is_preview_control={can_preview}
                        is_disabled={!can_preview && is_tile_disabled(player.drawn_tile)}
                        on_click={handle_tile}
                    />
                )}
            </div>
        );
    }

    return (
        <div className={class_name}>
            {player.hand.map(
                (tile) => (
                    <div
                        key={tile.id}
                        className="game_tile_placeholder is_back"
                    />
                )
            )}

            {player.drawn_tile && (
                <div
                    className="game_tile_placeholder is_back is_drawn"
                />
            )}
        </div>
    );
}

function MeldGroup({
    meld,
    player_index,
    dora_indicators = []
}) {
    const called_tile = meld.tiles.find(
        (tile) => tile.id === meld.called_tile_id
    ) ?? meld.tiles[meld.called_tile_index];

    const added_tile =
        meld.type === "kakan"
            ? meld.tiles[meld.tiles.length - 1]
            : null;

    const tiles = meld.tiles.filter(
        (tile) =>
            tile.id !== called_tile?.id &&
            tile.id !== added_tile?.id
    );

    if (called_tile) {
        const relative_index =
            (
                meld.from_player_index -
                player_index +
                4
            ) % 4;

        let called_index = tiles.length;

        if (relative_index === 3) {
            called_index = 0;
        }

        if (relative_index === 2) {
            called_index = 1;
        }

        tiles.splice(
            called_index,
            0,
            called_tile
        );
    }

    return (
        <div className="game_meld_group">
            {tiles.map(
                (tile, index) => {
                    const is_called =
                        tile.id === called_tile?.id;

                    const is_hidden =
                        meld.type === "ankan" &&
                        (
                            index === 0 ||
                            index === tiles.length - 1
                        );

                    const class_name = [
                        "game_meld_tile",
                        is_called ? "is_called" : ""
                    ].filter(Boolean).join(" ");

                    return (
                        <div
                            key={tile.id}
                            className={class_name}
                        >
                            <MahjongTile
                                tile={tile}
                                size="small"
                                is_back={is_hidden}
                                is_dora={is_dora_tile(tile, dora_indicators)}
                            />

                            {is_called && added_tile && (
                                <div className="game_meld_added">
                                    <MahjongTile
                                        tile={added_tile}
                                        is_dora={is_dora_tile(added_tile, dora_indicators)}
                                        size="small"
                                    />
                                </div>
                            )}
                        </div>
                    );
                }
            )}
        </div>
    );
}

function PlayerMelds({
    player,
    player_index,
    position,
    dora_indicators = []
}) {
    if (!player.melds.length) {
        return null;
    }

    return (
        <div
            className={`game_melds game_melds_${position}`}
        >
            {player.is_local && <small>공개패</small>}
            {[...player.melds].reverse().map(
                (meld, index) => (
                    <MeldGroup
                        key={meld.id || index}
                        meld={meld}
                        player_index={player_index}
                        dora_indicators={dora_indicators}
                    />
                )
            )}
        </div>
    );
}

function DiscardArea({
    player,
    position,
    last_discard,
    call_target_id,
    dora_indicators = []
}) {
    const visible_discards = player.discards.filter(
        (discard) => !discard.is_called
    );

    const slot_count = Math.max(
        18,
        Math.ceil(
            visible_discards.length / 6
        ) * 6
    );

    const called_riichi_discard = player.discards.find(
        (discard) =>
            discard.is_called &&
            discard.is_riichi_declaration
    );

    let replacement_riichi_id = null;

    if (called_riichi_discard) {
        const replacement = visible_discards.find(
            (discard) =>
                discard.turn_number >
                called_riichi_discard.turn_number
        );

        replacement_riichi_id =
            replacement?.tile.id || null;
    }

    return (
        <div
            className={`game_discards game_discards_${position}`}
        >
            {Array.from(
                { length: slot_count },
                (_, index) => {
                    const discard =
                        visible_discards[index];

                    const is_latest =
                        Boolean(discard) &&
                        discard.tile.id ===
                        last_discard?.tile.id;

                    const is_riichi_declaration =
                        Boolean(discard) &&
                        (
                            discard.is_riichi_declaration ||
                            discard.tile.id ===
                            replacement_riichi_id
                        );

                    const class_name = [
                        "game_discard_slot",
                        discard ? "is_filled" : "",
                        is_latest ? "is_latest" : "",
                        discard && call_target_id != null && discard.tile.id === call_target_id ? "is_call_target" : "",
                        is_riichi_declaration
                            ? "is_riichi_declaration"
                            : ""
                    ].filter(Boolean).join(" ");

                    return (
                        <div
                            key={index}
                            className={class_name}
                            data-discard-kind={discard ? (discard.is_tsumogiri ? "tsumogiri" : "tedashi") : undefined}
                        >
                            {discard && (
                                <MahjongTile
                                    key={discard.tile.id}
                                    tile={discard.tile}
                                    size="small"
                                    is_dora={is_dora_tile(discard.tile, dora_indicators) || Boolean(discard.tile.is_red)}
                                />
                            )}
                        </div>
                    );
                }
            )}
        </div>
    );
}

function TableCenter({ game }) {
    return (
        <div className="game_table_center game_center_dashboard">
            {game.players.map((player, index) => {
                const position = seat_positions[index];
                const is_current = game.status === "playing" && game.current_player_index === index;
                return (
                    <div key={player.id} className={`game_center_seat game_center_seat_${position}${is_current ? " is_current" : ""}`}>
                        <span className="game_center_seat_wind arena_seat_wind" data-wind={player.seat_wind} aria-label={player.seat_wind === "east" ? "동 · 선" : wind_characters[player.seat_wind]}>
                            {wind_characters[player.seat_wind]}
                        </span>
                        <strong>{format_score(player.score)}</strong>
                    </div>
                );
            })}
            {game.players.map((player, index) => {
                const pending = game.pending_riichi?.player_index === index;
                return (player.is_riichi || pending) ? (
                    <i key={player.id} className={`arena_center_riichi_edge arena_center_riichi_edge_${seat_positions[index]}`} aria-hidden="true" />
                ) : null;
            })}
            <div className="game_center_core">
                <strong className="game_center_round_title">{wind_names[game.round_wind]}{game.round_number}국</strong>
                <span className="game_center_wall">
                    <span>남은 패</span>
                    <b>{game.live_wall.length}</b>
                </span>
            </div>
        </div>
    );
}

function ActionPanel({
    actions,
    selected_action,
    action_candidates,
    is_reaction_waiting,
    is_riichi_selecting,
    on_select,
    on_submit,
    on_preview,
    on_cancel,
    on_pass
}) {
    if (is_riichi_selecting) return null;

    if (selected_action) {
        return (
            <div className="game_actions is_selecting_call">
                <div className="game_actions_heading">
                    <strong>
                        {action_names[selected_action]} 조합 선택
                    </strong>

                    <UiButton ui_kind="action"
                        type="button"
                        onClick={on_cancel}
                    >
                        취소
                    </UiButton>
                </div>

                <div className="game_action_candidates">
                    {(selected_action === "chi" ? action_candidates.filter((candidate, index, all) => {
                        const key = (item) => JSON.stringify((item.tiles || []).map((tile) => [tile.type, tile.number, Boolean(tile.is_red)]).sort());
                        return !candidate.tiles?.length || all.findIndex((item) => key(item) === key(candidate)) === index;
                    }) : action_candidates).map(
                        (candidate, index) => (
                            <UiButton ui_kind="surface"
                                key={index}
                                type="button"
                                className="game_action_candidate"
                                onMouseEnter={() => on_preview(candidate)}
                                onMouseLeave={() => on_preview(null)}
                                onFocus={() => on_preview(candidate)}
                                onBlur={() => on_preview(null)}
                                onClick={() => {
                                    on_submit(candidate);
                                }}
                            >
                                <div className="game_action_candidate_tiles">
                                    {(candidate.tiles || []).map(
                                        (tile, tile_index) => (
                                            <MahjongTile
                                                key={`${tile.id}_${tile_index}`}
                                                tile={tile}
                                                size="small"
                                            />
                                        )
                                    )}
                                </div>

                                <span>
                                    {action_names[candidate.type]}
                                </span>
                            </UiButton>
                        )
                    )}
                </div>
            </div>
        );
    }

    const available_buttons = [];

    if (actions.chi?.length > 0) {
        available_buttons.push("chi");
    }

    if (actions.pon?.length > 0) {
        available_buttons.push("pon");
    }

    const kan_count =
        (actions.daiminkan?.length || 0) +
        (actions.ankan?.length || 0) +
        (actions.kakan?.length || 0);

    if (kan_count > 0) {
        available_buttons.push("kan");
    }

    if (actions.riichi?.length > 0) {
        available_buttons.push("riichi");
    }

    if (actions.ron?.length > 0) {
        available_buttons.push("ron");
    }

    if (actions.tsumo?.length > 0) {
        available_buttons.push("tsumo");
    }

    if (
        available_buttons.length === 0 &&
        !actions.kyuushu_kyuuhai?.length &&
        !is_reaction_waiting
    ) {
        return null;
    }

    return (
        <div className="game_actions">
            <div className="game_actions_buttons">
                {available_buttons.map(
                    (action_type) => (
                        <UiButton ui_kind="surface"
                            key={action_type}
                            type="button"
                            className={[
                                "game_action_button",
                                `game_action_button_${action_type}`
                            ].join(" ")}
                            onClick={() => {
                                on_select(action_type);
                            }}
                        >
                            {action_names[action_type]}
                        </UiButton>
                    )
                )}

                <KyuushuButton actions={actions} on_select={on_select} />

                {is_reaction_waiting && (
                    <UiButton ui_kind="surface"
                        type="button"
                        className="game_action_button game_action_button_pass"
                        onClick={on_pass}
                    >
                        패스
                    </UiButton>
                )}
            </div>
        </div>
    );
}

function GameControls({
    game,
    actions,
    is_local_turn,
    is_reaction_waiting,
    is_riichi_selecting,
    selected_action,
    selected_tile_id,
    on_discard,
    on_reset,
    on_cancel
}) {
    const current_player =
        game.players[game.current_player_index];

    const local_player =
        game.players[0];

    const is_auto_discarding =
        is_local_turn &&
        local_player.is_riichi &&
        Boolean(local_player.drawn_tile) &&
        !selected_action &&
        !is_riichi_selecting &&
        (actions.tsumo || []).length === 0 &&
        (actions.ankan || []).length === 0;

    let status = "";

    let description = "";

    if (game.status === "round_end") {
        status =
            result_names[game.round_result?.type] ||
            "대국 종료";

        description =
            game.round_result?.dealer_continues
                ? "선이 연장됩니다."
                : "다음 국으로 진행합니다.";
    } else if (is_riichi_selecting) {
        status = "리치 선언";

        description =
            "리치 가능한 패를 선택하세요.";
    } else if (selected_action) {
        status = "조합 선택";

        description =
            "사용할 패 조합을 선택하세요.";
    } else if (is_reaction_waiting) {
        status = "행동 선택";

        description =
            "행동을 고르거나 패스하세요.";
    } else if (is_auto_discarding) {
        status = "자동 타패";

        description =
            "뽑은 패를 자동으로 버려요.";
    } else if (is_local_turn) {
        status = "나의 차례";

        description =
            local_player.is_riichi
                ? "가능한 행동을 선택하세요."
                : "패를 골라 다시 누르거나 타패하세요.";
    } else if (game.turn_phase === "reaction") {
        status = "행동 확인 중";

        description =
            "상대의 행동을 확인 중이에요.";
    } else {
        status =
            `${current_player.nickname}의 차례`;

        description =
            game.turn_phase === "draw"
                ? "패를 가져오고 있습니다."
                : "타패를 기다리고 있습니다.";
    }

    return (
        <div className="game_interaction" data-local-turn={is_local_turn && game.status === "playing"}>
            <div className="game_interaction_status">
                <strong>
                    {status}
                </strong>

                <p>
                    {description}
                </p>
            </div>

            <div className="game_interaction_buttons">
                {game.status === "round_end" ? (
                    <UiButton ui_kind="action"
                        type="button"
                        className="is_primary"
                        onClick={on_reset}
                    >
                        다음 국
                    </UiButton>
                ) : (
                    <UiButton ui_kind={is_riichi_selecting ? "primary" : "action"}
                        type="button"
                        className="is_primary"
                        disabled={
                            !is_local_turn ||
                            !selected_tile_id ||
                            Boolean(selected_action) ||
                            is_auto_discarding
                        }
                        onClick={() => {
                            on_discard(
                                selected_tile_id
                            );
                        }}
                    >
                        {is_riichi_selecting
                            ? "선언"
                            : is_auto_discarding
                                ? "자동 타패 중"
                                : "타패"}
                    </UiButton>
                )}
                {is_riichi_selecting && <UiButton ui_kind="action" className="danger_action" type="button" onClick={on_cancel}>취소</UiButton>}
            </div>
        </div>
    );
}

function WinnerHand({
    player,
    winner,
    dora_indicators = []
}) {
    return (
        <div className="game_result_hand">
            <div className="game_result_concealed">
                {player.hand.map(
                    (tile) => (
                        <MahjongTile
                            key={tile.id}
                            tile={tile}
                            is_dora={is_dora_tile(tile, dora_indicators)}
                            size="small"
                        />
                    )
                )}

                <MahjongTile
                    tile={winner.winning_tile}
                    is_dora={is_dora_tile(winner.winning_tile, dora_indicators)}
                    size="small"
                    is_drawn={true}
                />
            </div>

            {player.melds.length > 0 && (
                <div className="game_result_melds">
                    {player.melds.map(
                        (meld, index) => (
                            <MeldGroup
                                key={meld.id || index}
                                meld={meld}
                                player_index={winner.player_index}
                                dora_indicators={dora_indicators}
                            />
                        )
                    )}
                </div>
            )}
        </div>
    );
}

function WinnerIdentity({ player }) {
    const profile_skin = get_player_profile_skin(player);

    return (
            <div className="game_result_winner_heading">
                <div>
                    {profile_skin && (
                        <span className="winner_profile_skin" style={{ background: profile_skin.color }}>
                            <ProfileSkinImage skin={profile_skin} />
                        </span>
                    )}
                    <span>
                        {wind_characters[player.seat_wind]}
                    </span>

                    <strong>
                        <span className="player_display_name">{player.oshi_mark && <span className="player_display_oshi">{player.oshi_mark}</span>}<span>{player.nickname}</span></span>
                    </strong>

                    {player.seat_wind === "east" && (
                        <span className="game_dealer_badge">
                            선
                        </span>
                    )}
                </div>

            </div>
    );
}

function WinnerResult({
    game,
    winner,
    show_identity = false
}) {
    const player =
        game.players[winner.player_index];

    const evaluation =
        winner.evaluation;

    const score =
        winner.score;

    const is_dealer = score?.is_dealer ?? (player?.seat_wind === "east");
    const win_type = score?.win_type ?? game.round_result?.type;
    const base_points = score?.base_points;
    const round_payment = (value) => Math.ceil(value / 100) * 100;
    const calculated_hand = Number.isFinite(base_points) && base_points > 0
        ? (win_type === "tsumo"
            ? (is_dealer ? round_payment(base_points * 2) * 3 : round_payment(base_points * 2) + round_payment(base_points) * 2)
            : round_payment(base_points * (is_dealer ? 6 : 4)))
        : null;
    const honba_bonus = score?.honba_bonus ?? score?.honba_points ?? ((game.honba ?? 0) * 300);
    const provided_riichi = score?.riichi_bonus ?? score?.riichi_points;
    const hand_points = calculated_hand ?? score?.hand_points ?? (Number.isFinite(score?.payment_total)
        ? Math.max(0, score.payment_total - honba_bonus)
        : Number.isFinite(score?.total_points)
            ? Math.max(0, score.total_points - honba_bonus - (provided_riichi ?? 0))
            : null);
    const riichi_bonus = provided_riichi ?? (hand_points !== null && Number.isFinite(score?.total_points)
        ? Math.max(0, score.total_points - hand_points - honba_bonus)
        : 0);

    const dora_result =
        {
            ...evaluation?.dora,
            dora_indicators: game.dora_indicators?.length ? game.dora_indicators : evaluation?.dora?.dora_indicators || [],
            ura_dora_indicators: evaluation?.dora?.ura_dora_indicators || []
        };

    const result_yaku = [...(evaluation?.yaku || [])];
    const bonus_types = [
        { id: "dora", name: "도라" },
        { id: "red_dora", name: "적도라" },
        { id: "ura_dora", name: "뒷도라" }
    ];

    if (!evaluation?.yakuman && !score?.yakuman) {
        for (const bonus of bonus_types) {
            const existing = result_yaku.find((item) => item.id === bonus.id || item.name === bonus.name || (bonus.id === "ura_dora" && item.name === "우라도라"));
            const count = Number(evaluation?.dora?.[bonus.id] ?? existing?.han ?? 0);

            if (existing) {
                result_yaku.splice(result_yaku.indexOf(existing), 1);
            }

            if (Number.isInteger(count) && count > 0) {
                result_yaku.push({ ...bonus, han: count, is_bonus: true });
            }
        }
    }

    return (
        <div className="game_result_winner">
            {show_identity && <WinnerIdentity player={player} />}

            <div className="game_result_hand_layout">
                <div className="game_result_hand_main">
                    <WinnerHand
                        player={player}
                        winner={winner}
                        dora_indicators={[...(dora_result?.dora_indicators || []), ...(dora_result?.ura_dora_indicators || [])]}
                    />

                    <div className="game_result_winning_tile">
                        화료패: {get_tile_name(winner.winning_tile)}
                    </div>

                </div>
                {dora_result.dora_indicators.length > 0 && (
                    <div className="game_result_dora">
                        <div className="game_result_dora_group">
                            <span>도라 표시패</span>

                            <div className="game_result_dora_tiles">
                                {(dora_result.dora_indicators || []).map(
                                    (tile) => (
                                        <MahjongTile
                                            key={tile.id}
                                            tile={tile}
                                            size="small"
                                        />
                                    )
                                )}
                            </div>
                        </div>

                        <div className="game_result_dora_group">
                            <span>실제 도라</span>
                            <div className="game_result_dora_tiles">
                                {get_dora_tiles(dora_result.dora_indicators || []).map((tile, index) => (
                                    <MahjongTile key={index} tile={tile} size="small" is_dora={true} />
                                ))}
                            </div>
                        </div>

                        {(dora_result.ura_dora_indicators || []).length > 0 && (
                            <div className="game_result_dora_group">
                                <span>뒷도라 표시패</span>

                                <div className="game_result_dora_tiles">
                                    {dora_result.ura_dora_indicators.map(
                                        (tile) => (
                                            <MahjongTile
                                                key={tile.id}
                                                tile={tile}
                                                size="small"
                                            />
                                        )
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                )}

            </div>

            <div className="game_result_yaku">
                {result_yaku.map(
                    (item) => (
                        <div
                            key={item.id}
                            className="game_result_yaku_item"
                        >
                            <span>
                                {item.name}{item.is_bonus ? ` ×${item.han}` : ""}
                            </span>

                            <strong>
                                {item.yakuman > 0
                                    ? `${item.yakuman}배 역만`
                                    : `${item.han}판`}
                            </strong>
                        </div>
                    )
                )}
            </div>

            {(!evaluation?.yaku?.length || !score) && (
                <div className="game_result_score_detail">
                    일부 화료 상세 정보가 제공되지 않았습니다.
                </div>
            )}
            {score && (
            <div className="game_result_total">
                <span>
                    {get_score_name(score)}
                    {score.limit_name && !score.yakuman && Number.isFinite(score.han) && Number.isFinite(score.fu) && (
                        <small className="game_result_score_detail">
                            {score.han}판 · {score.fu}부
                        </small>
                    )}
                </span>

                <div className="game_result_points_inline">
                    <strong>
                        {hand_points === null ? "점수 미제공" : `${format_score(hand_points)}점`}
                    </strong>
                    {honba_bonus > 0 && (
                        <div className="game_result_points_bonus">
                            <span>본장</span>
                            <b>+{format_score(honba_bonus)}</b>
                        </div>
                    )}
                    {riichi_bonus > 0 && (
                        <div className="game_result_points_bonus">
                            <span>리치 공탁금</span>
                            <b>+{format_score(riichi_bonus)}</b>
                        </div>
                    )}
                </div>
            </div>
            )}
        </div>
    );
}

function DrawResult({
    game
}) {
    const tenpai_indices =
        game.round_result?.tenpai_indices || [];

    return (
        <div className="game_result_draw">
            {game.players.map(
                (player, index) => {
                    const is_tenpai =
                        tenpai_indices.includes(index);
                    const waiting_tiles = is_tenpai
                        ? get_waiting_tiles(player.hand || [], player.melds || [])
                        : [];

                    return (
                        <div
                            key={player.id}
                            className={[
                                "game_result_draw_player",
                                is_tenpai ? "is_tenpai" : ""
                            ].filter(Boolean).join(" ")}
                        >
                            <div className="game_result_draw_heading">
                                <strong>
                                    <span className="player_display_name">{player.oshi_mark && <span className="player_display_oshi">{player.oshi_mark}</span>}<span>{player.nickname}</span></span>
                                </strong>

                                <span className="game_draw_status">
                                    {is_tenpai
                                        ? "텐파이"
                                        : "노텐"}
                                </span>
                            </div>

                            {is_tenpai && (
                                <div className="game_result_hand">
                                    <div className="game_result_concealed">
                                        {player.hand.map(
                                            (tile) => (
                                                <MahjongTile
                                                    key={tile.id}
                                                    tile={tile}
                                                    size="small"
                                                />
                                            )
                                        )}
                                    </div>

                                    <div className="game_result_melds">
                                        {player.melds.map(
                                            (meld, meld_index) => (
                                                <MeldGroup
                                                    key={meld.id || meld_index}
                                                    meld={meld}
                                                    player_index={index}
                                                />
                                            )
                                        )}
                                    </div>
                                </div>
                            )}
                            {is_tenpai && waiting_tiles.length > 0 && (
                                <div className="game_draw_waits">
                                    <span>대기패</span>
                                    {waiting_tiles.map((tile, tile_index) => (
                                        <MahjongTile key={tile_index} tile={tile} size="small" />
                                    ))}
                                </div>
                            )}
                        </div>
                    );
                }
            )}
        </div>
    );
}

function ScoreChanges({
    game
}) {
    const changes =
        game.round_result?.score_changes ||
        [0, 0, 0, 0];

    return (
        <div className="game_result_scores">
            {game.players.map(
                (player, index) => {
                    const raw = Array.isArray(changes)
                        ? (changes.find((item) => item?.player_id === player.id) ?? changes[index])
                        : changes[player.id];
                    const value = typeof raw === "object" && raw !== null
                        ? raw.delta ?? raw.change ?? raw.score_change ?? raw.points_change
                        : raw;
                    const change = value == null || !Number.isFinite(Number(value)) ? null : Number(value);

                    const class_name = [
                        "game_result_score_change",
                        change > 0 ? "is_positive" : "",
                        change < 0 ? "is_negative" : ""
                    ].filter(Boolean).join(" ");

                    return (
                        <div
                            key={player.id}
                            className={`game_result_score_player${game.round_result?.winners?.some((winner) => winner.player_index === index) ? " is_winner" : ""}`}
                        >
                            <span>
                                {wind_characters[player.seat_wind]}
                            </span>

                            <strong>
                                <span className="player_display_name">{player.oshi_mark && <span className="player_display_oshi">{player.oshi_mark}</span>}<span>{player.nickname}</span></span>
                            </strong>

                            <span className={class_name}>
                                {change > 0 ? "+" : ""}
                                {change === null ? "0" : change === 0 ? "±0" : format_score(change)}
                            </span>

                            <strong>
                                {format_score(player.score)}
                            </strong>
                        </div>
                    );
                }
            )}
        </div>
    );
}

export function RoundResult({
    game,
    on_next
}) {
    if (game.status !== "round_end" || !game.round_result) return null;

    const result = game.round_result;
    const winners = result.winners || [];
    const is_abortive_draw = result.type === "abortive_draw";
    const result_name = is_abortive_draw
        ? get_abortive_draw_name(result.reason)
        : result_names[result.type] || "대국 종료";
    const art_index = winners[0]?.player_index ?? (is_abortive_draw && result.reason === "kyuushu_kyuuhai" ? result.player_index : null);
    const art_player = Number.isInteger(art_index) ? game.players[art_index] : null;
    const ready_ids = game.round_ready_ids ?? [];
    const humans = game.players.filter((player) => !player.is_bot && !player.is_ai);
    const ready_count = humans.filter((player) => ready_ids.includes(player.id)).length;
    const is_waiting = ready_ids.includes(game.players.find((player) => player.is_local)?.id);

    return (
        <ResultScreen
            title={result_name}
            eyebrow="국 결과"
            context={`${wind_names[game.round_wind] ?? ""}${game.round_number}국 · ${game.honba}본장`}
            art_player={art_player}
            hero_detail={winners.length === 1 && art_player && <><span>화료</span><strong>{art_player.nickname}</strong></>}
            footer={
                <>
                    <small>{result.dealer_continues ? "선 연장" : "선 교대"}</small>
                    <div className="nova_result_ready">
                        {Array.isArray(game.round_ready_ids) && (
                            <span role="status">
                                <span className="nova_result_ready_dots">
                                    {humans.map((player) => {
                                        const confirmed = ready_ids.includes(player.id);
                                        const label = `${player.nickname}: ${confirmed ? "확인 완료" : "확인 대기"}`;
                                        return <i key={player.id} data-ready={confirmed} role="img" aria-label={label} title={label} />;
                                    })}
                                </span>
                                {ready_count} / {humans.length}명 확인 완료
                            </span>
                        )}
                        <UiButton ui_kind="primary" className="arena_next_round" onClick={on_next} disabled={is_waiting}>
                            {is_waiting ? "다른 플레이어 확인 대기 중" : "다음 국 진행"}
                        </UiButton>
                    </div>
                </>
            }
        >
            {winners.length > 0 && (
                <section aria-label="화료 상세" className="nova_result_round_detail">
                    <div className="nova_result_heading"><h3>화료 상세</h3></div>
                    {winners.map((winner) => (
                        <WinnerResult key={winner.player_index} game={game} winner={winner} show_identity={winners.length > 1} />
                    ))}
                </section>
            )}
            {result.type === "exhaustive_draw" && (
                <section className="nova_result_round_detail">
                    <div className="nova_result_heading">
                        <h3>유국</h3>
                        <span>텐파이 {(result.tenpai_indices || []).length}명 / 노텐 {game.players.length - (result.tenpai_indices || []).length}명</span>
                    </div>
                    <DrawResult game={game} />
                </section>
            )}
            {is_abortive_draw && (
                <div className="nova_result_note">
                    <strong>도중유국 · 노텐 벌부 없음</strong>
                    <span>선은 연장되며 리치 공탁금은 다음 국으로 이월됩니다.</span>
                </div>
            )}
            <section aria-label="점수 변동">
                <div className="nova_result_heading"><h3>점수 변동</h3><span>증감 / 현재 점수</span></div>
                <ScoreChanges game={game} />
            </section>
        </ResultScreen>
    );
}

export function WinDeclaration({ type, player, label }) {
    const [cutin_particles, set_cutin_particles] = useState([]);
    useEffect(() => {
        set_cutin_particles(Array.from({ length: 48 }, (_, index) => ({
            id: index,
            symbol: ["✦", "✧", "◇", "·"][index % 4],
            x: 4 + Math.random() * 92,
            y: 5 + Math.random() * 90,
            size: 7 + Math.random() * 23,
            delay: 80 + Math.random() * 420,
            drift: 18 + Math.random() * 65
        })));
    }, []);
    return createPortal(
        <div className={`pastel_win_cutin pastel_win_cutin_${type}`} role="status">
            <WinnerArt player={player} compact />
            <div className="pastel_win_cutin_label">
                <span>{player?.nickname || "대국 종료"}</span>
                <strong>{label}</strong>
            </div>
            <div className="pastel_win_cutin_particles" aria-hidden="true">
                {cutin_particles.map((particle) => (
                    <i key={particle.id} style={{
                        "--particle_x": `${particle.x}%`,
                        "--particle_y": `${particle.y}%`,
                        "--particle_size": `${particle.size}px`,
                        "--particle_delay": `${particle.delay}ms`,
                        "--particle_drift": `${particle.drift}px`
                    }}>{particle.symbol}</i>
                ))}
            </div>
        </div>,
        document.body
    );
}

export default function GameTable({
    players,
    game_mode = "hanchan",
    is_declaration_test = false
}) {
    const controller = use_test_game(players, game_mode, is_declaration_test);
    return <GameTableView controller={controller} is_declaration_test={is_declaration_test} />;
}

export function GameTableView({
    controller,
    server_mode = false,
    players,
    game_mode = "hanchan",
    is_declaration_test = false,
    skip_initial_entry = false
}) {
    use_skin_revision();
    const table_ref = useRef(null);
    const [profile_id, set_profile_id] = useState(null);
    const profile_trigger = useRef(null);
    function close_profile() {
        const trigger = profile_trigger.current;
        profile_trigger.current = null;
        set_profile_id(null);
        if (trigger) requestAnimationFrame(() => trigger.isConnected && trigger.focus({ preventScroll: true }));
    }

    const [dev_actor, set_dev_actor] = useState(0);
    const [dev_host, set_dev_host] = useState(null);

    useLayoutEffect(() => {
        const header = table_ref.current?.closest(".game")?.querySelector(".game_header");
        if (is_declaration_test) {
            set_dev_host(header?.querySelector(".game_header_actions") ?? null);
        }
    }, [is_declaration_test]);
    const [clock_now, set_clock_now] = useState(Date.now);
    const [server_offset, set_server_offset] = useState(() => Number.isFinite(controller.game.server_now) ? controller.game.server_now - Date.now() : 0);
    useEffect(() => {
        const timer = window.setInterval(() => set_clock_now(Date.now()), 100);
        return () => window.clearInterval(timer);
    }, []);
    useEffect(() => {
        const close = (event) => { if (event.key === "Escape" && profile_trigger.current && !document.querySelector('dialog[aria-label="프로필 이미지 확대"][open]')) close_profile(); };
        window.addEventListener("keydown", close);
        return () => window.removeEventListener("keydown", close);
    }, []);

    const {
        game,
        actions,
        action_candidates,
        selected_action,
        selected_tile_id,
        is_local_turn,
        is_reaction_waiting,
        is_riichi_selecting,
        riichi_discard_ids,
        select_tile,
        discard_tile,
        select_action,
        submit_action,
        cancel_action,
        pass_action,
        reset_game,
        load_declaration_test
    } = controller;

    const emote_player = game.players.find((player) => player.is_local);
    const emote_member = emote_player ? get_emote_member(get_player_profile_skin(emote_player), { ...emote_player, ...get_player() }) : null;
    const emote_state = use_game_emotes(game.room_id, emote_player?.id, server_mode && game.match_type !== "practice", emote_member);

    useLayoutEffect(() => {
        if (Number.isFinite(game.server_now)) {
            set_server_offset(game.server_now - Date.now());
        }
    }, [game.server_now]);
    const round_remaining = Math.max(0, (game.round_start_at ?? 0) - clock_now - server_offset);
    const initial_round_key = useRef(`${game.round_wind}_${game.round_number}_${game.honba}`);
    const suppress_initial_entry = skip_initial_entry && initial_round_key.current === `${game.round_wind}_${game.round_number}_${game.honba}`;
    const show_round_entry = server_mode && game.round_loading && round_remaining > 1200 && !suppress_initial_entry;
    const deal_key = `${game.round_wind}_${game.round_number}_${game.honba}_${game.dev_fixture_id ?? 0}`;
    useLayoutEffect(() => {
        if (!server_mode || !game.round_loading || show_round_entry || !get_settings().motion || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            return;
        }
        const context = gsap.context(() => {
            table_ref.current?.querySelectorAll(".game_hand").forEach((hand) => {
                gsap.fromTo(Array.from(hand.children), {
                    opacity: 0,
                    y: -24
                }, {
                    opacity: 1,
                    y: 0,
                    duration: 0.24,
                    stagger: 0.045,
                    ease: "power2.out",
                    force3D: false,
                    modifiers: {
                        y: (value) => `${Math.round(parseFloat(value))}px`
                    },
                    clearProps: "opacity,transform"
                });
            });
        }, table_ref);
        return () => context.revert();
    }, [server_mode, deal_key, game.round_loading, show_round_entry]);

    const [preview_candidate, set_preview_candidate] = useState(null);
    useEffect(() => {
        set_preview_candidate(null);
    }, [selected_action, game.turn_number, game.turn_phase]);
    const call_candidates = selected_action ? action_candidates : ["chi", "pon", "daiminkan", "ankan", "kakan"].flatMap((type) => actions[type] || []);
    const call_tile_ids = (preview_candidate ? [preview_candidate] : call_candidates).flatMap((candidate) => candidate.tile_ids || (candidate.tiles || []).map((tile) => tile.id));

    const local_player = game.players.find((player) => player.is_local);
    const furiten_reason = local_player && game.status === "playing"
        ? get_furiten_reason(local_player)
        : null;
    const waiting_tiles = local_player && game.status === "playing"
        ? get_waiting_tiles(
            selected_tile_id != null && !local_player.is_riichi
                ? [...local_player.hand, local_player.drawn_tile].filter((tile) => tile && tile.id !== selected_tile_id)
                : local_player.hand,
            local_player.melds || []
        ) : [];
    // Count only tiles known to the local player. Called discards and melds
    // represent the same physical tile, so count the meld only.
    const known_tiles = [
        ...(local_player?.hand || []),
        local_player?.drawn_tile,
        ...(game.dora_indicators || []),
        ...game.players.flatMap((player) => [
            ...(player.discards || []).filter((discard) => !discard.is_called).map((discard) => discard.tile),
            ...(player.melds || []).flatMap((meld) => meld.tiles || [])
        ])
    ].filter(Boolean);
    const known_counts = new Map();
    const known_ids = new Set();
    for (const tile of known_tiles) {
        const order = get_tile_order(tile);
        if (order < 0 || order >= 34 || (tile.id != null && known_ids.has(tile.id))) {
            continue;
        }
        if (tile.id != null) {
            known_ids.add(tile.id);
        }
        known_counts.set(order, (known_counts.get(order) || 0) + 1);
    }
    const [danger_hint, set_danger_hint] = useState(() => get_settings().danger_hint);
    useEffect(() => {
        const sync = () => set_danger_hint(get_settings().danger_hint);
        window.addEventListener("mahjong_settings_changed", sync);
        return () => window.removeEventListener("mahjong_settings_changed", sync);
    }, []);
    const danger_tile_ids = (is_declaration_test || danger_hint) && is_local_turn && !selected_action && !is_reaction_waiting && game.status === "playing" && local_player && !local_player.is_riichi
        ? [...local_player.hand, local_player.drawn_tile].filter(Boolean).filter((tile) => {
            const order = get_tile_order(tile);
            return game.players.some((opponent) => {
                if (opponent.is_local) return false;
                const discards = opponent.discards || [];
                const melds = opponent.melds || [];
                if (!opponent.is_riichi && melds.length < 2 && discards.length < 9) return false;
                const safe = new Set(discards.filter((discard) => discard.tile).map((discard) => get_tile_order(discard.tile)));
                if (safe.has(order)) return false;
                const remaining = 4 - (known_counts.get(order) || 0);
                let risk = opponent.is_riichi ? 3 : melds.length >= 2 ? 3 : 2;
                if (order >= 27) {
                    risk += remaining >= 2 ? 1 : -3;
                } else {
                    const rank = order % 9;
                    const patterns = [[rank - 2, rank - 1], [rank - 1, rank + 1], [rank + 1, rank + 2]].filter((pair) => pair.every((value) => value >= 0 && value < 9));
                    const base = order - rank;
                    const possible = patterns.filter((pair) => pair.every((value) => (known_counts.get(base + value) || 0) < 4));
                    if (!possible.length) risk -= 3;
                    if (rank >= 2 && rank <= 6) risk += 1;
                    if ((rank >= 3 && safe.has(order - 3)) || (rank <= 5 && safe.has(order + 3))) risk -= 1;
                }
                if (is_dora_tile(tile, game.dora_indicators) || tile.is_red) risk += 1;
                return risk >= 4;
            });
        }).map((tile) => tile.id)
        : [];
    const actor_by_id = game.last_action?.player_id == null
        ? -1
        : game.players.findIndex((player) => player.id === game.last_action.player_id);
    const last_action_index = actor_by_id >= 0 ? actor_by_id : game.last_action?.player_index;
    use_game_sounds(game, deal_key, local_player, last_action_index, is_declaration_test);
    const profile_player = game.players.find((player) => player.id === profile_id);
    const clock_active = Boolean(game.action_deadline) && game.clock_id === local_player?.id;
    const clock_left = Math.max(0, (game.action_deadline ?? (clock_now + server_offset)) - clock_now - server_offset);
    const clock_bank = clock_active ? game.clock_bank ?? 15000 : game.clock_remaining ?? 15000;
    const basic_time = clock_active ? Math.max(0, clock_left - clock_bank) : 5000;
    const extra_time = clock_active ? Math.min(clock_bank, clock_left) : clock_bank;

    use_riichi_auto_discard({
        game: game,
        actions: actions,
        discard_tile: discard_tile,
        selected_action: selected_action,
        is_riichi_selecting: is_riichi_selecting
    });

    const last_discard_id = game.last_discard?.tile?.id;
    const call_target_id = game.turn_phase === "reaction" && is_reaction_waiting &&
        ["chi", "pon", "daiminkan"].some((type) => actions[type]?.length > 0)
        ? last_discard_id
        : null;
    const previous_discard_ref = useRef(last_discard_id);

    useLayoutEffect(
        () => {
            const previous_id = previous_discard_ref.current;
            previous_discard_ref.current = last_discard_id;

            if (!last_discard_id || previous_id === last_discard_id || !get_settings().motion || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
                return;
            }

            const latest_slot = table_ref.current?.querySelector(".game_discard_slot.is_latest");
            const discard_area = latest_slot?.closest(".game_discards");
            const position = seat_positions.find((seat) => discard_area?.classList.contains(`game_discards_${seat}`));
            const hand = table_ref.current?.querySelector(`.game_hand_${position}`);
            const tile = latest_slot?.querySelector(":scope > .mahjong_tile");

            if (!hand || !tile?.animate) return;

            const origin = hand.getBoundingClientRect();
            const destination = latest_slot.getBoundingClientRect();
            const dx = origin.left + origin.width / 2 - destination.left - destination.width / 2;
            const dy = origin.top + origin.height / 2 - destination.top - destination.height / 2;
            const distance = Math.hypot(dx, dy) || 1;
            const travel = Math.min(19, Math.max(7, Math.min(destination.width, destination.height) * .64));
            const ratio = Math.min(1, travel / distance);
            // Move a visual-only copy. The real tile and its number never enter a moving or scaled layer.
            const matrix = new DOMMatrixReadOnly(getComputedStyle(discard_area).transform.replace(/^none$/, ""));
            const offset = new DOMPoint(dx * ratio, dy * ratio, 0, 0).matrixTransform(matrix.inverse());
            if (!Number.isFinite(offset.x) || !Number.isFinite(offset.y)) return;

            const flight = tile.cloneNode(true);
            flight.setAttribute("data-discard-flight", "");
            flight.setAttribute("aria-hidden", "true");
            flight.removeAttribute("aria-label");
            flight.removeAttribute("data-tile-kind");
            flight.querySelector(".mahjong_tile_label")?.remove();

            let landing;
            let fallback;
            const clear_flight = () => {
                window.clearTimeout(fallback);
                flight.remove();
                tile.removeAttribute("data-discard-landing");
            };
            try {
                latest_slot.appendChild(flight);
                tile.setAttribute("data-discard-landing", "");
                landing = flight.animate([
                    { translate: offset.x + "px " + offset.y + "px" },
                    { translate: "0px 0px" }
                ], {
                    duration: 185,
                    easing: "cubic-bezier(.19,.76,.32,1)"
                });
                landing.onfinish = clear_flight;
                landing.oncancel = clear_flight;
                fallback = window.setTimeout(clear_flight, 260);
            } catch {
                clear_flight();
                return;
            }

            return () => {
                landing.cancel();
                clear_flight();
            };
        },
        [last_discard_id]
    );

    useLayoutEffect(
        () => {
            if (!game.last_action) {
                return;
            }

            const position = seat_positions[
                last_action_index
            ];

            const context = gsap.context(
                () => {
                    if (
                        game.last_action.type === "riichi"
                    ) {
                        const stick =
                            table_ref.current?.querySelector(
                                `.arena_center_riichi_edge_${position}`
                            );

                        if (stick) {
                            gsap.fromTo(
                                stick,
                                {
                                    opacity: 0
                                },
                                {
                                    opacity: 1,
                                    duration: 0.35,
                                    ease: "power2.out"
                                }
                            );
                        }

                        return;
                    }

                    const meld_groups =
                        table_ref.current?.querySelectorAll(
                            `.game_melds_${position} .game_meld_group`
                        );

                    if (!meld_groups?.length) {
                        return;
                    }

                    const latest_meld =
                        meld_groups[meld_groups.length - 1];

                    gsap.fromTo(
                        latest_meld,
                        {
                            opacity: 0
                        },
                        {
                            opacity: 1,
                            clearProps: "opacity",
                            duration: 0.25,
                            ease: "power2.out"
                        }
                    );
                },
                table_ref
            );

            return () => {
                context.revert();
            };
        },
        [game.last_action?.type, game.last_action?.turn_number, last_action_index]
    );

    const call_types = ["chi", "pon", "kan", "daiminkan", "ankan", "kakan"];
    const action_type = game.last_action?.type;
    const call_key = call_types.includes(action_type) && Number.isInteger(last_action_index) && last_action_index >= 0
        ? `${deal_key}_${game.last_action.turn_number ?? game.turn_number}_${action_type}_${last_action_index}`
        : null;
    const [call_flash, set_call_flash] = useState(null);
    const seen_call_ref = useRef(null);
    const previous_melds_ref = useRef(null);

    useLayoutEffect(() => {
        const current_melds = game.players.map((player) => (player.melds || []).map((meld) => meld.type));
        const previous = previous_melds_ref.current;
        previous_melds_ref.current = { deal: deal_key, melds: current_melds };
        let confirmed_call = null;

        if (previous?.deal === deal_key) {
            current_melds.forEach((melds, player_index) => {
                melds.forEach((type, meld_index) => {
                    if (call_types.includes(type) && previous.melds[player_index]?.[meld_index] !== type) {
                        confirmed_call = {
                            key: `${deal_key}_meld_${player_index}_${meld_index}_${type}`,
                            deal: deal_key,
                            type,
                            player_index
                        };
                    }
                });
            });
        }

        const fresh_action = call_key && seen_call_ref.current !== call_key;
        seen_call_ref.current = call_key;

        if (confirmed_call) {
            set_call_flash(confirmed_call);
        } else if (fresh_action) {
            set_call_flash({
                key: call_key,
                deal: deal_key,
                type: action_type,
                player_index: last_action_index
            });
        }
    }, [game.players, call_key, deal_key, action_type, last_action_index]);

    useEffect(() => {
        if (!call_flash) {
            return;
        }

        const timer = window.setTimeout(() => {
            set_call_flash((current) => current?.key === call_flash.key ? null : current);
        }, 1100);

        return () => window.clearTimeout(timer);
    }, [call_flash]);

    const [riichi_flash, set_riichi_flash] = useState(null);
    const seen_riichi = useRef({ deal: deal_key, players: new Set() });
    const riichi_event = get_riichi_presentation(game, last_action_index);
    const riichi_actor = riichi_event?.player_index;
    const riichi_type = riichi_event?.type;

    useEffect(() => {
        if (seen_riichi.current.deal !== deal_key) {
            seen_riichi.current = { deal: deal_key, players: new Set() };
            set_riichi_flash(null);
        }
        if (riichi_actor == null || seen_riichi.current.players.has(riichi_actor)) return;
        seen_riichi.current.players.add(riichi_actor);
        set_riichi_flash({ deal: deal_key, type: riichi_type, player_index: riichi_actor });
    }, [deal_key, riichi_actor, riichi_type]);

    useEffect(() => {
        if (!riichi_flash) return;
        const timer = window.setTimeout(() => {
            set_riichi_flash((current) => current === riichi_flash ? null : current);
        }, 1800);
        return () => window.clearTimeout(timer);
    }, [riichi_flash]);

    const declaration = game.round_result && game.status === "round_end"
        ? { type: game.round_result.type, player_index: game.round_result.winners?.[0]?.player_index }
        : game.last_action && ["ron", "tsumo"].includes(action_type)
            ? { ...game.last_action, player_index: last_action_index }
            : riichi_flash?.deal === deal_key ? riichi_flash
            : call_flash?.deal === deal_key ? call_flash : null;
    const declaration_type = declaration?.type;
    const declaration_label = { ...action_names, double_riichi: "더블 리치", exhaustive_draw: "유국", abortive_draw: "도중유국" }[declaration_type];
    const declaration_major = ["riichi", "double_riichi", "ron", "tsumo", "exhaustive_draw", "abortive_draw"].includes(declaration_type);
    const is_riichi_declaration = ["riichi", "double_riichi"].includes(declaration_type);
    const is_win_declaration = ["ron", "tsumo"].includes(declaration_type);
    const declaration_key = declaration_label
        ? is_riichi_declaration
            ? `${deal_key}_riichi_${declaration.player_index}`
            : is_win_declaration
                ? `${deal_key}_finish_${declaration_type}_${declaration.player_index}`
                : declaration.key ?? `${deal_key}_${game.status}_${game.turn_number}_${declaration_type}_${declaration.player_index}`
        : null;
    const [finished_declaration_key, set_finished_declaration_key] = useState(null);

    const reduced_motion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const motion_enabled = get_settings().motion && !reduced_motion;
    const declaration_visible = Boolean(declaration_key && (motion_enabled || is_riichi_declaration || is_win_declaration || call_types.includes(declaration_type)) && finished_declaration_key !== declaration_key);
    const result_visible = game.status === "round_end" && !declaration_visible;

    useEffect(() => {
        if (!declaration_visible || is_riichi_declaration) return;
        const duration = is_win_declaration ? (reduced_motion ? 620 : 1750) : 1100;
        const timer = window.setTimeout(() => set_finished_declaration_key(declaration_key), duration);
        return () => window.clearTimeout(timer);
    }, [declaration_key, declaration_visible, is_win_declaration, is_riichi_declaration, reduced_motion]);




    return (
        <div
            ref={table_ref}
            className="game_table pastel_arena arena_live"
            onContextMenu={(event) => {
                event.preventDefault();
                event.stopPropagation();
            }}
            onPointerDownCapture={(event) => {
                if (event.button !== 0) {
                    event.preventDefault();
                    event.stopPropagation();
                }
            }}
            onAuxClickCapture={(event) => {
                event.preventDefault();
                event.stopPropagation();
            }}
            onPointerOver={(event) => {
                if (event.pointerType !== "mouse") return;
                const tile = event.target.closest(".is_local_hand .mahjong_tile[data-tile-kind]");
                const previous = event.relatedTarget instanceof Element
                    ? event.relatedTarget.closest(".is_local_hand .mahjong_tile[data-tile-kind]")
                    : null;
                if (!tile || tile.dataset.tileKind === previous?.dataset.tileKind) return;
                table_ref.current?.querySelectorAll(".game_discards .mahjong_tile[data-tile-kind]").forEach((discard) => {
                    discard.classList.toggle("is_matching_discard", discard.dataset.tileKind === tile.dataset.tileKind);
                });
            }}
            onPointerOut={(event) => {
                if (event.pointerType !== "mouse") return;
                const tile = event.target.closest(".is_local_hand .mahjong_tile[data-tile-kind]");
                const next = event.relatedTarget instanceof Element
                    ? event.relatedTarget.closest(".is_local_hand .mahjong_tile[data-tile-kind]")
                    : null;
                if (!tile || next) return;
                table_ref.current?.querySelectorAll(".is_matching_discard").forEach((discard) => discard.classList.remove("is_matching_discard"));
            }}
        >
            <div className="game_table_surface">
                <div className="game_table_border" />

                <TableCenter game={game} />
                {declaration_visible && ["riichi", "double_riichi"].includes(declaration_type) && (
                    <div key={declaration_key} className="game_declaration_flash is_riichi_flash arena_center_riichi" role="status">
                        <span>{game.players[declaration.player_index]?.nickname || "대국"}</span>
                        <strong>{declaration_label}</strong>
                    </div>
                )}




                {game.players.map(
                    (player, index) => (
                        <DiscardArea
                            key={player.id}
                            player={player}
                            position={seat_positions[index]}
                            last_discard={game.last_discard}
                            call_target_id={player.is_local ? null : call_target_id}
                            dora_indicators={game.dora_indicators}
                        />
                    )
                )}

                {game.players.map(
                    (player, index) => (
                        <div key={player.id} className={`game_seat_row game_seat_row_${seat_positions[index]}`}>
                            <PlayerHand
                                player={player}
                                position={seat_positions[index]}
                                is_local_turn={is_local_turn}
                                selected_tile_id={selected_tile_id}
                                selected_action={selected_action}
                                is_riichi_selecting={is_riichi_selecting}
                                riichi_discard_ids={riichi_discard_ids}
                                call_tile_ids={player.is_local ? call_tile_ids : []}
                                call_preview_ids={player.is_local && selected_action === "chi" && preview_candidate ? call_tile_ids : []}
                                danger_tile_ids={player.is_local ? danger_tile_ids : []}
                                dora_indicators={game.dora_indicators}
                                preview_scope={player.is_local && game.status === "playing" && !game.round_loading && !is_reaction_waiting ? `${deal_key}:${game.turn_number}:${game.current_player_index}` : null}
                                on_select={select_tile}
                            />
                            <PlayerMelds
                                player={player}
                                player_index={index}
                                position={seat_positions[index]}
                                dora_indicators={game.dora_indicators}
                            />
                        </div>
                    )
                )}
                <div className="arena_action_shelf">
                    <ActionPanel
                        actions={actions}
                        selected_action={selected_action}
                        action_candidates={action_candidates}
                        is_reaction_waiting={is_reaction_waiting}
                        is_riichi_selecting={is_riichi_selecting}
                        on_select={select_action}
                        on_submit={submit_action}
                        on_preview={set_preview_candidate}
                        on_cancel={cancel_action}
                        on_pass={pass_action}
                    />
                </div>
            </div>

            <aside className="game_player_strip" aria-label="대국 참가자">
                {game.players.map(
                    (player, index) => (
                        <PlayerInformation
                            key={player.id}
                            player={player}
                            position={seat_positions[index]}
                            on_profile={(player_id, trigger) => {
                                profile_trigger.current = trigger;
                                set_profile_id(player_id);
                            }}
                            emote_id={emote_state.messages[player.id]}
                            is_current={
                                game.status === "playing" &&
                                game.current_player_index === index
                            }
                        />
                    )
                )}

                {(waiting_tiles.length > 0 || is_riichi_selecting || furiten_reason) && (
                    <section className="game_waiting_preview nova_waiting_tray" aria-label="대기패 정보">
                        {(waiting_tiles.length > 0 || is_riichi_selecting) && (
                            <>
                                <strong className="arena_waiting_heading">{local_player?.is_riichi ? "리치 · 대기패" : is_riichi_selecting ? "리치 대기패" : "텐파이 · 대기패"}</strong>
                                <div className="game_dora_preview_tiles">
                                    {waiting_tiles.map((tile, index) => (
                                        <div className="game_waiting_tile_count" key={index}>
                                            <MahjongTile tile={tile} size="small" />
                                            <span>{Math.max(0, 4 - (known_counts.get(get_tile_order(tile)) || 0))}장</span>
                                        </div>
                                    ))}
                                    {!waiting_tiles.length && <span>선언패를 선택하세요</span>}
                                </div>
                            </>
                        )}
                        {furiten_reason && (
                            <div className="game_furiten_inline" role="status">
                                <strong>{furiten_reason}</strong>
                                <span>론 불가 · 쯔모 가능</span>
                            </div>
                        )}
                    </section>
                )}
            </aside>

            <div className="game_dora" aria-label="대국 판세">
                <RoundStatus game={game} />
                <span className="arena_panel_caption">도라 표시패</span>

                <div className="game_dora_tiles" aria-busy={!game.dora_indicators?.length}>
                    {Array.from(
                        { length: 5 },
                        (_, index) => (
                            <div className="arena_dora_slot" key={index} data-revealed={Boolean(game.dora_indicators?.[index])}>
                                <MahjongTile
                                    key={game.dora_indicators?.[index] ? "front" : "back"}
                                    tile={game.dora_indicators?.[index] || null}
                                    size="small"
                                    is_back={!game.dora_indicators?.[index]}
                                />
                                {index === 0 && !game.dora_indicators?.length && <span className="arena_dora_loading" role="status" aria-label="도라 표시패 불러오는 중" />}
                            </div>
                        )
                    )}
                </div>
                <div className="game_dora_counters">
                    <span>본장 <strong>{game.honba}</strong></span>
                    <span>공탁 <strong>{game.riichi_sticks}</strong></span>
                </div>
            </div>

            {declaration_visible && is_win_declaration && (
                <WinDeclaration key={declaration_key} type={declaration_type} player={game.players[declaration.player_index]} label={declaration_label} />
            )}
            {declaration_visible && !["ron", "tsumo", "riichi", "double_riichi"].includes(declaration_type) && (
                <div key={declaration_key} data-declaration={declaration_type} className={`game_declaration_flash ${["riichi", "double_riichi"].includes(declaration_type) ? "is_riichi_flash" : ""} ${declaration_major ? "is_major" : ""} ${["ron", "tsumo"].includes(declaration_type) ? "is_win_flash" : ""} game_declaration_${seat_positions[declaration.player_index] || "bottom"}`} role="status">
                    {["ron", "tsumo"].includes(declaration_type) && (
                        <WinnerArt player={game.players[declaration.player_index]} compact />
                    )}
                    <span>{game.players[declaration.player_index]?.nickname || "대국 종료"}</span>
                    <strong>{declaration_label}</strong>
                </div>
            )}
            {is_declaration_test && dev_host && createPortal(
                <details className="game_declaration_tests game_declaration_dock" onKeyDown={(event) => {
                    if (event.key !== "Escape" || !event.currentTarget.open) return;
                    event.stopPropagation();
                    event.currentTarget.open = false;
                    event.currentTarget.querySelector("summary")?.focus();
                }}>
                    <summary><span>DEV</span><span className="game_declaration_dock_label"> · 선언 테스트</span></summary>
                    <div className="game_declaration_dock_panel">
                    <label className="dev_actor_select">
                        선언 플레이어
                        <select value={dev_actor} onChange={(event) => set_dev_actor(Number(event.target.value))}>
                            {["나", "하가", "대면", "상가"].map((label, index) => <option key={index} value={index}>{label}</option>)}
                        </select>
                    </label>
                    {game.dev_error && <p role="alert">{game.dev_error}</p>}
                    {game.dev_discard_result && <p role="status">{game.dev_discard_result}</p>}
                    <div className="game_declaration_test_buttons">
                    {Object.entries({ riichi: "리치", double_riichi: "더블 리치", chi: "치", pon: "퐁", daiminkan: "대명깡", ankan: "안깡", kakan: "가깡", ron: "론", tsumo: "쯔모", kyuushu_kyuuhai: "구종구패", exhaustive_draw: "유국", riichi_layout: "4방향 리치봉", waiting_preview: "대기패 표시", furiten_preview: "후리텐 표시", danger_preview: "위험패 표시", round_loading: "다음 국 로딩" }).map(([type, label]) => (
                        <UiButton ui_kind="action" key={type} type="button" onClick={() => load_declaration_test(type, ["chi", "pon", "daiminkan", "ankan", "kakan", "ron", "tsumo", "riichi", "double_riichi", "kyuushu_kyuuhai"].includes(type) ? dev_actor : 0)}>{label}</UiButton>
                    ))}
                    <UiButton ui_kind="action" type="button" onClick={() => load_declaration_test("tsumogiri_test", dev_actor)}>쯔모기리</UiButton>
                    <UiButton ui_kind="action" type="button" onClick={() => load_declaration_test("tedashi_test", dev_actor)}>테다시 비교</UiButton>
                    <UiButton ui_kind="action" type="button" onClick={() => window.dispatchEvent(new Event("mahjong_dev_riichi_overlap"))}>리치 중첩 사운드</UiButton>
                    </div>
                    </div>
                </details>,
                dev_host
            )}

            <div className="pastel_arena_tools">
                <div className="arena_tactical_row">
                    <div
                        className={`arena_hud_clock${clock_active && clock_left <= 3000 ? " is_urgent" : ""}${!clock_active ? " is_waiting" : ""}`}
                        role="timer"
                        aria-label="행동 시간"
                    >
                        <span className="arena_hud_clock_caption">행동 시간</span>
                        <div className="arena_hud_clock_values" aria-label={`기본 ${Math.ceil(basic_time / 1000)}초, 여유 ${Math.ceil(extra_time / 1000)}초`}>
                            <strong>{Math.ceil(basic_time / 1000)}</strong>
                            <span aria-hidden="true">+</span>
                            <strong>{Math.ceil(extra_time / 1000)}</strong>
                        </div>
                        <div className="arena_hud_clock_track" aria-hidden="true">
                            <i style={{ transform: `scaleX(${Math.min(1, (basic_time + extra_time) / 20000)})` }} />
                        </div>
                    </div>
                    {local_player && game.status === "playing" && <GameEmoteMenu state={emote_state} />}
                </div>
                <GameControls
                    game={game}
                    actions={actions}
                    is_local_turn={is_local_turn}
                    is_reaction_waiting={is_reaction_waiting}
                    is_riichi_selecting={is_riichi_selecting}
                    selected_action={selected_action}
                    selected_tile_id={selected_tile_id}
                    on_discard={discard_tile}
                    on_reset={reset_game}
                    on_cancel={cancel_action}
                />
            </div>

            {result_visible && <RoundResult game={game} on_next={reset_game} />}
            {profile_player && <BattleProfile key={profile_player.id} player={profile_player} on_close={close_profile} />}
            {game.status !== "match_end" && game.round_loading && (
                game.round_transition === "cleanup" && !suppress_initial_entry ? (
                    <div className="game_round_entry">
                        <Entry key={`${deal_key}_cleanup`} loading loading_duration={round_remaining > 0 ? round_remaining : 3000} loading_title="판 정리 중…" loading_message="다음 국을 준비하고 있어요." />
                    </div>
                ) : show_round_entry ? (
                    <div className="game_round_entry">
                        <Entry key={`${deal_key}_deal`} loading loading_duration={Math.max(1, round_remaining - 1200)} loading_message="대국을 준비하고 있습니다..." />
                    </div>
                ) : (
                    <div className="game_deal_guard" role="status" aria-label="배패 중" />
                )
            )}
            {!server_mode && <MatchResult game={game} />}
        </div>
    );
}

function BattleProfile({ player, on_close }) {
    const skin = get_player_profile_skin(player);
    const [preview_open, set_preview_open] = useState(false);
    const [statistics, set_statistics] = useState(null);
    const [failed, set_failed] = useState(false);
    const dialog_ref = useRef(null);
    const heading_ref = useRef(null);
    const is_ai = player.is_bot || player.is_ai;
    const [public_profile, set_public_profile] = useState(null);
    useEffect(() => {
        if (is_ai) return;
        let active = true;
        const profile_path = player.is_local ? "features" : `public-profile/${encodeURIComponent(player.id)}`;
        feature_request(profile_path).then((result) => {
            if (!active) return;
            if (player.is_local) {
                const features = result.features;
                set_public_profile({
                    status_message: features?.status_message,
                    title: features?.titles?.find((item) => item.id === features.equipped_title && item.unlocked)?.name
                });
                return;
            }
            set_public_profile(result.profile ?? {});
        }).catch(() => { if (active) set_public_profile({}); });
        return () => { active = false; };
    }, [player.id, player.is_local, is_ai]);

    useEffect(() => {
        heading_ref.current?.focus({ preventScroll: true });
        if (is_ai || !player.is_local) return;
        let active = true;
        get_matches().then((result) => {
            if (active) set_statistics(result.statistics ?? { total_matches: 0, first_place: 0, second_place: 0, third_place: 0, fourth_place: 0 });
        }).catch(() => {
            if (active) set_failed(true);
        });
        return () => { active = false; };
    }, [player.id, player.is_local, is_ai]);

    const profile_pending = !is_ai && public_profile === null;
    const records_pending = !is_ai && player.is_local && !statistics && !failed;
    const is_loading = profile_pending || records_pending;
    const status_message = typeof public_profile?.status_message === "string" ? public_profile.status_message.trim() : "";
    const total = statistics?.total_matches ?? 0;
    const ranks = statistics ? [statistics.first_place, statistics.second_place, statistics.third_place, statistics.fourth_place] : [];
    return (
        <div className="game_result_overlay" onClick={on_close}>
            <section className="battle_profile_panel arena_hud_profile battle_popup" ref={dialog_ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label="플레이어 프로필" onClick={(event) => event.stopPropagation()}>
                <header className="battle_profile_header">
                    <div><h2 ref={heading_ref} tabIndex={-1}>플레이어 프로필</h2></div>
                    <UiClose onClick={on_close} />
                </header>
                {is_loading ? (
                    <div className="battle_profile_loading_stage" role="status">
                        <span>프로필을 불러오는 중이에요.</span>
                        <StarGauge variant="inline" label="프로필 불러오기" />
                    </div>
                ) : <>
                <div className="battle_profile_identity" data-profile-ready="true">
                    <UiButton ui_kind="surface" type="button" className="battle_profile_avatar battle_profile_preview_button" aria-label="프로필 이미지 크게 보기" onClick={() => set_preview_open(true)}>
                        {skin ? <ProfileSkinImage skin={skin} /> : is_ai ? "AI" : player.nickname?.slice(0, 1)}
                    </UiButton>
                    <div className="battle_profile_text">
                        <div className="battle_profile_title_slot"><PlayerTitle title={public_profile?.title} /></div>
                        <h2 className="titled_nickname">{player.oshi_mark} <span>{player.nickname}</span></h2>
                        <span>{is_ai ? "AI 플레이어" : "플레이어"} · {wind_characters[player.seat_wind]}가 {player.seat_wind === "east" ? "· 선" : ""}</span>

                    </div>
                        {!is_ai && status_message && (
                            <div className="battle_profile_message_slot">
                                <p className="battle_profile_message"><small>상태 메시지</small><span>{status_message}</span></p>
                            </div>
                        )}
                </div>
                <dl className="arena_profile_scoreband" data-profile-ready="true">
                    <div><dt>현재 점수</dt><dd>{format_score(player.score)}</dd></div>
                    <div><dt>대국 상태</dt><dd data-riichi={player.is_riichi || undefined}>{player.is_riichi ? "리치" : "대국 중"}</dd></div>
                </dl>
                <div className="battle_profile_records_slot" data-profile-ready="true">
                    <h3>대국 전적</h3>
                {statistics ? <dl className="arena_profile_records">
                    <div><dt>총 대국</dt><dd>{total}전</dd></div>
                    <div><dt>평균 순위</dt><dd>{total ? (ranks.reduce((sum, count, index) => sum + count * (index + 1), 0) / total).toFixed(2) : "0"}</dd></div>
                    <div><dt>1위 비율</dt><dd>{total ? Math.round(ranks[0] / total * 100) : 0}%</dd></div>
                </dl> : <p className="battle_profile_empty">{is_ai ? "AI 연습 전적은 기록되지 않습니다." : !player.is_local ? "상대방 누적 전적은 아직 제공되지 않습니다." : "전적을 불러오지 못했습니다."}</p>}
                </div>
                </>}
                {preview_open && !is_loading && <ProfilePreview skin={skin || { symbol: is_ai ? "AI" : player.nickname?.slice(0, 1) }} on_close={() => set_preview_open(false)} />}
            </section>
        </div>
    );
}
