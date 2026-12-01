import { UiButton } from "../components/ui_controls";
import { UiTab, UiSwitch } from "../components/ui_controls";
import { dialog_backdrop } from "../services/dialog_backdrop";
import { show_toast } from "../components/toast_host";
import { logout } from "../services/auth";
import PageHeader from "../components/page_header";
import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { use_page_motion } from "../hooks/use_page_motion";
import { default_settings, get_settings, save_settings } from "../services/settings";

export default function Settings() {
    const navigate = useNavigate();
    const page_ref = useRef(null);
    const [settings, set_settings] = useState(get_settings);
    const [tab, set_tab] = useState("display");
    const logout_dialog_ref = useRef(null);
    const [logout_busy, set_logout_busy] = useState(false);
    const [logout_notice, set_logout_notice] = useState("");

    async function submit_logout() {
        set_logout_busy(true);
        set_logout_notice("");

        try {
            await logout();
            navigate("/", { replace: true });
        } catch (error) {
            set_logout_notice(error.message);
        } finally {
            set_logout_busy(false);
        }
    }

    const reset_dialog_ref = useRef(null);
    use_page_motion(page_ref, ".page_header, .mypage_card");

    function update_settings(next_settings) {
        try {
            save_settings(next_settings);
            set_settings(next_settings);
            show_toast("설정이 저장되었습니다.");
        } catch {
            show_toast("설정을 저장하지 못했습니다.", "error");
        }
    }

    function render_switch(key, title, description) {
        return (
            <div className="settings_row">
                <div>
                    <strong>{title}</strong>
                    <p>{description}</p>
                </div>
                <UiSwitch label={title} checked={settings[key]} on_change={() => update_settings({ ...settings, [key]: !settings[key] })} />
            </div>
        );
    }

    return (
        <section className="mypage settings" ref={page_ref}>
            <PageHeader title="환경설정" subtitle="SETTINGS" on_back={() => navigate("/lobby")} />
            <div className="settings_shell">
                <nav className="settings_tabs ui_tab_group ui_tab_group_vertical" aria-label="설정 분류">
                    {[["display", "화면 및 연출"], ["sound", "사운드"], ["game", "게임"], ["account", "계정 관리"]].map(([id, name]) => (
                        <UiTab key={id} aria-pressed={tab === id} onClick={() => set_tab(id)}>{name}</UiTab>
                    ))}
                </nav>
                <div className="mypage_card settings_panel">
                    {tab === "display" && <>
                        <h2>화면 및 연출</h2>
                        <div className="settings_row">
                            <div><strong>전체화면</strong><small>지원되는 브라우저에서 화면을 확장합니다.</small></div>
                            <UiButton ui_kind="action" type="button" className="settings_action" onClick={async () => {
                                try {
                                    const target = window.top.document;
                                    if (target.fullscreenElement) {
                                        await target.exitFullscreen();
                                    } else {
                                        await target.documentElement.requestFullscreen();
                                    }
                                } catch {
                                    show_toast("이 브라우저에서는 전체화면을 사용할 수 없습니다.", "error");
                                }
                            }}>전환</UiButton>
                        </div>
                        {render_switch("dark_mode", "다크 모드", "어두운 테마로 변경")}
                        {render_switch("motion", "화면 전환 효과", "로비 및 설정 화면 애니메이션")}
                        {render_switch("character_auto", "캐릭터 자동 전환", "15초마다 로비 캐릭터 변경")}
                    </>}
                    {tab === "sound" && <>
                        <h2>사운드</h2>
                        {render_switch("bgm_enabled", "배경 음악", "로비 BGM 재생")}
                        {render_switch("game_bgm_enabled", "대국 음악", "대국 BGM 재생")}
                        {render_switch("sfx_enabled", "효과음 및 환경음", "대국 선언 및 환경 효과음 재생")}
                        <div className="settings_bgm_volume">
                            <label htmlFor="sfx_volume">효과음 음량 <span>{settings.sfx_volume}%</span></label>
                            <input id="sfx_volume" className="settings_volume_slider" style={{ "--volume_fill": `${settings.sfx_volume}%` }} type="range" min="0" max="100" step="1" value={settings.sfx_volume} onChange={(event) => update_settings({ ...settings, sfx_volume: Number(event.target.value) })} />
                        </div>
                        <div className="settings_bgm_volume">
                            <label htmlFor="bgm_volume">배경 음악 음량 <span>{settings.bgm_volume}%</span></label>
                            <input id="bgm_volume" className="settings_volume_slider" style={{ "--volume_fill": `${settings.bgm_volume}%` }} type="range" min="0" max="100" step="1" value={settings.bgm_volume} onChange={(event) => update_settings({ ...settings, bgm_volume: Number(event.target.value) })} />
                        </div>
                    </>}
                    {tab === "game" && <>
                        <h2>게임</h2>
                        {render_switch("tile_labels", "마작패 문자 표시", "패 숫자 및 문자 표시")}
                        {render_switch("danger_hint", "위험패 안내", "모든 대국에서 위험도가 높은 패 표시")}
                    </>}
                    {tab === "account" && <>
                        <h2>계정 관리</h2>
                        <div className="settings_row">
                            <strong>설정 초기화</strong>
                            <UiButton ui_kind="action" type="button" className="settings_action" onClick={() => reset_dialog_ref.current.showModal()}>기본 설정 복원</UiButton>
                        </div>
                        <div className="settings_row">
                            <strong>로그아웃</strong>
                            <UiButton ui_kind="action" type="button" className="settings_action danger_action" onClick={() => logout_dialog_ref.current.showModal()}>로그아웃</UiButton>
                        </div>
                    </>}
                </div>
            </div>
            <dialog className="settings_logout_dialog" ref={logout_dialog_ref} onClick={dialog_backdrop(() => { if (!logout_busy) logout_dialog_ref.current?.close(); })} aria-labelledby="settings_logout_title" onCancel={(event) => {
                if (logout_busy) {
                    event.preventDefault();
                }
            }}>
                <h2 id="settings_logout_title">로그아웃 하시겠습니까?</h2>
                <p>계정 정보와 게임 기록은 유지됩니다.</p>
                {logout_notice && <p role="alert">{logout_notice}</p>}
                <div className="settings_logout_actions">
                    <UiButton ui_kind="action" type="button" autoFocus disabled={logout_busy} onClick={() => logout_dialog_ref.current.close()}>취소</UiButton>
                    <UiButton ui_kind="action" type="button" className="mypage_primary danger_action" disabled={logout_busy} onClick={submit_logout}>{logout_busy ? "처리 중" : "로그아웃"}</UiButton>
                </div>
            </dialog>
            <dialog className="settings_reset_dialog" ref={reset_dialog_ref} onClick={dialog_backdrop()} aria-labelledby="settings_reset_title">
                <h2 id="settings_reset_title">설정 초기화</h2>
                <p>설정을 초기화하시겠습니까?</p>
                <div className="settings_reset_actions">
                    <UiButton ui_kind="action" type="button" autoFocus onClick={() => reset_dialog_ref.current.close()}>취소</UiButton>
                    <UiButton ui_kind="action" type="button" className="mypage_primary" onClick={() => {
                        update_settings({ ...default_settings });
                        reset_dialog_ref.current.close();
                    }}>초기화</UiButton>
                </div>
            </dialog>
        </section>
    );
}
