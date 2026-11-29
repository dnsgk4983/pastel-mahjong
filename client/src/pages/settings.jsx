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
    const [notice, set_notice] = useState("");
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
            set_notice("설정이 저장되었습니다.");
        } catch {
            set_notice("설정을 저장하지 못했습니다.");
        }
    }

    return (
        <section className="mypage settings" ref={page_ref}>
            <PageHeader title="환경설정" subtitle="SETTINGS" on_back={() => navigate("/lobby")} />
            <div className="mypage_content settings_content">
                <div className="mypage_card">
                    <h2>화면 및 연출</h2>
                    <div className="settings_row">
                        <div>
                            <strong>다크 모드</strong>
                            <p>게임 인터페이스를 어두운 테마로 변경</p>
                        </div>
                        <button type="button" className="settings_switch" role="switch" aria-label="다크 모드" aria-checked={settings.dark_mode} onClick={() => update_settings({ ...settings, dark_mode: !settings.dark_mode })}>
                            <span />
                        </button>
                    </div>
                    <div className="settings_row">
                        <div><strong>화면 전환 효과</strong><p>로비 및 설정 화면의 애니메이션</p></div>
                        <button type="button" className="settings_switch" role="switch" aria-label="화면 전환 효과" aria-checked={settings.motion} onClick={() => update_settings({ ...settings, motion: !settings.motion })}><span /></button>
                    </div>
                    <div className="settings_row">
                        <div><strong>캐릭터 자동 전환</strong><p>로비 캐릭터를 15초마다 변경</p></div>
                        <button type="button" className="settings_switch" role="switch" aria-label="캐릭터 자동 전환" aria-checked={settings.character_auto} onClick={() => update_settings({ ...settings, character_auto: !settings.character_auto })}><span /></button>
                    </div>
                </div>
                <div className="mypage_card">
                    <section className="settings_section">
                        <h2>사운드</h2>
                        <div className="settings_row">
                            <div>
                                <strong>배경 음악</strong>
                                <p>로비 BGM 재생</p>
                            </div>
                            <button type="button" className="settings_switch" role="switch" aria-label="배경 음악" aria-checked={settings.bgm_enabled} onClick={() => update_settings({ ...settings, bgm_enabled: !settings.bgm_enabled })}>
                                <span />
                            </button>
                        </div>
                        <div className="settings_bgm_volume">
                            <label htmlFor="bgm_volume">배경 음악 음량 <span>{settings.bgm_volume}%</span></label>
                            <input id="bgm_volume" className="settings_volume_slider" style={{ "--volume_fill": `${settings.bgm_volume}%` }} type="range" min="0" max="100" step="1" value={settings.bgm_volume} onChange={(event) => update_settings({ ...settings, bgm_volume: Number(event.target.value) })} />
                        </div>
                    </section>
                    <section className="settings_section">
                        <h2>설정 초기화</h2>
                        <button type="button" onClick={() => reset_dialog_ref.current.showModal()}>기본 설정 복원</button>
                        {notice && <p role="status">{notice}</p>}
                    </section>
                    <section className="settings_section">
                        <h2>계정 관리</h2>
                        <button type="button" className="mypage_primary" onClick={() => logout_dialog_ref.current.showModal()}>로그아웃</button>
                    </section>
                </div>
            </div>
            <dialog className="settings_logout_dialog" ref={logout_dialog_ref} aria-labelledby="settings_logout_title" onCancel={(event) => {
                if (logout_busy) {
                    event.preventDefault();
                }
            }}>
                <h2 id="settings_logout_title">로그아웃 하시겠습니까?</h2>
                <p>계정 정보와 게임 기록은 유지됩니다.</p>
                {logout_notice && <p role="alert">{logout_notice}</p>}
                <div className="settings_logout_actions">
                    <button type="button" autoFocus disabled={logout_busy} onClick={() => logout_dialog_ref.current.close()}>취소</button>
                    <button type="button" className="mypage_primary" disabled={logout_busy} onClick={submit_logout}>{logout_busy ? "처리 중" : "로그아웃"}</button>
                </div>
            </dialog>
            <dialog className="settings_reset_dialog" ref={reset_dialog_ref} aria-labelledby="settings_reset_title">
                <h2 id="settings_reset_title">설정 초기화</h2>
                <p>설정을 초기화하시겠습니까?</p>
                <div className="settings_reset_actions">
                    <button type="button" autoFocus onClick={() => reset_dialog_ref.current.close()}>취소</button>
                    <button type="button" className="mypage_primary" onClick={() => {
                        update_settings({ ...default_settings });
                        reset_dialog_ref.current.close();
                    }}>초기화</button>
                </div>
            </dialog>
        </section>
    );
}
