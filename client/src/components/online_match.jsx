import { UiButton } from "./ui_controls";
import use_queue_counts from "../hooks/use_queue_counts";
import { dialog_backdrop } from "../services/dialog_backdrop";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import Entry from "../pages/entry";
import socket from "../services/socket";
import "../styles/components/_online_match.scss";
import { get_settings } from "../services/settings";

const sound_assets = import.meta.glob("../assets/sounds/*.mp3", { eager: true, query: "?url", import: "default" });

function request(event, payload = {}) {
    return new Promise((resolve, reject) => {
        socket.timeout(8000).emit(event, payload, (error, result) => {
            if (error || !result?.success) reject(new Error(result?.code || "서버 응답 지연"));
            else resolve(result);
        });
    });
}

export default function OnlineMatch({ on_close, preview = false, visible = true, on_expand, on_minimize, on_waiting, cancel_ref }) {
    const navigate = useNavigate();
    const in_game = useLocation().pathname.startsWith("/game/");
    const queue_counts = use_queue_counts();
    const dialog = useRef(null);
    const close_ref = useRef(on_close);
    close_ref.current = on_close;
    const [mode, set_mode] = useState("tonpuu");
    const [waiting, set_waiting] = useState(false);
    const [busy, set_busy] = useState(false);
    const [count, set_count] = useState(0);
    const [elapsed, set_elapsed] = useState(0);
    const [error, set_error] = useState("");
    const [matched_room, set_matched_room] = useState(preview ? "preview" : null);
    const matched_ref = useRef(null);
    const match_audio = useRef(null);

    function prepare_match_audio() {
        const url = sound_assets["../assets/sounds/match_found.mp3"];

        if (!url || preview) {
            return;
        }

        if (!match_audio.current) {
            match_audio.current = new Audio(url);
            match_audio.current.preload = "auto";
        }

        const audio = match_audio.current;
        audio.muted = true;
        audio.play().then(() => {
            if (!matched_ref.current) {
                audio.pause();
                audio.currentTime = 0;
            }
            audio.muted = false;
        }).catch(() => {
            audio.muted = false;
        });
    }
    function enter(result) {
        if (!result.room) return false;
        if (!matched_ref.current) {
            matched_ref.current = result.room.room_id;
            set_matched_room(result.room.room_id);
            set_waiting(false);
            set_error("");
        }
        return true;
    }
    useEffect(() => {
        const element = dialog.current;
        if (visible || matched_room) {
            if (!element.open) element.showModal();
        } else if (element.open) {
            element.close();
        }
        return () => { if (element.open) element.close(); };
    }, [visible, matched_room]);
    useEffect(() => {
        on_waiting?.(waiting || Boolean(matched_room));
        return () => on_waiting?.(false);
    }, [waiting, matched_room]);
    useEffect(() => {
        if (!waiting) return;
        let active = true;
        let pending = false;
        const start = Date.now();
        async function poll() {
            if (pending || !socket.connected) return;
            pending = true;
            try {
                const result = await request("online_status");
                if (!active || enter(result)) return;
                set_count(result.count);
                if (!result.count) {
                    on_expand?.();
                    set_waiting(false);
                    set_error("매칭이 종료되었습니다. 다시 시작해주세요.");
                }
            } catch (failure) {
                if (active) set_error(failure.message);
            } finally {
                pending = false;
            }
        }
        const timer = window.setInterval(() => {
            set_elapsed(Math.floor((Date.now() - start) / 1000));
            poll();
        }, 1000);
        poll();
        return () => { active = false; window.clearInterval(timer); };
    }, [waiting]);
    useEffect(() => {
        if (!matched_room) return;

        const settings = get_settings();
        const url = sound_assets["../assets/sounds/match_found.mp3"];

        if (url && settings.sfx_enabled !== false && (settings.sfx_volume ?? 70) > 0) {
            const audio = match_audio.current || new Audio(url);
            match_audio.current = audio;
            audio.muted = false;
            audio.volume = (settings.sfx_volume ?? 70) / 100;
            audio.currentTime = 0;
            audio.play().catch(() => {});
        }

        const deadline = Date.now() + 3000;
        const timer = window.setInterval(() => {
            const remaining = Math.ceil((deadline - Date.now()) / 1000);
            if (remaining <= 0) {
                window.clearInterval(timer);
                if (preview) {
                    close_ref.current();
                } else {
                    navigate(`/game/${matched_room}`, { replace: true });
                    close_ref.current();
                }
            }
        }, 100);
        return () => window.clearInterval(timer);
    }, [matched_room, navigate, preview]);
    async function join() {
        prepare_match_audio();
        set_busy(true);
        set_error("");
        try {
            const result = await request("online_join", {
                game_mode: mode,
                leave_waiting_room: true
            });
            if (!enter(result)) {
                set_count(result.count);
                set_elapsed(0);
                set_waiting(true);
            }
        } catch (failure) {
            const messages = {
                ACTIVE_MATCH_IN_ROOM: "진행 중인 대국이 있습니다. 기존 대국을 종료한 후 다시 시도해주세요.",
                ALREADY_IN_ROOM: "기존 대국방에 연결되어 있습니다. 방에서 나간 후 다시 시도해주세요.",
                UNREADY_IN_ROOM: "대국방 준비 상태를 확인할 수 없습니다. 다시 접속해주세요.",
                REWARD_PENDING: "이전 대국의 보상을 처리하고 있습니다. 잠시 후 다시 시도해주세요."
            };
            if (failure.message.startsWith("ONLINE_PENALTY:")) {
                const seconds = Number(failure.message.split(":")[1]);
                set_error(`탈주 패널티: ${Math.floor(seconds / 60)}분 ${seconds % 60}초 후 매칭할 수 있습니다.`);
            } else {
                set_error(messages[failure.message] || failure.message);
            }
        } finally {
            set_busy(false);
        }
    }
    async function cancel(throw_error = false) {
        if (preview) {
            on_close();
            return;
        }
        if (busy || matched_ref.current) return false;
        set_busy(true);
        try {
            if (enter(await request("online_cancel"))) return false;
            on_close();
            return true;
        } catch (failure) {
            set_error(failure.message);
            if (throw_error === true) throw failure;
            return false;
        } finally {
            set_busy(false);
        }
    }
    useEffect(() => {
        if (!cancel_ref) return;
        cancel_ref.current = () => cancel(true);
        return () => { cancel_ref.current = null; };
    });
    return (
        <>
        {!in_game && !visible && waiting && !matched_room && (
            <UiButton ui_kind="floating" type="button" className="online_match_floating" onClick={on_expand}>
                <span className="online_match_floating_dot" aria-hidden="true">✦</span>
                <span>매칭 중 · {count}/4명 · {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, "0")}</span>
            </UiButton>
        )}
        <dialog ref={dialog} className={matched_room ? "online_match_panel online_match_fullscreen app" : "online_match_panel"} onClick={dialog_backdrop(() => { if (!waiting && !busy && !matched_room) cancel(); })} onCancel={(event) => { event.preventDefault(); cancel(); }}>
            {matched_room ? (
                <Entry loading loading_message="매칭 완료! 대국을 준비하고 있습니다." />
            ) : (<>
            <div className={waiting ? "online_match_arena" : "online_match_arena online_match_selection"}>
                <small className="online_match_eyebrow">✦ PASTEL MAHJONG / ONLINE</small>
                <h2>{waiting ? "상대방을 찾고 있습니다" : "온라인 대국"}</h2>
                {!waiting && (
                    <div className="online_selection_emblem" aria-hidden="true">
                        <span className="online_selection_orbit" />
                        <span className="online_selection_orbit_inner" />
                        <span className="online_selection_star">✦</span>
                    </div>
                )}
                <div className="online_match_modes">
                    <UiButton ui_kind="action" disabled={waiting || busy} aria-pressed={mode === "tonpuu"} onClick={() => set_mode("tonpuu")}><span className="online_mode_name">동풍전</span>{!waiting && <small className="online_mode_description">동장 · 짧고 경쾌한 대국 · {`${queue_counts?.tonpuu ?? 0}/4`}</small>}</UiButton>
                    <UiButton ui_kind="action" disabled={waiting || busy} aria-pressed={mode === "hanchan"} onClick={() => set_mode("hanchan")}><span className="online_mode_name">반장전</span>{!waiting && <small className="online_mode_description">동장 + 남장 · 여유로운 대국 · {`${queue_counts?.hanchan ?? 0}/4`}</small>}</UiButton>
                </div>
                {waiting && (
                    <div className="online_match_stage">
                        <div className="online_match_radar">
                            <div className="online_match_ring" aria-hidden="true" />
                            <div className="online_match_inner_ring" aria-hidden="true" />
                            <div className="online_match_sweep" aria-hidden="true" />
                        <div className="online_match_counter" role="status">
                            <small>MATCHMAKING</small>
                            <strong key={count} className="online_match_count">{count}<span> / 4</span></strong>
                            <p>{Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, "0")}</p>
                        </div>
                        </div>
                        <div className="online_match_seats">
                            {[0, 1, 2, 3].map((index) => (
                                <div key={index} className={index < count ? "online_match_seat is_ready" : "online_match_seat"}>
                                    <span className="online_seat_emblem" aria-hidden="true">{index < count ? "✦" : "· · ·"}</span>
                                    <small>{index < count ? "참가 완료" : "탐색 중"}</small>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
                {error && <p role="alert">{error}</p>}
                <div className="online_match_hint">{waiting ? "플레이어 4명이 모이면 자동으로 시작됩니다." : "4인 리치 마작 · 시작 점수 25,000점"}</div>
                <div className="online_match_modes online_match_actions">
                    {!waiting && <UiButton ui_kind="action" disabled={busy} onClick={join}>매칭 시작 <span aria-hidden="true">›</span></UiButton>}
                    {waiting && on_minimize && <UiButton ui_kind="action" disabled={busy} onClick={on_minimize}>최소화</UiButton>}
                    <UiButton ui_kind="action" disabled={busy} onClick={cancel}>{waiting ? "매칭 취소" : "닫기"}</UiButton>
                </div>
            </div>
            </>)}
        </dialog>
        </>
    );
}
