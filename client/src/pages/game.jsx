import { dismiss_popup } from "../services/popup_motion";
import { UiButton } from "../components/ui_controls";
import { dialog_backdrop } from "../services/dialog_backdrop";
import { use_game_skins } from "../hooks/use_game_skins";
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
import socket from "../services/socket";

import PracticeGame from "../components/practice_game";
import GameTable from "../components/game_table";
import GameSettings from "../components/game_settings";
import RoomCode from "../components/room_code";

import { get_settings, save_settings } from "../services/settings";
import { get_profile } from "../services/profile";

export default function Game() {
    const { room_id } = useParams();
    const [authorized, set_authorized] = useState(import.meta.env.DEV ? true : null);
    const test_route = ["declarations", "demo"].includes(room_id);
    useEffect(() => {
        if (!test_route || import.meta.env.DEV) return;
        let active = true;
        function verify() {
            socket.timeout(5000).emit("admin_presence", (error, result) => {
                if (active) set_authorized(!error && result?.success === true);
            });
        }
        function revoke() {
            set_authorized(false);
        }
        socket.on("connect", verify);
        socket.on("disconnect", revoke);
        if (socket.connected) verify();
        return () => {
            active = false;
            socket.off("connect", verify);
            socket.off("disconnect", revoke);
        };
    }, [test_route]);
    if (test_route) {
        if (authorized === true) return <LocalGame />;
        return <div role="status">{authorized === null ? "관리자 권한 확인 중…" : "관리자 전용 테스트입니다."}</div>;
    }
    return room_id === "practice" ? <PracticeGame /> : <PracticeGame friend_room_id={room_id} />;
}

function LocalGame() {
    const game_ref = useRef(null);
    const skin_style = use_game_skins();
    const dialog_ref = useRef(null);
    const [dialog_mode, set_dialog_mode] = useState("settings");
    const [settings, set_settings] = useState(get_settings);
    const [notice, set_notice] = useState("");
    const navigate = useNavigate();
    const location = useLocation();

    const { room_id } = useParams();

    const default_players = [
        {
            id: "local_player",
            nickname: get_profile().nickname || "플레이어",
            oshi_mark: get_profile().oshi?.oshi_mark || "",
            is_local: true
        },
        {
            id: "test_player_1",
            nickname: "테스트 플레이어 1"
        },
        {
            id: "test_player_2",
            nickname: "테스트 플레이어 2"
        },
        {
            id: "test_player_3",
            nickname: "테스트 플레이어 3"
        }
    ];

    const players =
        location.state?.players?.filter(Boolean) ||
        default_players;

    const game_mode =
        location.state?.game_mode || "hanchan";

    useLayoutEffect(() => {
        if (!get_settings().motion || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            return;
        }

        const context = gsap.context(() => {
            const timeline = gsap.timeline();

            timeline.from(".game_header", {
                opacity: 0,

                duration: 0.4,
                ease: "power2.out"
            });

            timeline.from(".game_table", {
                opacity: 0,
                duration: 0.6,
                ease: "power2.out"
            }, "-=0.2");

            timeline.fromTo(".game_player", { opacity: 0 }, {
                opacity: 1,
                duration: 0.4,
                stagger: 0.1,
                clearProps: "opacity"
            }, "-=0.2");
        }, game_ref);

        return () => context.revert();
    }, []);

    function open_dialog(mode) {
        set_dialog_mode(mode);
        set_notice("");
        dialog_ref.current.showModal();
    }

    function close_game_dialog() {
        if (!dialog_ref.current?.dataset.dismissing) dismiss_popup(dialog_ref.current);
    }

    function toggle_dark_mode() {
        const next_settings = { ...settings, dark_mode: !settings.dark_mode };

        try {
            save_settings(next_settings);
            set_settings(next_settings);
            set_notice("");
        } catch {
            set_notice("설정을 저장하지 못했습니다.");
        }
    }

    function toggle_motion() {
        const next_settings = { ...settings, motion: !settings.motion };

        try {
            save_settings(next_settings);
            set_settings(next_settings);
        } catch {
            set_notice("설정을 저장하지 못했습니다.");
        }
    }

    return (
        <section className="game" ref={game_ref} style={skin_style} data-equipped-frame={skin_style["--frame_display"] === "block" || undefined}>
            <header className="game_header">
                <div className="game_header_information">
                    <small className="nova_battle_header_label">대국</small>
                    <strong>
                        {game_mode === "tonpuu"
                            ? "동풍전"
                            : "반장전"}
                    </strong>

                    {["demo", "declarations"].includes(room_id) ? (
                        <span>테스트 대국</span>
                    ) : (
                        <RoomCode
                            key={room_id}
                            room_id={location.state?.room_code || room_id}
                        />
                    )}
                </div>

                <div className="game_header_actions">
                    <GameSettings />

                    <UiButton ui_kind="compact" className="danger_action" type="button" onClick={() => open_dialog("leave")}>
                        나가기
                    </UiButton>
                </div>
            </header>

            <div className="game_content battle_stage">
                <GameTable
                    players={players}
                    game_mode={game_mode}
                    is_declaration_test={room_id === "declarations"}
                />
            </div>
            <dialog className="game_dialog battle_popup game_leave_dialog" ref={dialog_ref} onClick={dialog_backdrop(close_game_dialog)} onCancel={(event) => {
                event.preventDefault();
                close_game_dialog();
            }} aria-labelledby="game_dialog_title">
                <h2 id="game_dialog_title" tabIndex={-1} autoFocus>{dialog_mode === "leave" ? "대국 나가기" : "환경설정"}</h2>
                {dialog_mode === "leave" ? (
                    <>
                        <p>대국에서 나가시겠습니까? 현재 대국은 종료됩니다.</p>
                        <div className="game_dialog_actions">
                            <UiButton ui_kind="action" type="button" className="battle_leave_cancel" onClick={close_game_dialog}>취소</UiButton>
                            <UiButton ui_kind="action" type="button" className="danger_action" onClick={() => navigate("/lobby")}>나가기</UiButton>
                        </div>
                    </>
                ) : (
                    <>
                        <div className="game_dialog_row">
                            <span>다크 모드</span>
                            <UiButton ui_kind="surface" type="button" className="settings_switch" role="switch" aria-label="다크 모드" aria-checked={settings.dark_mode} onClick={toggle_dark_mode}>
                                <span />
                            </UiButton>
                        </div>
                        <div className="game_dialog_row">
                            <span>화면 전환 효과</span>
                            <UiButton ui_kind="surface" type="button" className="settings_switch" role="switch" aria-label="화면 전환 효과" aria-checked={settings.motion} onClick={toggle_motion}>
                                <span />
                            </UiButton>
                        </div>
                        {notice && <p role="status">{notice}</p>}
                        <div className="game_dialog_actions">
                            <UiButton ui_kind="action" type="button" className="ui_close_text game_dialog_primary" onClick={close_game_dialog}>닫기</UiButton>
                        </div>
                    </>
                )}
            </dialog>
        </section>
    );
}