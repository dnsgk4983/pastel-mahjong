import { UiButton } from "../components/ui_controls";
import { dialog_backdrop } from "../services/dialog_backdrop";
import { createPortal } from "react-dom";
import Entry from "./entry";
import {
    useEffect,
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
import { get_settings } from "../services/settings";

import "../styles/pages/_room_polish.scss";

import PageHeader from "../components/page_header";
import { get_equipped_skins, skin_catalog, use_skin_revision, refresh_skins } from "../services/skins";
import RoomCode from "../components/room_code";
import { get_player } from "../services/auth";
import socket from "../services/socket";
import { room_request } from "../services/friend_room";

export default function Room() {
    const room_ref = useRef(null);
    const leave_dialog_ref = useRef(null);
    const navigate = useNavigate();
    const location = useLocation();

    const { room_id } = useParams();

    const [room, set_room] = useState(location.state?.room || null);
    const [error, set_error] = useState("");
    const [busy, set_busy] = useState(false);
    const pending_ref = useRef(false);
    const starting_ref = useRef(false);
    const player_id = get_player()?.id;
    use_skin_revision();
    useEffect(() => {
        refresh_skins().catch(console.error);
    }, []);
    const local_profile = get_equipped_skins().profile;
    const [room_profiles, set_room_profiles] = useState({});
    const profile_members = (room?.players || []).filter((player) => !player.is_ai).map((player) => player.id).sort().join(",");

    useEffect(() => {
        let active = true;
        if (!profile_members) return;
        function refresh_profiles() {
            room_request("room_profiles", { room_id }).then((result) => {
                if (active) set_room_profiles(result.profiles || {});
            }).catch(() => {});
        }
        refresh_profiles();
        socket.on("connect", refresh_profiles);
        return () => {
            active = false;
            socket.off("connect", refresh_profiles);
        };
    }, [room_id, profile_members]);
    const is_host = room?.host_id === player_id;
    const game_mode = room?.game_mode || "hanchan";
    const is_ready = Boolean(room?.players.find((player) => player.id === player_id)?.ready);
    const players = Array.from({ length: 4 }, (_, index) => {
        const player = room?.players[index];
        return player ? { ...player, oshi_mark: player.id === player_id ? get_player()?.oshi?.oshi_mark : player.oshi_mark, is_host: player.id === room.host_id, is_ready: player.ready || player.id === room.host_id, is_local: player.id === player_id, is_bot: player.is_ai } : null;
    });
    const player_count = players.filter(Boolean).length;
    const test_player_count = players.filter((player) => player?.is_bot).length;
    const is_auto_fill = false;
    const can_start = Boolean(is_host && room?.can_start && !busy);

    useEffect(() => {
        let active = true;
        function receive(next) {
            if (!active || next?.room_id !== room_id) return;
            set_room(next);
            set_error("");
            if (next.status === "playing" && !starting_ref.current) {
                navigate(`/game/${room_id}`, { replace: true, state: { server_friend: true } });
            }
        }
        function refresh() {
            room_request("room_get", { room_id }).then((result) => receive(result.room)).catch((failure) => {
                if (active) {
                    if (["NOT_IN_ROOM", "ROOM_NOT_FOUND"].includes(failure.message)) set_room(null);
                    set_error(failure.message);
                }
            });
        }
        socket.on("room_state", receive);
        socket.on("connect", refresh);
        refresh();
        return () => {
            active = false;
            socket.off("room_state", receive);
            socket.off("connect", refresh);
        };
    }, [room_id, navigate]);

    useLayoutEffect(() => {
        if (!get_settings().motion || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const context = gsap.context(() => {
            const timeline = gsap.timeline();

            timeline.from(".page_header, .room_header", {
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

    async function change_room(event, payload = {}) {
        if (pending_ref.current) return;
        pending_ref.current = true;
        set_busy(true);
        set_error("");
        try {
            const result = await room_request(event, payload);
            if (result.room) set_room(result.room);
        } catch (failure) {
            set_error(failure.message);
        } finally {
            pending_ref.current = false;
            set_busy(false);
        }
    }

    function increase_test_players() {
        change_room("room_add_ai");
    }

    function decrease_test_players() {
        const player = players.filter((item) => item?.is_bot).at(-1);
        if (player) change_room("room_remove_ai", { player_id: player.id });
    }

    function toggle_ready() {
        change_room("room_ready", { ready: !is_ready });
    }

    async function start_game() {
        if (!can_start || pending_ref.current) return;
        starting_ref.current = true;
        pending_ref.current = true;
        set_busy(true);
        try {
            await room_request("room_start");
            await room_request("game_begin");
            navigate(`/game/${room_id}`, { replace: true, state: { server_friend: true } });
        } catch (failure) {
            set_error(failure.message);
        } finally {
            starting_ref.current = false;
            pending_ref.current = false;
            set_busy(false);
        }
    }

    async function leave_room() {
        try {
            await room_request("room_leave");
            navigate("/lobby", { replace: true });
        } catch (failure) {
            if (failure.message === "NOT_IN_ROOM") navigate("/lobby", { replace: true });
            else set_error(failure.message);
        }
    }

    function get_room_status() {
        if (["NOT_IN_ROOM", "ROOM_NOT_FOUND"].includes(error)) return "대기실 연결이 종료되었습니다. 로비에서 다시 참가해주세요.";
        if (error) return "대기실 요청에 실패했습니다. 잠시 후 다시 시도해주세요.";
        if (!room) return "방 정보를 불러오는 중입니다.";
        if (!is_host) return is_ready ? "방장의 대국 시작을 기다리고 있습니다." : "준비 완료 버튼을 눌러주세요.";
        return can_start ? "모든 플레이어가 준비되었습니다." : "참가 인원 및 준비 상태를 확인해주세요.";
    }

    return (
        <section className="room room_polished room_shared_layout" ref={room_ref}>
            {busy && starting_ref.current && createPortal(
                <div style={{ position: "fixed", inset: 0, zIndex: 2147483647 }}>
                    <Entry loading loading_message="대국을 준비하고 있습니다..." />
                </div>, document.body
            )}
            <PageHeader title="친선대국" hide_back />
            <div className="room_header">
                <div className="room_heading">
                    <h2>대국 대기실</h2>
                </div>

                {room && <RoomCode
                    key={room_id}
                    room_id={room.code}
                />}
            </div>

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
                {players.map((player, index) => {
                    const profile_skin = player?.is_bot ? null : player?.is_local ? local_profile : skin_catalog.find((skin) => skin.id === room_profiles[player?.id]);
                    return (
                    <article
                        key={index}
                        className={[
                            "room_player",
                            player?.is_ready ? "is_ready_card" : "",
                            player
                                ? "is_joined"
                                : "is_empty",
                            !player && is_auto_fill
                                ? "is_auto_fill"
                                : ""
                        ].filter(Boolean).join(" ")}
                    >
                        <div className="room_player_number">
                            플레이어 {index + 1}
                        </div>

                        {player ? (
                            <>
                                <div className={`room_player_avatar${profile_skin?.image ? " has_skin" : ""}`}>
                                    {profile_skin?.image ? (
                                        <img src={profile_skin.image} alt="" draggable={false} />
                                    ) : player.is_bot ? "AI" : profile_skin?.symbol || player.nickname?.slice(0, 1) || "✦"}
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
                                        <span>AI</span>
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
                );
                })}
            </div>

            {is_host && (
                <section className="room_test_settings">
                    <div className="room_test_heading">
                        <h2>AI 참가 설정</h2>

                        <span>최대 4인</span>
                    </div>

                    <div className="room_test_controls">
                        <div className="room_test_count">
                            <span>AI 플레이어</span>

                            <UiButton ui_kind="surface"
                                type="button"
                                onClick={decrease_test_players}
                                disabled={busy || test_player_count === 0}
                                className="room_ai_step"
                                aria-label="AI 플레이어 감소"
                            >
                                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
                                    <path d="M6 12H18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                                </svg>
                            </UiButton>

                            <strong>
                                {test_player_count}명
                            </strong>

                            <UiButton ui_kind="surface"
                                type="button"
                                onClick={increase_test_players}
                                disabled={busy || player_count === 4}
                                className="room_ai_step"
                                aria-label="AI 플레이어 증가"
                            >
                                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
                                    <path d="M6 12H18 M12 6V18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                                </svg>
                            </UiButton>

                        </div>

                    </div>
                </section>
            )}

            <footer className="room_footer">
                <UiButton ui_kind="action"
                    className="room_button"
                    onClick={() => leave_dialog_ref.current?.showModal()}
                >
                    나가기
                </UiButton>

                <div className="room_footer_center">
                    <p>{get_room_status()}</p>
                </div>

                {is_host ? (
                    <UiButton ui_kind="action"
                        className="room_button is_primary"
                        onClick={start_game}
                        disabled={!can_start}
                    >
                        대국 시작
                    </UiButton>
                ) : (
                    <UiButton ui_kind="action"
                        className="room_button is_primary"
                        onClick={toggle_ready}
                        disabled={busy || !room}
                    >
                        {is_ready
                            ? "준비 취소"
                            : "준비 완료"}
                    </UiButton>
                )}
            </footer>

            <dialog
                ref={leave_dialog_ref}
                onClick={dialog_backdrop()}
                className="room_leave_dialog"
                aria-labelledby="room_leave_title"
            >
                <h2 id="room_leave_title">방에서 나가시겠습니까?</h2>
                <p>로비로 돌아갑니다.</p>
                <div className="room_leave_actions">
                    <UiButton ui_kind="action"
                        type="button"
                        autoFocus
                        onClick={() => leave_dialog_ref.current?.close()}
                    >
                        취소
                    </UiButton>
                    <UiButton ui_kind="action"
                        type="button"
                        className="room_leave_confirm"
                        onClick={leave_room}
                    >
                        나가기
                    </UiButton>
                </div>
            </dialog>
        </section>
    );
}