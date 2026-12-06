import { dismiss_popup } from "../services/popup_motion";
import { UiButton, UiClose } from "./ui_controls";
import use_queue_counts from "../hooks/use_queue_counts";
import { dialog_backdrop } from "../services/dialog_backdrop";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import Entry from "../pages/entry";
import socket from "../services/socket";
import "../styles/components/_online_match.scss";
import "../styles/components/_match_hall.scss";
import { get_settings } from "../services/settings";

const match_ready_ms = 3000;

const match_modes = [
    { id: "tonpuu", name: "동풍전", rounds: "동장", detail: "짧은 대국" },
    { id: "hanchan", name: "반장전", rounds: "동장 + 남장", detail: "긴 대국" }
];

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
    const route_state = useRef({ in_game, visible });
    route_state.current = { in_game, visible };
    const queue_counts = use_queue_counts();
    const dialog = useRef(null);
    const close_ref = useRef(on_close);
    close_ref.current = on_close;
    const [mode, set_mode] = useState("tonpuu");
    const [waiting, set_waiting] = useState(false);
    const [busy, set_busy] = useState(false);
    const [confirming_cancel, set_confirming_cancel] = useState(false);
    const confirm_heading = useRef(null);
    const cancel_confirmation = useRef(null);
    const [count, set_count] = useState(0);
    const [elapsed, set_elapsed] = useState(0);
    const [error, set_error] = useState("");
    const [matched_room, set_matched_room] = useState(preview ? "preview" : null);
    const matched_ref = useRef(null);
    const join_requested = useRef(false);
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
        if (!in_game && (visible || matched_room)) {
            if (!element.open) element.showModal();
        } else if (element.open) {
            element.close();
        }
        return () => { if (element.open) element.close(); };
    }, [visible, matched_room, in_game]);
    useEffect(() => {
        if (visible && waiting && !matched_room) {
            dialog.current?.querySelector(".match_hall_title h2")?.focus({ preventScroll: true });
        }
    }, [visible, waiting, matched_room]);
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
                if (!active || !join_requested.current || enter(result)) return;
                set_count(result.count);
                if (!result.count) {
                    join_requested.current = false;
                    set_confirming_cancel(false);
                    if (!route_state.current.visible || route_state.current.in_game) {
                        close_ref.current();
                        return;
                    }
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

        const deadline = Date.now() + match_ready_ms;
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
        join_requested.current = true;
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
        if (!join_requested.current) {
            if (dialog.current?.dataset.dismissing) return false;
            if (await dismiss_popup(dialog.current)) on_close();
            return true;
        }
        set_busy(true);
        try {
            if (enter(await request("online_cancel"))) return false;
            join_requested.current = false;
            if (cancel_confirmation.current?.open) await dismiss_popup(cancel_confirmation.current);
            if (dialog.current?.open) await dismiss_popup(dialog.current);
            set_waiting(false);
            set_confirming_cancel(false);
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
    useEffect(() => {
        const popup = cancel_confirmation.current;
        if (!popup) return;
        if (confirming_cancel && waiting && visible && !matched_room) {
            if (!popup.open) popup.showModal();
            confirm_heading.current?.focus({ preventScroll: true });
        } else if (popup.open) {
            popup.close();
        }
    }, [confirming_cancel, waiting, visible, matched_room]);

    function ask_cancel() {
        if (busy || matched_ref.current) return;
        set_error("");
        set_confirming_cancel(true);
    }

    async function keep_waiting() {
        if (busy) return;
        await dismiss_popup(cancel_confirmation.current);
        set_confirming_cancel(false);
    }

    const current_mode = match_modes.find((option) => option.id === mode);
    const elapsed_label = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")}`;

    return (
        <>
            {!in_game && !visible && waiting && !matched_room && (
                <UiButton ui_kind="floating" type="button" className="online_match_floating match_hall_ticket" onClick={on_expand}>
                    <span>매칭 중 · {count}/4명 · <time>{elapsed_label}</time></span>
                </UiButton>
            )}
            <dialog
                ref={dialog}
                aria-label="온라인 대국"
                data-match-phase={matched_room ? undefined : waiting ? "waiting" : "select"}
                className={matched_room ? "online_match_panel online_match_fullscreen app" : "match_hall_dialog match_hall_online"}
                onClick={dialog_backdrop(() => { if (!waiting && !busy && !matched_room) cancel(); })}
                onCancel={(event) => {
                    event.preventDefault();
                    if (busy || matched_room) return;
                    if (!waiting) cancel();
                    else if (confirming_cancel) keep_waiting();
                    else ask_cancel();
                }}
            >
                {matched_room ? (
                    <Entry loading loading_duration={match_ready_ms} loading_message="매칭 완료! 대국을 준비하고 있습니다." />
                ) : (
                    <>
                        <header key={waiting ? "waiting_title" : "select_title"} className="match_hall_title" data-phase={waiting ? "waiting" : "select"}>
                            <div>
                                <span className="match_hall_eyebrow">{waiting ? current_mode.name : "4인 리치마작"}</span>
                                <h2 tabIndex={-1} autoFocus>{waiting ? "상대방을 찾고 있습니다" : "온라인 대국"}</h2>
                            </div>
                            {!waiting && <UiClose className="match_hall_quiet_close" disabled={busy} onClick={cancel} />}
                        </header>
                        <div key={waiting ? "waiting" : "select"} className="match_hall_dispatch_board" data-phase={waiting ? "waiting" : "select"}>
                            {waiting ? (
                                <>
                                    <div className="match_hall_queue_stage">
                                        <div className="match_hall_queue_orbit">
                                            <svg viewBox="0 0 128 128" aria-hidden="true" focusable="false">
                                                <circle className="match_hall_queue_inner" cx="64" cy="64" r="42" />
                                                <g className="match_hall_queue_seats">
                                                    {Array.from({ length: 4 }, (_, index) => (
                                                        <circle key={index} cx="64" cy="64" r="49" pathLength="100"
                                                            transform={`rotate(${-81 + index * 90} 64 64)`} data-occupied={index < count} />
                                                    ))}
                                                </g>
                                                <g className="match_hall_queue_sweep">
                                                    <path d="M64 7a57 57 0 0 1 37 14" />
                                                    <path className="match_hall_queue_star" d="M101 17l1.2 2.8 2.8 1.2-2.8 1.2-1.2 2.8-1.2-2.8-2.8-1.2 2.8-1.2z" />
                                                </g>
                                            </svg>
                                            <div className="match_hall_queue_tally" role="status" aria-live="polite">
                                                <span>참가 인원</span>
                                                <span className="match_hall_queue_numbers"><b>{count}</b> / 4명</span>
                                            </div>
                                        </div>
                                        <div className="match_hall_queue_copy">
                                            <div className="match_hall_wait_clock">
                                                <span>대기 시간</span>
                                                <time>{elapsed_label}</time>
                                            </div>
                                            <p>네 자리가 채워지면 자동 입장해요.</p>
                                        </div>
                                    </div>
                                </>
                            ) : (
                                <>
                                    <fieldset className="match_hall_mode_choices" disabled={busy}>
                                        <legend className="match_hall_sr">어떤 대국에 참가할까요?</legend>
                                        {match_modes.map((option) => (
                                            <label key={option.id} className="match_hall_mode_choice">
                                                <input type="radio" name="online_match_mode" value={option.id} checked={mode === option.id} onChange={() => set_mode(option.id)} />
                                                <span className="match_hall_mode_label">
                                                    <strong>{option.name}</strong>
                                                    <small>{option.detail}</small>
                                                </span>
                                                <span className="match_hall_mode_population">{queue_counts?.[option.id] ?? 0}<small> / 4명</small></span>
                                            </label>
                                        ))}
                                    </fieldset>
                                    <section className="match_hall_selected_preview" data-mode={mode} aria-label="선택한 대국">
                                        <div className="match_hall_selected_body" key={mode} aria-live="polite">
                                            <span className="match_hall_selected_rounds">4인 · {current_mode.detail}</span>
                                            <strong>{mode === "tonpuu" ? "동장만 진행" : "동장과 남장 진행"}</strong>
                                        </div>
                                        <footer className="match_hall_actions" data-phase="select">
                                            <UiButton ui_kind="primary" className="match_hall_primary" disabled={busy} onClick={join}>{busy ? "연결 중…" : current_mode.name + " 매칭 시작"}</UiButton>
                                        </footer>
                                    </section>
                                </>
                            )}
                        </div>
                        {error && !confirming_cancel && <p className="match_hall_error" role="alert">{error}</p>}
                        {waiting && (
                            <footer className="match_hall_actions" data-phase="waiting">
                                {on_minimize && <UiButton ui_kind="action" className="match_hall_minimize" disabled={busy} onClick={on_minimize}>최소화</UiButton>}
                                <UiButton ui_kind="action" className="match_hall_request_cancel" disabled={busy} onClick={ask_cancel}>매칭 취소</UiButton>
                            </footer>
                        )}
                    </>
                )}
            </dialog>
            <dialog ref={cancel_confirmation} className="queue_cancel_dialog match_hall_confirm ui_stage_popup"
                aria-labelledby="match_hall_cancel_heading"
                aria-describedby="match_hall_cancel_description"
                onCancel={(event) => { event.preventDefault(); keep_waiting(); }}
                onClick={dialog_backdrop(keep_waiting)}>
                <h2 ref={confirm_heading} tabIndex={-1} id="match_hall_cancel_heading" className="ui_stage_popup_heading">매칭을 취소하시겠습니까?</h2>
                <p id="match_hall_cancel_description">취소하면 현재 매칭 대기에서 나갑니다.</p>
                {error && confirming_cancel && <p role="alert">{error}</p>}
                <div className="queue_cancel_actions">
                    <UiButton ui_kind="action" disabled={busy} onClick={keep_waiting}>계속 대기</UiButton>
                    <UiButton ui_kind="action" className="danger_action" disabled={busy} onClick={() => cancel()}>{busy ? "취소 중…" : "매칭 취소"}</UiButton>
                </div>
            </dialog>
        </>
    );
}
