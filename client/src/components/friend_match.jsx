import { dismiss_popup } from "../services/popup_motion";
import { UiButton, UiClose } from "./ui_controls";
import "../styles/components/_match_hall.scss";
import "../styles/components/_friend_match_role.scss";
import { useLayoutEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { dialog_backdrop } from "../services/dialog_backdrop";

import { room_request } from "../services/friend_room";

export default function FriendMatch({ on_close }) {
    const modal_ref = useRef(null);
    const title_ref = useRef(null);
    const error_ref = useRef(null);
    const navigate = useNavigate();

    const [pending_action, set_pending_action] = useState("");
    const busy = Boolean(pending_action);
    const creating = pending_action === "room_create";
    const pending_ref = useRef(false);
    const [host_mode, set_host_mode] = useState("");
    const [room_code, set_room_code] = useState("");
    const [error, set_error] = useState("");

    useLayoutEffect(() => {
        const dialog = modal_ref.current;
        const trigger = document.activeElement;
        if (!dialog.open) dialog.showModal();
        title_ref.current?.focus({ preventScroll: true });
        return () => {
            if (dialog.open) dialog.close();
            if (trigger?.isConnected) trigger.focus({ preventScroll: true });
        };
    }, []);

    useLayoutEffect(() => {
        if (!busy && error) error_ref.current?.focus({ preventScroll: true });
    }, [busy, error]);

    async function enter_room(event, payload) {
        if (pending_ref.current) return;
        pending_ref.current = true;
        set_pending_action(event);
        set_error("");
        try {
            await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            const { room } = await room_request(event, payload);
            navigate(`/room/${room.room_id}`, { state: { room } });
        } catch (failure) {
            if (failure.message === "ALREADY_IN_ROOM") {
                try {
                    const { room } = await room_request("room_get");
                    if (window.confirm("이미 참가 중인 방이 있습니다. 기존 방으로 돌아가시겠습니까?")) {
                        const path = room.match_type === "practice"
                            ? "/game/practice"
                            : `/room/${room.room_id}`;
                        navigate(path, { state: { room } });
                    } else {
                        set_error("기존 방에서 나간 후 다시 시도해주세요.");
                    }
                } catch {
                    set_error("기존 방 정보를 확인하지 못했습니다. 다시 시도해주세요.");
                }
            } else if (failure.message === "REWARD_PENDING") {
                set_error("이전 대국 보상 지급 확인 중입니다. 잠시 후 다시 시도해주세요.");
            } else {
                set_error(failure.message);
            }
        } finally {
            pending_ref.current = false;
            set_pending_action("");
        }
    }

    function create_room(event) {
        event.preventDefault();
        if (!host_mode || pending_ref.current) return;
        enter_room("room_create", { game_mode: host_mode });
    }

    function join_room(event) {
        event.preventDefault();
        if (!/^[A-Z0-9]{6}$/.test(room_code)) {
            set_error("영문·숫자 방 코드 6자리를 입력해주세요.");
            return;
        }
        enter_room("room_join", { code: room_code });
    }

    async function close_dialog() {
        if (busy || modal_ref.current?.dataset.dismissing) return;
        if (await dismiss_popup(modal_ref.current)) on_close();
    }

    return (
        <dialog
            ref={modal_ref}
            className="match_hall_dialog match_hall_invite"
            data-friend-scene
            aria-labelledby="friend_match_title"
            aria-busy={busy}
            onClick={dialog_backdrop(close_dialog)}
            onCancel={(event) => {
                event.preventDefault();
                close_dialog();
            }}
        >
            <div className="friend_scene_layout">
                <header className="friend_scene_title">
                    <h2 id="friend_match_title" ref={title_ref} tabIndex={-1}>친선 대국</h2>
                </header>
                <UiClose className="friend_scene_close" onClick={close_dialog} disabled={busy} />
                <div className="friend_scene_commands">
                    <form className="friend_scene_host" onSubmit={create_room}>
                        <fieldset className="friend_scene_mode_group" disabled={busy}>
                            <legend>방 만들기</legend>
                            <div className="friend_scene_modes">
                                {[
                                    { id: "tonpuu", label: "동풍전", detail: "동장만" },
                                    { id: "hanchan", label: "반장전", detail: "동장 · 남장" }
                                ].map((mode) => (
                                    <label className="friend_scene_mode" key={mode.id}>
                                        <input
                                            type="radio"
                                            name="friend_game_mode"
                                            value={mode.id}
                                            checked={host_mode === mode.id}
                                            onChange={() => {
                                                set_host_mode(mode.id);
                                                set_error("");
                                            }}
                                        />
                                        <span className="friend_scene_mode_card">
                                            <strong>{mode.label}</strong>
                                            <small>{mode.detail}</small>
                                            <svg className="friend_scene_mode_mark" viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false">
                                                <path d="m3.5 8 3 3 6-6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                                            </svg>
                                        </span>
                                    </label>
                                ))}
                            </div>
                        </fieldset>
                        <UiButton
                            ui_kind="action"
                            className="friend_scene_create"
                            type="submit"
                            disabled={busy || !host_mode}
                            data-creating={creating || undefined}
                        >
                            <span className="friend_scene_create_content">
                                {creating && <span className="friend_scene_create_spinner" aria-hidden="true" />}
                                <span>{creating ? "생성 중…" : "방 생성"}</span>
                            </span>
                        </UiButton>
                    </form>
                    <form className="friend_scene_invite" onSubmit={join_room}>
                        <label htmlFor="friend_scene_code">초대 코드</label>
                        <input id="friend_scene_code" type="text" autoComplete="off" autoCapitalize="characters" spellCheck={false}
                            value={room_code} disabled={busy} placeholder="영문·숫자 6자리" onChange={(event) => {
                                set_room_code(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6));
                                set_error("");
                            }} />
                        <UiButton ui_kind="action" type="submit" disabled={busy || room_code.length !== 6}>입장</UiButton>
                    </form>
                    <div className="friend_scene_feedback" aria-live="polite">
                        {busy && (
                            <span className={creating ? "friend_scene_status_sr" : undefined} role="status">
                                {creating ? "대기실을 생성하고 있습니다." : "대기실에 입장하고 있습니다..."}
                            </span>
                        )}
                        {error && <p ref={error_ref} role="alert" tabIndex={-1}>{error}</p>}
                    </div>
                </div>
            </div>
        </dialog>
    );
}
