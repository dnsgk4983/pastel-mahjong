import { useLayoutEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import gsap from "gsap";
import { get_settings } from "../services/settings";

import {
    get_profile
} from "../services/profile";

export default function FriendMatch({ on_close }) {
    const modal_ref = useRef(null);
    const navigate = useNavigate();

    const [nickname] = useState(
        () => get_profile().nickname
    );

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

    function validate_nickname() {
        const value = nickname.trim();

        if (value.length < 2 || value.length > 12) {
            set_error("닉네임은 2~12자로 입력해주세요.");

            return false;
        }


        set_error("");

        return true;
    }

    function create_room() {
        if (!validate_nickname()) {
            return;
        }

        const code = String(
            Math.floor(100000 + Math.random() * 900000)
        );

        navigate(`/room/${crypto.randomUUID()}`, {
            state: {
                room_code: code,
                is_host: true,
                nickname: nickname.trim(),
                game_mode: game_mode
            }
        });
    }

    function join_room() {
        if (!validate_nickname()) {
            return;
        }

        if (!/^\d{6}$/.test(room_code)) {
            set_error("방 코드 6자리를 입력해주세요.");

            return;
        }

        navigate(`/room/${crypto.randomUUID()}`, {
            state: {
                room_code: room_code,
                is_host: false,
                nickname: nickname.trim()
            }
        });
    }

    return (
        <div className="friend_match" ref={modal_ref}>
            <div
                className="friend_match_overlay"
                onClick={on_close}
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

                    <button
                        className="friend_match_close"
                        onClick={on_close}
                        aria-label="닫기"
                    >
                        ×
                    </button>
                </header>

                <div className="friend_match_field">
                    <label htmlFor="nickname">
                        닉네임
                    </label>

                    <input
                        id="nickname"
                        type="text"
                        value={nickname}
                        maxLength={12}
                        placeholder="닉네임을 입력해주세요."
                        readOnly
                    />
                </div>

                <div className="friend_match_section">
                    <h3>방 만들기</h3>

                    <div className="friend_match_modes">
                        <button
                            className={
                                game_mode === "tonpuu"
                                    ? "is_active"
                                    : ""
                            }
                            onClick={() => {
                                set_game_mode("tonpuu");
                            }}
                        >
                            동풍전
                        </button>

                        <button
                            className={
                                game_mode === "hanchan"
                                    ? "is_active"
                                    : ""
                            }
                            onClick={() => {
                                set_game_mode("hanchan");
                            }}
                        >
                            반장전
                        </button>
                    </div>

                    <button
                        className="friend_match_primary"
                        onClick={create_room}
                    >
                        방 생성
                    </button>
                </div>

                <div className="friend_match_section">
                    <h3>방 참가하기</h3>

                    <div className="friend_match_join">
                        <input
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            value={room_code}
                            placeholder="방 코드 6자리"
                            aria-label="방 코드"
                            onChange={(event) => {
                                set_room_code(
                                    event.target.value.replace(/\D/g, "")
                                );

                                set_error("");
                            }}
                        />

                        <button onClick={join_room}>
                            참가
                        </button>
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