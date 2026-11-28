import {
    useLayoutEffect,
    useRef,
    useState
} from "react";

import {
    useLocation,
    useNavigate,
    useParams
} from "react-router-dom";

import gsap from "gsap";

import RoomCode from "../components/room_code";
import { get_profile } from "../services/profile";

export default function Room() {
    const room_ref = useRef(null);
    const leave_dialog_ref = useRef(null);
    const navigate = useNavigate();
    const location = useLocation();

    const { room_id } = useParams();

    const nickname =
        location.state?.nickname ||
        get_profile().nickname ||
        "게스트";

    const is_host = location.state?.is_host === true;

    const game_mode =
        location.state?.game_mode || "hanchan";

    const [test_player_count, set_test_player_count] =
        useState(0);

    const [is_auto_fill, set_is_auto_fill] =
        useState(true);

    const [is_ready, set_is_ready] =
        useState(is_host);

    const players = [
        {
            id: "local_player",
            nickname: nickname,
            oshi_mark: get_profile().oshi?.oshi_mark || "",
            is_host: is_host,
            is_ready: is_ready,
            is_local: true,
            is_bot: false
        },
        ...Array.from({
            length: 3
        }, (_, index) => {
            if (index >= test_player_count) {
                return null;
            }

            return {
                id: `test_player_${index + 1}`,
                nickname: `테스트 플레이어 ${index + 1}`,
                is_host: false,
                is_ready: true,
                is_local: false,
                is_bot: true
            };
        })
    ];

    const player_count =
        players.filter(Boolean).length;

    const auto_fill_count =
        is_auto_fill ? 4 - player_count : 0;

    const can_start =
        is_host &&
        (
            player_count === 4 ||
            is_auto_fill
        ) &&
        players
            .filter(Boolean)
            .every((player) => player.is_ready);

    useLayoutEffect(() => {
        const context = gsap.context(() => {
            const timeline = gsap.timeline();

            timeline.from(".room_header", {
                opacity: 0,
                y: -20,
                duration: 0.5,
                ease: "power2.out"
            });

            timeline.from(".room_information", {
                opacity: 0,
                y: 15,
                duration: 0.4,
                ease: "power2.out"
            }, "-=0.2");

            timeline.from(".room_player", {
                opacity: 0,
                y: 30,
                duration: 0.5,
                stagger: 0.1,
                ease: "power2.out"
            }, "-=0.2");

            timeline.from(".room_test_settings", {
                opacity: 0,
                y: 15,
                duration: 0.4,
                ease: "power2.out"
            }, "-=0.2");

            timeline.from(".room_footer", {
                opacity: 0,
                y: 20,
                duration: 0.4,
                ease: "power2.out"
            }, "-=0.2");
        }, room_ref);

        return () => context.revert();
    }, []);

    function increase_test_players() {
        if (!is_host) {
            return;
        }

        set_test_player_count((previous) => {
            return Math.min(previous + 1, 3);
        });
    }

    function decrease_test_players() {
        if (!is_host) {
            return;
        }

        set_test_player_count((previous) => {
            return Math.max(previous - 1, 0);
        });
    }

    function change_test_player_count(event) {
        if (!is_host) {
            return;
        }

        const count = Number(event.target.value);

        set_test_player_count(
            Math.max(0, Math.min(count, 3))
        );
    }

    function toggle_auto_fill() {
        if (!is_host) {
            return;
        }

        set_is_auto_fill((previous) => !previous);
    }

    function toggle_ready() {
        if (is_host) {
            return;
        }

        set_is_ready((previous) => !previous);
    }

    function start_game() {
        if (!can_start) {
            return;
        }

        const final_players = players.map(
            (player, index) => {
                if (player) {
                    return player;
                }

                return {
                    id: `auto_bot_${index}`,
                    nickname: `AI 플레이어 ${index}`,
                    is_host: false,
                    is_ready: true,
                    is_local: false,
                    is_bot: true
                };
            }
        );

        navigate(`/game/${room_id}`, {
            state: {
                room_code: location.state?.room_code || room_id,
                players: final_players,
                game_mode: game_mode,
                is_host: is_host,
                is_test_game: true,
                is_auto_fill: is_auto_fill
            }
        });
    }

    function leave_room() {
        navigate("/lobby", { replace: true });
    }

    function get_room_status() {
        if (!is_host) {
            return is_ready
                ? "방장의 대국 시작을 기다리고 있습니다."
                : "준비 완료 버튼을 눌러주세요.";
        }

        if (can_start && auto_fill_count > 0) {
            return `AI ${auto_fill_count}명이 자동으로 충원됩니다.`;
        }

        if (can_start) {
            return "모든 플레이어가 준비되었습니다.";
        }

        return "참가 인원이 부족합니다.";
    }

    return (
        <section className="room" ref={room_ref}>
            <header className="room_header">
                <div className="room_heading">
                    <span>FRIEND MATCH</span>

                    <h1>친구 대전</h1>
                </div>

                <RoomCode
                    key={room_id}
                    room_id={location.state?.room_code || room_id}
                />
            </header>

            <div className="room_information">
                <div>
                    <span>대국 방식</span>

                    <strong>
                        {game_mode === "tonpuu"
                            ? "동풍전"
                            : "반장전"}
                    </strong>
                </div>

                <div>
                    <span>참가 인원</span>

                    <strong>
                        {player_count} / 4
                    </strong>
                </div>

                <div>
                    <span>초기 점수</span>

                    <strong>25,000</strong>
                </div>

                <div>
                    <span>적도라</span>

                    <strong>사용</strong>
                </div>
            </div>

            <div className="room_players">
                {players.map((player, index) => (
                    <article
                        key={index}
                        className={[
                            "room_player",
                            player
                                ? "is_joined"
                                : "is_empty",
                            !player && is_auto_fill
                                ? "is_auto_fill"
                                : ""
                        ].filter(Boolean).join(" ")}
                    >
                        <div className="room_player_number">
                            PLAYER {index + 1}
                        </div>

                        {player ? (
                            <>
                                <div className="room_player_avatar">
                                    {player.is_bot
                                        ? "AI"
                                        : player.nickname.slice(0, 1)}
                                </div>

                                <h2 className="player_display_name">{player.oshi_mark && <span className="player_display_oshi">{player.oshi_mark}</span>}<span>{player.nickname}</span></h2>

                                <div className="room_player_badges">
                                    {player.is_host && (
                                        <span>방장</span>
                                    )}

                                    {player.is_local && (
                                        <span>나</span>
                                    )}

                                    {player.is_bot && (
                                        <span>테스트</span>
                                    )}
                                </div>

                                <div
                                    className={[
                                        "room_player_status",
                                        player.is_ready
                                            ? "is_ready"
                                            : ""
                                    ].join(" ")}
                                >
                                    {player.is_ready
                                        ? "준비 완료"
                                        : "준비 중"}
                                </div>
                            </>
                        ) : (
                            <>
                                <div className="room_player_avatar">
                                    {is_auto_fill ? "AI" : "+"}
                                </div>

                                <h2>
                                    {is_auto_fill
                                        ? "자동 AI"
                                        : "빈자리"}
                                </h2>

                                <div className="room_player_badges">
                                    {is_auto_fill && (
                                        <span>자동 충원</span>
                                    )}
                                </div>

                                <div className="room_player_status">
                                    {is_auto_fill
                                        ? "대국 시작 시 참가"
                                        : "참가 대기 중"}
                                </div>
                            </>
                        )}
                    </article>
                ))}
            </div>

            {is_host && (
                <section className="room_test_settings">
                    <div className="room_test_heading">
                        <h2>테스트 대국 설정</h2>

                        <span>DEVELOPMENT MODE</span>
                    </div>

                    <div className="room_test_controls">
                        <div className="room_test_count">
                            <span>테스트 플레이어</span>

                            <button
                                type="button"
                                onClick={decrease_test_players}
                                disabled={test_player_count === 0}
                                aria-label="테스트 플레이어 감소"
                            >
                                −
                            </button>

                            <strong>
                                {test_player_count}명
                            </strong>

                            <button
                                type="button"
                                onClick={increase_test_players}
                                disabled={test_player_count === 3}
                                aria-label="테스트 플레이어 증가"
                            >
                                +
                            </button>

                            <input
                                type="range"
                                min="0"
                                max="3"
                                step="1"
                                value={test_player_count}
                                onChange={change_test_player_count}
                                aria-label="테스트 플레이어 인원"
                            />
                        </div>

                        <div className="room_test_auto_fill">
                            <span>AI 자동 충원</span>

                            <button
                                type="button"
                                role="switch"
                                aria-label="AI 자동 충원"
                                aria-checked={is_auto_fill}
                                className={[
                                    "room_test_switch",
                                    is_auto_fill
                                        ? "is_active"
                                        : ""
                                ].join(" ")}
                                onClick={toggle_auto_fill}
                            >
                                <span />
                            </button>

                            <strong>
                                {is_auto_fill ? "ON" : "OFF"}
                            </strong>
                        </div>
                    </div>
                </section>
            )}

            <footer className="room_footer">
                <button
                    className="room_button"
                    onClick={() => leave_dialog_ref.current?.showModal()}
                >
                    나가기
                </button>

                <div className="room_footer_center">
                    <p>{get_room_status()}</p>
                </div>

                {is_host ? (
                    <button
                        className="room_button is_primary"
                        onClick={start_game}
                        disabled={!can_start}
                    >
                        대국 시작
                    </button>
                ) : (
                    <button
                        className="room_button is_primary"
                        onClick={toggle_ready}
                    >
                        {is_ready
                            ? "준비 취소"
                            : "준비 완료"}
                    </button>
                )}
            </footer>

            <dialog
                ref={leave_dialog_ref}
                className="room_leave_dialog"
                aria-labelledby="room_leave_title"
            >
                <h2 id="room_leave_title">방에서 나가시겠습니까?</h2>
                <p>로비로 돌아갑니다.</p>
                <div className="room_leave_actions">
                    <button
                        type="button"
                        autoFocus
                        onClick={() => leave_dialog_ref.current?.close()}
                    >
                        취소
                    </button>
                    <button
                        type="button"
                        className="room_leave_confirm"
                        onClick={leave_room}
                    >
                        나가기
                    </button>
                </div>
            </dialog>
        </section>
    );
}