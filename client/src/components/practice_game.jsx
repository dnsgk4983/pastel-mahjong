import { UiButton } from "./ui_controls";
import { dialog_backdrop } from "../services/dialog_backdrop";
import GameSettings from "./game_settings";
import Entry from "../pages/entry";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { GameTableView } from "./game_table";
import MatchResult from "./match_result";
import socket from "../services/socket";
import { get_player, get_token, restore_auth } from "../services/auth";
import { get_matches } from "../services/matches";
import { use_game_skins } from "../hooks/use_game_skins";

function request_event(event, payload = {}) {
    return new Promise((resolve, reject) => {
        socket.timeout(10000).emit(event, payload, (error, result) => {
            if (error || !result?.success) {
                reject(new Error(result?.code || "서버 응답을 확인하지 못했습니다."));
                return;
            }
            resolve(result);
        });
    });
}

export default function PracticeGame({ friend_room_id = null }) {
    const navigate = useNavigate();
    const match_type = friend_room_id ? "friend" : "practice";
    const [state, set_state] = useState(null);
    const [saved_reward, set_saved_reward] = useState(null);
    const [room_profiles, set_room_profiles] = useState({});
    const [error, set_error] = useState("");
    const [busy, set_busy] = useState(false);
    const [selected_tile_id, set_selected_tile_id] = useState(null);
    const [selected_action, set_selected_action] = useState(null);
    const [is_riichi_selecting, set_riichi_selecting] = useState(false);
    const skin_style = use_game_skins();
    const room_ref = useRef(null);
    const leave_dialog_ref = useRef(null);
    const [leaving, set_leaving] = useState(false);
    const pending_ref = useRef(false);
    const latest_state_ref = useRef(null);
    const broadcast_ref = useRef(0);
    const [retry_count, set_retry_count] = useState(0);
    const player_id = get_player()?.id;

    const active_room_id = state?.room_id;
    const [initial_deal_ready, set_initial_deal_ready] = useState(Boolean(friend_room_id));
    const [entry_visible, set_entry_visible] = useState(true);
    const entry_complete = Boolean(state && state.begun !== false && initial_deal_ready);

    useEffect(() => {
        if (initial_deal_ready || !state || state.begun === false) {
            return;
        }
        const server_now = Number.isFinite(state.server_now) ? state.server_now : Date.now();
        const delay = state.round_loading ? Math.max(0, (state.round_start_at ?? server_now) - server_now - 1440) : 0;
        const timer = window.setTimeout(() => set_initial_deal_ready(true), delay);
        return () => window.clearTimeout(timer);
    }, [initial_deal_ready, state?.room_id, state?.begun, state?.round_loading, state?.round_start_at]);


    useEffect(() => {
        set_saved_reward(null);
        if (state?.status !== "match_end" || !state.reward_confirmed || !state.match_id || state.match_type === "practice") return;
        let active = true;
        get_matches().then((data) => {
            const match = data.history?.find((item) => item.match_id === state.match_id);
            if (active && match && match.reward != null && Number.isFinite(Number(match.reward))) {
                set_saved_reward(Number(match.reward));
            }
        }).catch(() => {});
        return () => { active = false; };
    }, [state?.status, state?.reward_confirmed, state?.match_id, state?.match_type]);

    useEffect(() => {
        if (!active_room_id) {
            return;
        }

        let active = true;

        function refresh_profiles() {
            request_event("room_profiles", { room_id: active_room_id }).then((result) => {
                if (active) {
                    set_room_profiles(result.profiles || {});
                }
            }).catch(() => {});
        }

        refresh_profiles();
        socket.on("connect", refresh_profiles);

        return () => {
            active = false;
            socket.off("connect", refresh_profiles);
        };
    }, [active_room_id, friend_room_id]);

    function clear_selection() {
        set_selected_tile_id(null);
        set_selected_action(null);
        set_riichi_selecting(false);
    }

    useEffect(() => {
        let active = true;
        let resuming = false;
        function receive(game) {
            if (!active || !(game.match_type === match_type || (friend_room_id && game.match_type === "online")) || (friend_room_id && game.room_id !== friend_room_id)) {
                return;
            }
            room_ref.current = game.room_id;
            broadcast_ref.current += 1;
            latest_state_ref.current = game;
            set_state(game);
            if (game.reward_confirmed) {
                restore_auth().catch(() => {});
            }
            clear_selection();
        }
        async function resume() {
            if (!active || resuming) return;
            resuming = true;
            try {
                let result;
                try {
                    result = await request_event("game_get");
                } catch (failure) {
                    if (friend_room_id || failure.message !== "NOT_IN_ROOM") {
                        throw failure;
                    }
                    try {
                        result = await request_event("practice_create", { game_mode: "tonpuu" });
                    } catch (create_error) {
                        if (create_error.message !== "ALREADY_IN_ROOM") throw create_error;
                        result = await request_event("game_get");
                    }
                }
                if (!active) {
                    return;
                }
                if (!(result.game.match_type === match_type || (friend_room_id && result.game.match_type === "online")) || (friend_room_id && result.game.room_id !== friend_room_id)) {
                    throw new Error("이미 다른 대국에 참여 중입니다.");
                }
                receive(result.game);
                if (!friend_room_id && !result.game.begun) {
                    try {
                        const started = await request_event("game_begin");
                        receive(started.game);
                    } catch (begin_error) {
                        if (begin_error.message !== "GAME_ALREADY_BEGUN") throw begin_error;
                        receive((await request_event("game_get")).game);
                    }
                }
                if (active) set_error("");
            } catch (failure) {
                if (active) {
                    set_error(failure.message);
                }
            } finally {
                resuming = false;
            }
        }
        function saved(payload) {
            if (payload.room_id === room_ref.current) {
                request_event("game_get").then((result) => receive(result.game)).catch(() => {});
                restore_auth().catch(() => {});
            }
        }
        function disconnected() {
            set_error("서버 연결이 끊겼습니다. 재연결 중입니다.");
        }
        function connection_error(failure) {
            set_error(failure.message);
        }
        socket.auth = { token: get_token() };
        socket.on("game_state", receive);
        socket.on("match_saved", saved);
        socket.on("connect", resume);
        socket.on("disconnect", disconnected);
        socket.on("connect_error", connection_error);
        const connect_timer = window.setTimeout(() => {
            if (socket.connected) {
                resume();
            } else {
                socket.connect();
            }
        }, 0);
        return () => {
            active = false;
            window.clearTimeout(connect_timer);
            socket.off("game_state", receive);
            socket.off("match_saved", saved);
            socket.off("connect", resume);
            socket.off("disconnect", disconnected);
            socket.off("connect_error", connection_error);
            socket.disconnect();
        };
    }, [retry_count, friend_room_id]);

    async function send(payload) {
        if (pending_ref.current || !state || !socket.connected) {
            return;
        }
        pending_ref.current = true;
        set_busy(true);
        try {
            const before = broadcast_ref.current;
            const result = await request_event("game_action", { ...payload, revision: (latest_state_ref.current || state).revision });
            if (before === broadcast_ref.current) {
                latest_state_ref.current = result.game;
                set_state(result.game);
            }
            clear_selection();
            set_error("");
        } catch (failure) {
            if (["STALE_ACTION", "ROUND_LOADING"].includes(failure.message)) {
                try {
                    const before = broadcast_ref.current;
                    const result = await request_event("game_get", { room_id: room_ref.current });
                    if (before === broadcast_ref.current && result.game.room_id === room_ref.current) {
                        latest_state_ref.current = result.game;
                        set_state(result.game);
                    }
                    clear_selection();
                    set_error("");
                } catch {
                    set_error("대국 상태를 갱신하지 못했습니다. 다시 연결해 주세요.");
                }
            } else {
                set_error(failure.message);
            }
        } finally {
            pending_ref.current = false;
            set_busy(false);
        }
    }

    function request_leave() {
        if (state?.status === "match_end") {
            leave();
            return;
        }
        leave_dialog_ref.current?.showModal();
    }

    async function leave() {
        if (leaving) return;
        if (state?.status === "match_end" && !friend_room_id && !state.reward_confirmed) {
            set_error("보상 지급 확인 중입니다. 잠시 후 다시 시도해주세요.");
            return;
        }
        set_leaving(true);
        try {
            if (room_ref.current) {
                await request_event("room_leave");
            }
            await restore_auth();
            navigate("/lobby", { replace: true });
        } catch (failure) {
            set_error(failure.message);
            leave_dialog_ref.current?.close();
        } finally {
            set_leaving(false);
        }
    }

    if (!state || (state.begun === false && !error) || (entry_visible && !error)) {
        if (!error) {
            return <Entry loading loading_complete={entry_complete} on_loading_complete={() => set_entry_visible(false)} loading_message="대국을 준비하고 있습니다..." />;
        }
        return (
            <section className="game">
                <div className="game_dialog" style={{ position: "relative", margin: "auto", padding: "2rem", textAlign: "center" }}>
                    <h2>대국 연결 안내</h2>
                    <p role="alert">{error === "NOT_IN_ROOM" ? "대국 참가 정보를 찾을 수 없습니다." : error === "ALREADY_IN_ROOM" ? "이미 다른 대국에 참가 중입니다." : "대국에 연결하지 못했습니다."}</p>
                    <div className="game_dialog_actions">
                        <UiButton ui_kind="action" type="button" onClick={() => navigate("/lobby", { replace: true })}>로비로 돌아가기</UiButton>
                        <UiButton ui_kind="action" type="button" className="game_dialog_primary" onClick={() => { set_error(""); set_retry_count((count) => count + 1); }}>다시 연결</UiButton>
                    </div>
                </div>
            </section>
        );
    }

    const local_index = state.players.findIndex((player) => player.id === player_id);
    if (local_index < 0) {
        return <p role="alert">대국 참가 정보를 확인할 수 없습니다.</p>;
    }
    const index_of = (index) => (index - local_index + 4) % 4;
    const legal = state.legal_actions || {};
    const players = [...state.players.slice(local_index), ...state.players.slice(0, local_index)].map((player) => ({
        ...player,
        profile_skin_id: room_profiles[player.id] || player.profile_skin_id,
        oshi_mark: player.id === player_id ? get_player()?.oshi?.oshi_mark : player.oshi_mark,
        is_local: player.id === player_id,
        is_bot: player.is_ai,
        hand: player.hand || Array.from({ length: player.hand_count }, (_, index) => ({ id: `hidden_${index}` })),
        drawn_tile: player.drawn_tile || (player.has_drawn_tile && player.id !== player_id ? { id: "hidden_draw" } : null),
        legal_discard_ids: player.id === player_id ? legal.discard || [] : [],
        melds: (player.melds || []).map((meld) => ({ ...meld, from_player_index: index_of(state.players.findIndex((item) => item.id === meld.from_player_id)) }))
    }));
    const result = state.round_result;
    const round_result = result ? {
        ...result,
        winners: (result.winners || []).map((winner) => ({
            ...winner,
            player_index: index_of(winner.player_id ? state.players.findIndex((player) => player.id === winner.player_id) : winner.player_index)
        })),
        tenpai_indices: (result.tenpai_indices || []).map(index_of),
        score_changes: Array.isArray(result.score_changes) ? players.map((_, index) => result.score_changes[(index + local_index) % 4]) : result.score_changes
    } : null;
    const game = {
        ...state,
        players,
        round_result,
        current_player_index: index_of(state.current_player_index),
        dealer_index: index_of(state.dealer_index),
        live_wall: { length: state.remaining_tiles },
        match_result: state.match_result ? {
            ...state.match_result,
            rankings: state.match_result.rankings.map((item) => ({ ...item, nickname: players.find((player) => player.id === item.player_id)?.nickname || item.nickname || "AI", is_local: item.player_id === player_id, is_bot: Boolean(players.find((player) => player.id === item.player_id)?.is_ai) }))
        } : null
    };
    const tiles = [...players[0].hand, players[0].drawn_tile].filter(Boolean);
    const candidates = (type, entries) => (Array.isArray(entries) ? entries : entries ? [{}] : []).map((entry) => {
        const ids = Array.isArray(entry) ? entry : entry.tile_ids || [];
        return { type, tile_ids: ids, tiles: ids.map((id) => tiles.find((tile) => tile.id === id)).filter(Boolean) };
    });
    const reaction = state.reaction_options || {};
    const actions = {
        riichi: legal.riichi || [],
        tsumo: candidates("tsumo", legal.tsumo),
        kyuushu_kyuuhai: candidates("kyuushu_kyuuhai", legal.kyuushu_kyuuhai),
        ankan: candidates("ankan", legal.ankan),
        kakan: candidates("kakan", legal.kakan),
        ron: candidates("ron", reaction.ron),
        chi: candidates("chi", reaction.chi),
        pon: candidates("pon", reaction.pon),
        daiminkan: candidates("daiminkan", reaction.daiminkan)
    };
    const get_candidates = (type) => type === "kan" ? [...actions.ankan, ...actions.kakan, ...actions.daiminkan] : actions[type] || [];
    function discard_tile(id) {
        if ((is_riichi_selecting ? legal.riichi : legal.discard)?.includes(id)) {
            send({ type: is_riichi_selecting ? "riichi" : "discard", tile_id: id });
        }
    }
    function submit_action(candidate) {
        send({ type: candidate.type, tile_ids: candidate.tile_ids });
    }
    const controller = {
        game,
        actions,
        action_candidates: get_candidates(selected_action),
        selected_action,
        selected_tile_id,
        is_local_turn: !busy && socket.connected && Boolean(legal.discard?.length),
        is_reaction_waiting: Boolean(state.reaction_options),
        is_riichi_selecting,
        riichi_discard_ids: legal.riichi || [],
        select_tile(tile) {
            if (selected_tile_id === tile.id) {
                discard_tile(tile.id);
            } else {
                set_selected_tile_id(tile.id);
            }
        },
        discard_tile,
        select_action(type) {
            if (type === "riichi") {
                clear_selection();
                set_riichi_selecting(true);
                return;
            }
            const options = get_candidates(type);
            if (options.length === 1) {
                submit_action(options[0]);
            } else if (options.length) {
                set_selected_action(type);
            }
        },
        submit_action,
        cancel_action: clear_selection,
        pass_action: () => send({ type: "pass" }),
        reset_game: () => send({ type: "next_round" })
    };
    return (
        <section className="game" style={skin_style} data-equipped-frame={skin_style["--frame_display"] === "block" || undefined}>
            <header className="game_header"><div className="game_header_information"><strong>{state.match_type === "online" ? "온라인 대국" : friend_room_id ? "친선 대국" : "AI 연습 대국 · 동풍전"}</strong>{!friend_room_id && <span>완주 보상 200</span>}</div><div className="game_header_actions"><GameSettings /><UiButton ui_kind="compact" className="danger_action" onClick={request_leave}>나가기</UiButton></div></header>
            <dialog className="game_dialog battle_popup" ref={leave_dialog_ref} onClick={dialog_backdrop(() => { if (!leaving) leave_dialog_ref.current?.close(); })} aria-labelledby="practice_leave_title" onCancel={(event) => { if (leaving) event.preventDefault(); }}>
                <h2 id="practice_leave_title">대국 나가기</h2>
                <p>{state.match_type === "online" ? "탈주 시 보상 미지급 및 온라인 매칭 5분 제한이 적용됩니다. 나가시겠습니까?" : "대국에서 나가면 보상을 받을 수 없습니다. 나가시겠습니까?"}</p>
                <div className="game_dialog_actions">
                    <UiButton ui_kind="action" type="button" className="battle_leave_cancel" disabled={leaving} onClick={() => leave_dialog_ref.current?.close()}>취소</UiButton>
                    <UiButton ui_kind="action" type="button" className="danger_action" disabled={leaving} onClick={leave}>나가기</UiButton>
                </div>
            </dialog>
            {error && <p role="alert">{error}</p>}
            <div className="game_content battle_stage"><GameTableView controller={controller} server_mode skip_initial_entry={!friend_room_id} /></div>
            {game.status === "match_end" && (
                <MatchResult
                    game={game}
                    on_close={leave}
                    reward_status={state.match_type === "practice" ? (state.reward_confirmed ? "✦ +200 별빛 획득" : "보상 지급 확인 중…") : saved_reward !== null ? `✦ +${saved_reward.toLocaleString()} 별빛 획득` : "보상 내역은 마이페이지에서 확인할 수 있습니다."}
                    close_disabled={!friend_room_id && !state.reward_confirmed}
                    error={error}
                />
            )}
        </section>
    );
}
