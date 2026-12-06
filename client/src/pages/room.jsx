import SceneTrails from "../components/scene_trails";
import PlayerTitle, { use_player_title } from "../components/player_title";
import { ProfilePortrait } from "../components/profile_frame";
import { UiButton } from "../components/ui_controls";
import { show_toast } from "../components/toast_host";
import { dialog_backdrop } from "../services/dialog_backdrop";
import { createPortal } from "react-dom";
import Entry from "./entry";
import {
    useEffect,
    useRef,
    useState
} from "react";

import {
    useLocation,
    useNavigate,
    useParams
} from "react-router-dom";

import { get_equipped_skins, skin_catalog, use_skin_revision, refresh_skins } from "../services/skins";
import { get_player } from "../services/auth";
import socket from "../services/socket";
import { room_request } from "../services/friend_room";
import "../styles/components/_match_hall.scss";
import "../styles/components/_room_table_wait.scss";
import { get_settings } from "../services/settings";

export default function Room() {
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
    const equipped_title = use_player_title(player_id, true, !player_id);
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
    const is_host = Boolean(room && player_id && room.host_id === player_id);
    const game_mode = room?.game_mode || "hanchan";
    const is_ready = Boolean(room?.players.find((player) => player.id === player_id)?.ready);
    const players = Array.from({ length: 4 }, (_, index) => {
        const player = room?.players[index];
        return player ? { ...player, oshi_mark: player.id === player_id ? get_player()?.oshi?.oshi_mark : player.oshi_mark, is_host: player.id === room.host_id, is_ready: player.ready || player.id === room.host_id, is_local: player.id === player_id, is_bot: player.is_ai } : null;
    });
    const ready_count = players.filter((player) => player?.is_ready).length;
    const player_count = players.filter(Boolean).length;
    const test_player_count = players.filter((player) => player?.is_bot).length;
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

    async function copy_code() {
        if (!room?.code) return;
        try {
            await navigator.clipboard.writeText(room.code);
            show_toast("초대 코드 복사 완료");
        } catch {
            show_toast("복사하지 못했어요. 초대 코드 복사 버튼을 다시 눌러주세요.", "error");
        }
    }

    return (
        <section className="match_hall_room room_table_wait room_muster_stage" data-room-theme={get_settings().christmas_lobby ? "winter" : "regular"}>
            <SceneTrails studio />
            {busy && starting_ref.current && createPortal(
                <div className="match_hall_fullscreen_progress">
                    <Entry loading loading_message="대국을 준비하고 있습니다..." />
                </div>, document.body
            )}

            <div className="room_center_stage">
                <header className="match_hall_room_header">
                    <div>
                        <span className="room_mode">친선 대국 · {game_mode === "tonpuu" ? "동풍전" : "반장전"}</span>
                        <h1>대국 대기실</h1>
                    </div>
                    <UiButton ui_kind="action" className="match_hall_danger" onClick={() => leave_dialog_ref.current?.showModal()}>나가기</UiButton>
                </header>

                <div className="room_wait_deck">
                    <section className="match_hall_roster" aria-label="대국 참가 카드">
                        <ol className="room_card_lane" role="list">
                            {players.map((player, index) => {
                                const profile_skin = player?.is_bot ? null : player?.is_local ? local_profile : skin_catalog.find((skin) => skin.id === room_profiles[player?.id]);
                                const tags = [player?.is_local && "나", player?.is_bot && "AI"].filter(Boolean);
                                return (
                                    <li key={index} data-local={player?.is_local || undefined} data-seat={player?.is_ready ? "ready" : player ? "joined" : "vacant"}>
                                        <div className="room_seat_heading">
                                            <span>{String(index + 1).padStart(2, "0")}</span>
                                            {player?.is_host && <span className="room_host_label">방장</span>}
                                        </div>
                                        <div className="match_hall_seat_face" aria-hidden="true">
                                            {!player ? (
                                                <svg className="room_vacant_seat_icon" viewBox="0 0 32 32" fill="none" focusable="false">
                                                    <circle cx="16" cy="11" r="3.75" stroke="currentColor" strokeWidth="1.8" />
                                                    <path d="M8.5 24v-1a4.5 4.5 0 0 1 4.5-4.5h6a4.5 4.5 0 0 1 4.5 4.5v1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                                                </svg>
                                            ) : profile_skin?.image ? <ProfilePortrait skin={profile_skin} /> : (
                                                <span>{player?.is_bot ? "AI" : player ? profile_skin?.symbol || player.nickname?.slice(0, 1) : null}</span>
                                            )}
                                        </div>
                                        <div className="room_seat_identity">
                                            <span className="match_hall_seat_name" title={player?.nickname}>{player?.nickname || "빈 좌석"}</span>
                                            <span className="room_seat_meta">
                                                {player?.is_local && <PlayerTitle title={equipped_title} />}
                                                {player?.oshi_mark && <span aria-hidden="true">{player.oshi_mark}</span>}
                                                {tags.length > 0 && <span>{tags.join(" · ")}</span>}
                                            </span>
                                        </div>
                                        <span className="match_hall_seat_status">
                                            <svg viewBox="0 0 12 12" fill="none" aria-hidden="true" focusable="false">
                                                {player?.is_ready
                                                    ? <path d="m2.2 6.2 2.4 2.4 5.2-5.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                                                    : <circle cx="6" cy="6" r={player ? 3 : 1.7} stroke={player ? "currentColor" : undefined} strokeWidth="1.35" fill={player ? "none" : "currentColor"} />}
                                            </svg>
                                            {player ? player.is_ready ? "준비 완료" : "준비 중" : "참가 대기"}
                                        </span>
                                    </li>
                                );
                            })}
                        </ol>
                    </section>

                    <aside className="room_wait_dispatch" aria-label="대국 정보와 초대">
                        <div className="match_hall_code">
                            <UiButton
                                ui_kind="action"
                                className="match_hall_secondary room_copy_button"
                                disabled={!room?.code}
                                onClick={copy_code}
                            >
                                초대 코드 복사
                            </UiButton>
                        </div>
                        <div className="room_rules">
                            <span>대국 규칙</span>
                            <p>{game_mode === "tonpuu" ? "동풍전" : "반장전"} · 25,000점 · 적도라</p>
                        </div>
                        {is_host && (
                            <div className="match_hall_ai">
                                <span>AI 참가</span>
                                <UiButton ui_kind="compact" onClick={decrease_test_players} disabled={busy || test_player_count === 0} aria-label="AI 플레이어 감소">−</UiButton>
                                <strong>{test_player_count}명</strong>
                                <UiButton ui_kind="compact" onClick={increase_test_players} disabled={busy || player_count === 4} aria-label="AI 플레이어 증가">+</UiButton>
                            </div>
                        )}
                    </aside>
                </div>

                <footer className="room_control_dock match_hall_launch">
                    <div className="room_launch_status">
                        <strong>참가 {player_count} / 4 · 준비 {ready_count} / 4</strong>
                        <p role={error ? "alert" : "status"}>{get_room_status()}</p>
                    </div>
                    {is_host ? (
                        <UiButton ui_kind="primary" className="match_hall_primary" onClick={start_game} disabled={!can_start}>대국 시작</UiButton>
                    ) : (
                        <UiButton ui_kind={is_ready ? "action" : "primary"} className={is_ready ? "match_hall_secondary" : "match_hall_primary"} onClick={toggle_ready} disabled={busy || !room}>
                            {is_ready ? "준비 취소" : "준비 완료"}
                        </UiButton>
                    )}
                </footer>
            </div>

            <dialog ref={leave_dialog_ref} onClick={dialog_backdrop()} className="match_hall_dialog match_hall_leave" aria-labelledby="room_leave_title">
                <h2 id="room_leave_title" tabIndex={-1} autoFocus>방에서 나가시겠습니까?</h2>
                <p>로비로 돌아갑니다.</p>
                <footer className="match_hall_actions room_leave_actions">
                    <UiButton ui_kind="action" className="room_stay_button" onClick={() => leave_dialog_ref.current?.close()}>취소</UiButton>
                    <UiButton ui_kind="action" className="match_hall_danger" onClick={leave_room}>나가기</UiButton>
                </footer>
            </dialog>
        </section>
    );
}
