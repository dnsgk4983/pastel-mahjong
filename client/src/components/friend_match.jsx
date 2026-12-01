import { UiButton } from "./ui_controls";
import { createPortal } from "react-dom";
import Entry from "../pages/entry";
import { useLayoutEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import gsap from "gsap";
import { get_settings } from "../services/settings";

import { room_request } from "../services/friend_room";

export default function FriendMatch({ on_close }) {
    const modal_ref = useRef(null);
    const navigate = useNavigate();

    const [busy, set_busy] = useState(false);
    const [loading_message, set_loading_message] = useState("");
    const pending_ref = useRef(false);
    const [room_code, set_room_code] = useState("");
    const [game_mode, set_game_mode] = useState("hanchan");
    const [error, set_error] = useState("");

    useLayoutEffect(() => {
        if (!get_settings().motion || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            return;
        }

        const context = gsap.context(() => {
            gsap.from(".friend_match_overlay", {
                opacity: 0,
                duration: 0.25
            });

            gsap.from(".friend_match_panel", {
                opacity: 0,
                scale: 0.95,
                y: 20,
                duration: 0.4,
                ease: "power2.out"
            });
        }, modal_ref);

        return () => context.revert();
    }, []);

    async function enter_room(event, payload) {
        if (pending_ref.current) return;
        pending_ref.current = true;
        set_busy(true);
        set_loading_message(event === "room_create" ? "대기실을 생성하고 있습니다..." : "대기실에 입장하고 있습니다...");
        set_error("");
        try {
            await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            const started_at = performance.now();
            const { room } = await room_request(event, payload);
            if (event === "room_create") {
                const remaining = Math.max(0, 2500 - (performance.now() - started_at));
                if (remaining > 0) {
                    await new Promise((resolve) => setTimeout(resolve, remaining));
                }
            }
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
            set_busy(false);
        }
    }

    function create_room() {
        enter_room("room_create", { game_mode });
    }

    function join_room() {
        if (!/^[A-Z0-9]{6}$/.test(room_code)) {
            set_error("영문·숫자 방 코드 6자리를 입력해주세요.");
            return;
        }
        enter_room("room_join", { code: room_code });
    }

    return (
        <div className="friend_match" ref={modal_ref}>
            {busy && createPortal(
                <div className="app room_loading_overlay" style={{ position: "fixed", inset: 0, zIndex: 2147483647, width: "100vw", height: "100dvh" }}>
                    <Entry loading loading_message={loading_message} />
                </div>, document.body
            )}
            <div
                className="friend_match_overlay"
                onClick={busy ? undefined : on_close}
            />

            <section
                className="friend_match_panel"
                role="dialog"
                aria-modal="true"
                aria-labelledby="friend_match_title"
            >
                <header className="friend_match_header">
                    <h2 id="friend_match_title">
                        친선 대국
                    </h2>

                    <UiButton ui_kind="icon"
                        className="friend_match_close"
                        onClick={busy ? undefined : on_close}
                        aria-label="닫기"
                    >
                        ×
                    </UiButton>
                </header>

                <div className="friend_match_section">
                    <h3>방 만들기</h3>

                    <div className="friend_match_modes">
                        <UiButton ui_kind="action"
                            className={
                                game_mode === "tonpuu"
                                    ? "is_active"
                                    : ""
                            }
                            aria-pressed={game_mode === "tonpuu"}
                            disabled={busy}
                            onClick={() => {
                                set_game_mode("tonpuu");
                            }}
                        >
                            동풍전
                        </UiButton>

                        <UiButton ui_kind="action"
                            className={
                                game_mode === "hanchan"
                                    ? "is_active"
                                    : ""
                            }
                            aria-pressed={game_mode === "hanchan"}
                            disabled={busy}
                            onClick={() => {
                                set_game_mode("hanchan");
                            }}
                        >
                            반장전
                        </UiButton>
                    </div>

                    <UiButton ui_kind="action"
                        className="friend_match_primary"
                        onClick={create_room}
                        disabled={busy}
                    >
                        방 생성
                    </UiButton>
                </div>

                <div className="friend_match_section">
                    <h3>방 참가하기</h3>

                    <div className="friend_match_join">
                        <input
                            type="text"
                            autoCapitalize="characters"
                            autoComplete="off"
                            maxLength={6}
                            value={room_code}
                            placeholder="방 코드 6자리"
                            aria-label="방 코드"
                            onChange={(event) => {
                                set_room_code(
                                    event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "")
                                );

                                set_error("");
                            }}
                        />

                        <UiButton ui_kind="action" onClick={join_room} disabled={busy || room_code.length !== 6}>
                            참가
                        </UiButton>
                    </div>
                </div>

                <p
                    className="friend_match_error"
                    aria-live="polite"
                >
                    {error}
                </p>
            </section>
        </div>
    );
}