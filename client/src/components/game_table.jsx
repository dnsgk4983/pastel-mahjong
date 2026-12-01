import PlayerTitle, { use_player_title } from "./player_title";
import { request as feature_request } from "../services/auth";
import { UiButton } from "./ui_controls";
import { createPortal } from "react-dom";
import use_game_sounds from "../hooks/use_game_sounds";
import { GameEmoteBubble, GameEmoteMenu, use_game_emotes } from "./game_emotes";
import ProfilePreview from "./profile_preview";
import { get_matches } from "../services/matches";
import Entry from "../pages/entry";
import { get_waiting_tiles } from "../services/game_hand";
import WinnerArt from "./winner_art";
import { get_settings } from "../services/settings";
import { get_equipped_skins, skin_catalog, use_skin_revision } from "../services/skins";
import KyuushuButton from "./kyuushu_button";
import { get_furiten_reason } from "../services/game_furiten";

import MatchResult from "./match_result";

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
    const equipped_skin = player.is_local ? get_equipped_skins().profile : null;
    return equipped_skin?.image ? equipped_skin : assigned_skin || equipped_skin;
}

function ProfileSkinImage({ skin }) {
    return skin.image ? (
        <img src={skin.image} alt="" style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }} />
    ) : skin.symbol;
}

function PlayerInformation({
    player,
    position,
    is_current,
    on_profile,
    waiting_preview,
    emote_id,
    emote_state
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
        is_dealer ? "is_dealer" : ""
    ].filter(Boolean).join(" ");

    return (
        <div className={class_name} role="button" tabIndex={0} onClick={() => on_profile(player.id)} onKeyDown={(event) => { if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); on_profile(player.id); } }}>
            <GameEmoteBubble emote_id={emote_id} />
            {emote_state && <GameEmoteMenu state={emote_state} />}
            {waiting_preview}
            {is_current && <span className="game_player_turn_label">{player.is_local ? "내 차례" : "진행 중"}</span>}
            <div className="game_player_avatar" style={profile_skin ? { background: profile_skin.color } : undefined}>
                {player.is_bot
                    ? "AI"
                    : profile_skin ? <ProfileSkinImage skin={profile_skin} /> : player.nickname.slice(0, 1)}
            </div>

            <div className="game_player_information">
                <div className="game_player_name">
                    <span className="game_player_wind">
                        {wind_characters[player.seat_wind]}
                    </span>

                    <span className="game_player_oshi">{player.oshi_mark}</span>

                    {is_dealer && (
                        <span className="game_dealer_badge">
                            선
                        </span>
                    )}
                </div>

                <strong className="game_player_nickname titled_nickname"><PlayerTitle title={equipped_title} /><span>{player.nickname}</span></strong>
                <div className="game_player_score">
                    {format_score(player.score)}
                </div>

                {player.is_riichi && (
                    <div className="game_player_status">
                        <span className="game_player_riichi">
                            {player.is_double_riichi
                                ? "더블 리치"
                                : "리치"}
                        </span>

                        {player.is_local && (
                            <span className="game_player_auto_discard">
                                자동 타패 활성화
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
    danger_tile_ids = [],
    dora_indicators = [],
    on_select
}) {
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
                            is_disabled={
                                is_tile_disabled(tile)
                            }
                            on_click={on_select}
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
                        is_disabled={
                            is_tile_disabled(
                                player.drawn_tile
                            )
                        }
                        on_click={on_select}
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
        (tile) =>
            tile.id === meld.called_tile_id
    );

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
                        >
                            {discard && (
                                <MahjongTile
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

function RiichiStick({
    position,
    is_pending
}) {
    const class_name = [
        "game_riichi_stick",
        `game_riichi_stick_${position}`,
        is_pending ? "is_pending" : ""
    ].filter(Boolean).join(" ");

    return (
        <div
            className={class_name}
            aria-label="리치봉"
        >
            <span />
        </div>
    );
}

function TableCenter({ game }) {
    return (
        <div className="game_table_center game_center_dashboard">
            {game.players.map((player, index) => {
                const position = seat_positions[index];
                const is_current = game.status === "playing" && game.current_player_index === index;
                const is_pending = game.pending_riichi?.player_index === index;
                return (
                    <div key={player.id} className={`game_center_seat game_center_seat_${position}${is_current ? " is_current" : ""}`}>
                        <span className={`game_center_seat_wind${player.seat_wind === "east" ? " is_dealer" : ""}`} aria-label={player.seat_wind === "east" ? "동 · 선" : wind_characters[player.seat_wind]}>
                            {wind_characters[player.seat_wind]}
                        </span>
                        <strong>{format_score(player.score)}</strong>
                        {(player.is_riichi || is_pending) && <RiichiStick position={position} is_pending={is_pending} />}
                    </div>
                );
            })}
            <div className="game_center_core">
                <strong>{wind_names[game.round_wind]}{game.round_number}국</strong>
                <span>남은 패 <b>{game.live_wall.length}</b></span>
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
    if (is_riichi_selecting) {
        return (
            <div className="game_actions game_actions_riichi">
                <div className="game_actions_heading">
                    <strong>
                        리치 선언패를 선택하세요.
                    </strong>

                    <UiButton ui_kind="action"
                        type="button"
                        onClick={on_cancel}
                    >
                        취소
                    </UiButton>
                </div>

                <p>
                    활성화된 패를 선택하여 타패하면
                    리치를 선언합니다.
                </p>
            </div>
        );
    }

    if (selected_action) {
        return (
            <div className="game_actions">
                <div className="game_actions_heading">
                    <strong>
                        {action_names[selected_action]}
                        조합 선택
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
    clock_display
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
            "가능한 행동을 선택하거나 패스하세요.";
    } else if (is_auto_discarding) {
        status = "자동 타패";

        description =
            "리치 상태입니다. 쯔모패를 자동으로 버립니다.";
    } else if (is_local_turn) {
        status = "나의 차례";

        description =
            local_player.is_riichi
                ? "가능한 행동을 선택하세요."
                : "패를 선택하고 다시 클릭하여 타패하세요.";
    } else if (game.turn_phase === "reaction") {
        status = "행동 확인 중";

        description =
            "다른 플레이어의 행동을 확인하고 있습니다.";
    } else {
        status =
            `${current_player.nickname}의 차례`;

        description =
            game.turn_phase === "draw"
                ? "패를 가져오고 있습니다."
                : "타패를 기다리고 있습니다.";
    }

    return (
        <div className="game_interaction">
            <div className="game_interaction_status">
                <div className="game_interaction_heading">
                    <span>GAME STATUS</span>

                </div>

                {clock_display}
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
                    <UiButton ui_kind="action"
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
                            ? "리치 선언"
                            : is_auto_discarding
                                ? "자동 타패 중"
                                : "타패"}
                    </UiButton>
                )}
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
    const hand_points = calculated_hand ?? score?.hand_points ?? (Number.isFinite(score?.payment_total)
        ? score.payment_total - honba_bonus
        : null);
    const riichi_bonus = score?.riichi_bonus ?? score?.riichi_points ?? (hand_points !== null && Number.isFinite(score?.total_points)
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
                        {hand_points === null ? "0점" : `${format_score(hand_points)}점`}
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
    if (
        game.status !== "round_end" ||
        !game.round_result
    ) {
        return null;
    }

    const result =
        game.round_result;

    const winners =
        result.winners || [];

    const is_abortive_draw =
        result.type === "abortive_draw";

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
        <div className={`game_result_overlay${art_player ? " has_winner" : ""}`}>
            {art_player && <WinnerArt player={art_player} />}
            <div
                className="game_result_panel"
                role="dialog"
                aria-modal="true"
                aria-label="대국 결과"
            >
                <div className="game_result_header">
                    {winners.length === 1 && (
                        <WinnerIdentity player={game.players[winners[0].player_index]} />
                    )}
                    <span>
                        {wind_names[game.round_wind]}
                        {game.round_number}국
                        · {game.honba}본장
                    </span>

                    <strong>
                        {result_name}
                    </strong>
                </div>

                <div className="game_result_content">
                    {winners.map(
                        (winner) => (
                            <WinnerResult
                                key={winner.player_index}
                                game={game}
                                winner={winner}
                                show_identity={winners.length > 1}
                            />
                        )
                    )}

                    {result.type === "exhaustive_draw" && (
                        <>
                            <p className="game_draw_summary">
                                일반 유국 · 텐파이 {(result.tenpai_indices || []).length}명 / 노텐 {game.players.length - (result.tenpai_indices || []).length}명
                            </p>
                            <DrawResult game={game} />
                        </>
                    )}

                    {is_abortive_draw && (
                        <div className="game_result_draw">
                            <strong>
                                {result_name}으로 도중유국되었습니다.
                            </strong>

                            <p>
                                노텐 벌부 없이 선이 연장됩니다.
                            </p>

                            <p>
                                리치 공탁금은 다음 국으로 이월됩니다.
                            </p>
                        </div>
                    )}

                    <ScoreChanges game={game} />
                </div>

                <div className="game_result_footer">
                    <span>
                        {result.dealer_continues
                            ? "선 연장"
                            : "선 교대"}
                    </span>

                    <div className="game_result_ready_controls">
                        {Array.isArray(game.round_ready_ids) && (
                            <div className="game_result_ready_status" role="status">
                                <div className="game_result_ready_profiles">
                                    {humans.map((player) => {
                                        const is_ready = ready_ids.includes(player.id);
                                        const skin = get_player_profile_skin(player);

                                        return (
                                            <span
                                                key={player.id}
                                                className={`game_result_ready_avatar${is_ready ? " is_ready" : ""}`}
                                                title={`${player.nickname}: ${is_ready ? "확인 완료" : "확인 대기"}`}
                                                role="img"
                                                aria-label={`${player.nickname}: ${is_ready ? "확인 완료" : "확인 대기"}`}
                                            >
                                                <span className="game_result_ready_avatar_image">
                                                    {skin ? <ProfileSkinImage skin={skin} /> : player.nickname?.slice(0, 1) || "?"}
                                                </span>
                                                {is_ready && <span className="game_result_ready_check" aria-hidden="true">✓</span>}
                                            </span>
                                        );
                                    })}
                                </div>
                                <span>{ready_count} / {humans.length}명 확인 완료</span>
                            </div>
                        )}
                        <UiButton ui_kind="action"
                            className="game_result_next_button"
                            type="button"
                            onClick={on_next}
                            disabled={is_waiting}
                        >
                            {is_waiting && <span className="game_result_wait_spinner" aria-hidden="true" />}
                            <span>{is_waiting ? "다른 플레이어 확인 대기 중" : "다음 국 진행"}</span>
                            {!is_waiting && <span aria-hidden="true">›</span>}
                        </UiButton>
                    </div>
                </div>
            </div>
        </div>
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
    const [dev_actor, set_dev_actor] = useState(0);
    const [clock_now, set_clock_now] = useState(Date.now);
    const [server_offset, set_server_offset] = useState(() => Number.isFinite(controller.game.server_now) ? controller.game.server_now - Date.now() : 0);
    useEffect(() => {
        const timer = window.setInterval(() => set_clock_now(Date.now()), 100);
        return () => window.clearInterval(timer);
    }, []);
    useEffect(() => {
        const close = (event) => { if (event.key === "Escape" && !document.querySelector('dialog[aria-label="프로필 이미지 확대"][open]')) set_profile_id(null); };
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

    const emote_state = use_game_emotes(game.room_id, game.players.find((player) => player.is_local)?.id, server_mode && game.match_type !== "practice");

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
    const danger_tile_ids = (is_declaration_test || get_settings().danger_hint) && is_local_turn && !selected_action && !is_reaction_waiting && game.status === "playing" && local_player && !local_player.is_riichi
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
    const last_action_index = game.last_action?.player_id
        ? game.players.findIndex((player) => player.id === game.last_action.player_id)
        : game.last_action?.player_index;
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
            const tile = latest_slot;

            if (!tile || !hand) {
                return;
            }

            const origin = hand.getBoundingClientRect();
            const destination = tile.getBoundingClientRect();
            const is_side = position === "left" || position === "right";
            const distance = is_side
                ? Math.abs(origin.left + origin.width / 2 - destination.left - destination.width / 2)
                : Math.abs(origin.top + origin.height / 2 - destination.top - destination.height / 2);
            const offset = Math.round(distance);
            // Move the layout box, not a composited texture of the tile face.
            const previous_position = tile.style.position;
            const previous_top = tile.style.top;
            const travel = { offset: offset };
            tile.style.position = "relative";
            tile.style.top = `${offset}px`;

            const restore = () => {
                tile.style.position = previous_position;
                tile.style.top = previous_top;
            };
            const tween = gsap.to(travel, {
                offset: 0,
                duration: 0.28,
                ease: "power2.out",
                onUpdate: () => {
                    tile.style.top = `${Math.round(travel.offset)}px`;
                },
                onComplete: restore
            });

            return () => {
                tween.kill();
                restore();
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
                                `.game_riichi_stick_${position}`
                            );

                        if (stick) {
                            gsap.fromTo(
                                stick,
                                {
                                    opacity: 0,
                                    scale: 1.2
                                },
                                {
                                    opacity: 1,
                                    scale: 1,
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

    const declaration = game.round_result && game.status === "round_end"
        ? { type: game.round_result.type, player_index: game.round_result.winners?.[0]?.player_index }
        : game.last_action && ["riichi", "double_riichi", "ron", "tsumo"].includes(action_type)
            ? { ...game.last_action, player_index: last_action_index }
            : call_flash?.deal === deal_key ? call_flash : null;
    const declaration_type = declaration?.type === "riichi" && (game.pending_riichi?.is_double_riichi || game.players[declaration.player_index]?.is_double_riichi)
        ? "double_riichi"
        : declaration?.type;
    const declaration_label = { ...action_names, double_riichi: "더블 리치", exhaustive_draw: "유국", abortive_draw: "도중유국" }[declaration_type];
    const declaration_major = ["riichi", "double_riichi", "ron", "tsumo", "exhaustive_draw", "abortive_draw"].includes(declaration_type);


    const is_riichi_declaration = ["riichi", "double_riichi"].includes(declaration_type);
    const declaration_key = declaration_label
        ? is_riichi_declaration
            ? `${deal_key}_riichi_${declaration.player_index}`
            : declaration.key ?? `${deal_key}_${game.status}_${game.turn_number}_${declaration_type}_${declaration.player_index}`
        : null;
    const [finished_riichi, set_finished_riichi] = useState({ deal: null, keys: [] });
    const [finished_declaration_key, set_finished_declaration_key] = useState(null);
    const [cutin_particles, set_cutin_particles] = useState([]);
    useEffect(() => {
        if (!declaration_key || !["ron", "tsumo"].includes(declaration_type)) {
            return;
        }
        set_cutin_particles(Array.from({ length: 48 }, (_, index) => ({
            id: index,
            symbol: ["✦", "✧", "◇", "·"][index % 4],
            x: 4 + Math.random() * 92,
            y: 5 + Math.random() * 90,
            size: 7 + Math.random() * 23,
            delay: 80 + Math.random() * 420,
            drift: 18 + Math.random() * 65
        })));
    }, [declaration_key, declaration_type]);

    const motion_enabled = get_settings().motion && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const declaration_visible = Boolean(declaration_key && motion_enabled && finished_declaration_key !== declaration_key && !(is_riichi_declaration && finished_riichi.deal === deal_key && finished_riichi.keys.includes(declaration_key)));
    const result_visible = game.status === "round_end" && !declaration_visible;

    useEffect(() => {
        if (!declaration_visible) {
            return;
        }

        const duration = ["ron", "tsumo"].includes(declaration_type)
            ? 1750
            : ["riichi", "double_riichi"].includes(declaration_type)
                ? 1800
                : 1100;
        const timer = window.setTimeout(() => {
            set_finished_declaration_key(declaration_key);
            if (is_riichi_declaration) {
                set_finished_riichi((previous) => ({
                    deal: deal_key,
                    keys: [...(previous.deal === deal_key ? previous.keys : []), declaration_key]
                }));
            }
        }, duration);

        return () => window.clearTimeout(timer);
    }, [declaration_key, declaration_visible, declaration_type, is_riichi_declaration, deal_key]);

    const previous_riichi_flash = useRef(null);
    useEffect(() => {
        const previous = previous_riichi_flash.current;
        const current = is_riichi_declaration && declaration_key ? declaration_key : null;
        if (previous && previous.deal === deal_key && previous.key !== current) {
            set_finished_riichi((state) => ({
                deal: deal_key,
                keys: [...new Set([...(state.deal === deal_key ? state.keys : []), previous.key])]
            }));
        }
        previous_riichi_flash.current = current ? { deal: deal_key, key: current } : null;
        if (!declaration_key) {
            set_finished_declaration_key(null);
        }
    }, [declaration_key, is_riichi_declaration, deal_key]);

    useLayoutEffect(
        () => {
            if (!result_visible || !motion_enabled) {
                return;
            }

            const context = gsap.context(
                () => {
                    const panel =
                        table_ref.current?.querySelector(
                            ".game_result_panel"
                        );

                    if (!panel) {
                        return;
                    }

                    const timeline = gsap.timeline();

                    timeline.from(panel, {
                        opacity: 0,
                        y: 12,
                        duration: 0.32,
                        ease: "power2.out"
                    });

                    timeline.from(panel.querySelectorAll(".game_result_header > strong, .game_result_hand_main, .game_result_yaku, .game_result_total"), {
                        opacity: 0,
                        y: 8,
                        duration: 0.25,
                        stagger: 0.07,
                        ease: "power2.out"
                    }, "-=0.12");

                    timeline.from(panel.querySelectorAll(".game_result_score_player"), {
                        opacity: 0,
                        y: 5,
                        duration: 0.22,
                        stagger: 0.05,
                        ease: "power2.out"
                    }, "-=0.12");

                    panel.querySelectorAll(".game_result_total > strong").forEach((element) => {
                        const final_text = element.textContent;
                        const points = Number(final_text.replace(/[^0-9]/g, ""));
                        const counter = { value: 0 };

                        if (!Number.isFinite(points) || points <= 0) {
                            return;
                        }

                        timeline.to(counter, {
                            value: points,
                            duration: 0.45,
                            ease: "power2.out",
                            onUpdate: () => {
                                element.textContent = `${format_score(Math.round(counter.value))}점`;
                            },
                            onComplete: () => {
                                element.textContent = final_text;
                            },
                            onInterrupt: () => {
                                element.textContent = final_text;
                            }
                        }, 0.45);
                    });
                },
                table_ref
            );

            return () => {
                context.revert();
            };
        },
        [result_visible, motion_enabled]
    );


    return (
        <div
            ref={table_ref}
            className="game_table"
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
                const tile = event.target.closest(".is_local_hand .mahjong_tile[data-tile-kind]");
                if (!tile) return;
                table_ref.current?.querySelectorAll(".game_discards .mahjong_tile[data-tile-kind]").forEach((item) => {
                    item.classList.toggle("is_matching_discard", item.dataset.tileKind === tile.dataset.tileKind);
                });
            }}
            onPointerOut={(event) => {
                const tile = event.target.closest(".is_local_hand .mahjong_tile[data-tile-kind]");
                if (!tile || tile.contains(event.relatedTarget)) return;
                table_ref.current?.querySelectorAll(".is_matching_discard").forEach((item) => item.classList.remove("is_matching_discard"));
            }}
        >
            <div className="game_table_surface">
                <div className="game_table_border" />

                <TableCenter game={game} />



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
                                danger_tile_ids={player.is_local ? danger_tile_ids : []}
                                dora_indicators={game.dora_indicators}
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
            </div>

            {game.players.map(
                (player, index) => (
                    <PlayerInformation
                        key={player.id}
                        player={player}
                        position={seat_positions[index]}
                        on_profile={set_profile_id}
                        emote_id={emote_state.messages[player.id]}
                        emote_state={player.is_local && game.status === "playing" ? emote_state : null}
                        waiting_preview={seat_positions[index] === "bottom" && (waiting_tiles.length > 0 || is_riichi_selecting || furiten_reason) ? (
                            <div className="game_waiting_preview game_local_waiting_preview">
                                {(waiting_tiles.length > 0 || is_riichi_selecting) && (
                                    <>
                                        <span>{local_player?.is_riichi ? "리치 · 대기패" : is_riichi_selecting ? "리치 대기패" : "텐파이 · 대기패"}</span>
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
                                        <strong>후리텐</strong>
                                        <span>{furiten_reason} · 론 불가 / 쯔모 가능</span>
                                    </div>
                                )}
                            </div>
                        ) : null}
                        is_current={
                            game.status === "playing" &&
                            game.current_player_index === index
                        }
                    />
                )
            )}

            <div className="game_dora">
                <RoundStatus game={game} />

                <span>도라 표시패</span>

                <div className="game_dora_tiles">
                    {Array.from(
                        { length: 5 },
                        (_, index) => (
                            <MahjongTile
                                key={index}
                                tile={
                                    game.dora_indicators[index] ||
                                    null
                                }
                                size="small"
                                is_back={
                                    !game.dora_indicators[index]
                                }
                            />
                        )
                    )}
                </div>
                <div className="game_dora_counters">본장 {game.honba} · 공탁 {game.riichi_sticks}</div>
            </div>

            {declaration_visible && ["ron", "tsumo"].includes(declaration_type) && createPortal(
                <div key={declaration_key} className={`pastel_win_cutin pastel_win_cutin_${declaration_type}`} role="status">
                    <WinnerArt player={game.players[declaration.player_index]} compact />
                    <div className="pastel_win_cutin_label">
                        <span>{game.players[declaration.player_index]?.nickname || "대국 종료"}</span>
                        <strong>{declaration_label}</strong>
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
            )}
            {declaration_visible && !["ron", "tsumo"].includes(declaration_type) && (
                <div key={declaration_key} className={`game_declaration_flash ${["riichi", "double_riichi"].includes(declaration_type) ? "is_riichi_flash" : ""} ${declaration_major ? "is_major" : ""} ${["ron", "tsumo"].includes(declaration_type) ? "is_win_flash" : ""} game_declaration_${seat_positions[declaration.player_index] || "bottom"}`} role="status">
                    {["ron", "tsumo"].includes(declaration_type) && (
                        <WinnerArt player={game.players[declaration.player_index]} compact />
                    )}
                    <span>{game.players[declaration.player_index]?.nickname || "대국 종료"}</span>
                    <strong>{declaration_label}</strong>
                </div>
            )}
            {is_declaration_test && (
                <details className="game_declaration_tests">
                    <summary>DEV · 선언 테스트</summary>
                    <label className="dev_actor_select">
                        선언 플레이어
                        <select value={dev_actor} onChange={(event) => set_dev_actor(Number(event.target.value))}>
                            {["나", "하가", "대면", "상가"].map((label, index) => <option key={index} value={index}>{label}</option>)}
                        </select>
                    </label>
                    {game.dev_error && <p role="alert">{game.dev_error}</p>}
                    <div className="game_declaration_test_buttons">
                    {Object.entries({ riichi: "리치", double_riichi: "더블 리치", chi: "치", pon: "퐁", daiminkan: "대명깡", ankan: "안깡", kakan: "가깡", ron: "론", tsumo: "쯔모", kyuushu_kyuuhai: "구종구패", exhaustive_draw: "유국", riichi_layout: "4방향 리치봉", waiting_preview: "대기패 표시", furiten_preview: "후리텐 표시", danger_preview: "위험패 표시", round_loading: "다음 국 로딩" }).map(([type, label]) => (
                        <UiButton ui_kind="action" key={type} type="button" onClick={() => load_declaration_test(type, ["chi", "pon", "daiminkan", "ankan", "kakan", "ron", "tsumo", "riichi", "double_riichi", "kyuushu_kyuuhai"].includes(type) ? dev_actor : 0)}>{label}</UiButton>
                    ))}
                    <UiButton ui_kind="action" type="button" onClick={() => window.dispatchEvent(new Event("mahjong_dev_riichi_overlap"))}>리치 중첩 사운드</UiButton>
                    </div>
                </details>
            )}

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
                clock_display={(
                    <div className={`game_status_clock${clock_active && clock_left <= 3000 ? " is_urgent" : ""}${!clock_active ? " is_waiting" : ""}`} role="timer">
                        <span>행동 시간</span>
                        <span className="game_status_clock_progress" aria-hidden="true" style={{ transform: `scaleX(${Math.min(1, (basic_time + extra_time) / 20000)})` }} />
                        <div className="game_status_clock_values">
                            <strong>{Math.ceil(basic_time / 1000)}</strong>
                            <span>+</span>
                            <strong>{Math.ceil(extra_time / 1000)}</strong>
                        </div>
                    </div>
                )}
            />

            {result_visible && <RoundResult game={game} on_next={reset_game} />}
            {profile_player && <BattleProfile key={profile_player.id} player={profile_player} on_close={() => set_profile_id(null)} />}
            {game.status !== "match_end" && game.round_loading && (
                game.round_transition === "cleanup" && !suppress_initial_entry ? (
                    <div className="game_round_cleanup" role="status">
                        <div className="game_round_cleanup_label">
                            <span className="cleanup_orbit" aria-hidden="true"><span>✦</span></span>
                            <strong>판 정리 중…</strong>
                            <small>다음 국을 준비하고 있습니다</small>
                            <div className="game_round_cleanup_progress" />
                        </div>
                    </div>
                ) : show_round_entry ? (
                    <div className="game_round_entry">
                        <Entry loading loading_message="대국을 준비하고 있습니다..." />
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
    const is_ai = player.is_bot || player.is_ai;
    const [public_profile, set_public_profile] = useState(null);
    useEffect(() => {
        if (is_ai) return;
        let active = true;
        feature_request(`public-profile/${encodeURIComponent(player.id)}`).then(result => {
            if (active) set_public_profile(result.profile);
        }).catch(() => {});
        return () => { active = false; };
    }, [player.id, is_ai]);

    useEffect(() => {
        dialog_ref.current?.focus();
        if (is_ai || !player.is_local) return;
        let active = true;
        get_matches().then((result) => {
            if (active) set_statistics(result.statistics);
        }).catch(() => {
            if (active) set_failed(true);
        });
        return () => { active = false; };
    }, [player.id, player.is_local, is_ai]);

    const total = statistics?.total_matches ?? 0;
    const ranks = statistics ? [statistics.first_place, statistics.second_place, statistics.third_place, statistics.fourth_place] : [];
    return (
        <div className="game_result_overlay" onClick={on_close}>
            <section className="battle_profile_panel battle_popup" ref={dialog_ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label="플레이어 프로필" onClick={(event) => event.stopPropagation()}>
                <header className="battle_profile_header">
                    <div><small>PLAYER PROFILE</small><h2>플레이어 프로필</h2></div>
                    <UiButton ui_kind="icon" type="button" aria-label="닫기" onClick={on_close}>×</UiButton>
                </header>
                <div className="battle_profile_identity">
                    <UiButton ui_kind="surface" type="button" className="battle_profile_avatar battle_profile_preview_button" aria-label="프로필 이미지 크게 보기" onClick={() => set_preview_open(true)}>
                        {skin ? <ProfileSkinImage skin={skin} /> : is_ai ? "AI" : player.nickname?.slice(0, 1)}
                    </UiButton>
                    <div className="battle_profile_text"><h2 className="titled_nickname">{player.oshi_mark} <PlayerTitle title={public_profile?.title} /><span>{player.nickname}</span></h2>{public_profile?.status_message && <p className="battle_profile_message"><small>상태 메시지</small><span>{public_profile.status_message}</span></p>}<span>{is_ai ? "AI 플레이어" : "플레이어"} · {wind_characters[player.seat_wind]}가 {player.seat_wind === "east" ? "· 선" : ""}</span></div>
                </div>
                <div className="battle_profile_metrics">
                    <div><small>현재 점수</small><strong>{format_score(player.score)}</strong></div>
                    <div><small>대국 상태</small><strong>{player.is_riichi ? "리치" : "대국 중"}</strong></div>
                </div>
                <h3>대국 전적</h3>
                {statistics ? <div className="battle_profile_metrics">
                    <div><small>총 대국</small><strong>{total}전</strong></div>
                    <div><small>평균 순위</small><strong>{total ? (ranks.reduce((sum, count, index) => sum + count * (index + 1), 0) / total).toFixed(2) : "0"}</strong></div>
                    <div><small>1위 비율</small><strong>{total ? Math.round(ranks[0] / total * 100) : 0}%</strong></div>
                </div> : <p className="battle_profile_empty">{is_ai ? "AI 연습 전적은 기록되지 않습니다." : !player.is_local ? "상대방 누적 전적은 아직 제공되지 않습니다." : failed ? "전적을 불러오지 못했습니다." : "전적을 불러오는 중..."}</p>}
                <div className="game_dialog_actions"><UiButton ui_kind="action" className="battle_profile_close ui_primary_action" type="button" onClick={on_close}>닫기</UiButton></div>
                {preview_open && <ProfilePreview skin={skin || { symbol: is_ai ? "AI" : player.nickname?.slice(0, 1) }} on_close={() => set_preview_open(false)} />}
            </section>
        </div>
    );
}
