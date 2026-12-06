import "../styles/pages/pastel_control_scenes.scss";
import { UiButton } from "../components/ui_controls";
import { SettingsCard, SettingsSwitch, SettingsVolume } from "../components/settings_controls";
import { dialog_backdrop } from "../services/dialog_backdrop";
import { show_toast } from "../components/toast_host";
import { logout } from "../services/auth";
import HallSelect from "../components/hall_select";
import PageHeader from "../components/page_header";
import SettingsSupport from "../components/settings_support";
import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { default_settings, get_settings, save_settings } from "../services/settings";

const channels = [
    { id: "display", label: "화면 및 연출", icon: "M2.5 4.5h15v10h-15zM6.5 17.5h7m-3.5-3v3" },
    { id: "sound", label: "사운드", icon: "M3 8v4h3l4 3.2V4.8L6 8H3zm10-1a4 4 0 0 1 0 6m2.5-8a7 7 0 0 1 0 10" },
    { id: "game", label: "게임", icon: "M4.8 6h10.4l2.2 6.5a1.8 1.8 0 0 1-2.8 2l-2.4-1.8H7.8l-2.4 1.8a1.8 1.8 0 0 1-2.8-2L4.8 6zM6.4 8v3.5M4.7 9.75H8m5.9-1.1v.1m1.3 1.3v.1" },
    { id: "account", label: "계정 관리", icon: "M3 4.5h14v11H3zM8 11.5H5.5m7 0H15m-7-3h4L10 12z" },
    { id: "support", label: "문의하기", icon: "M3.5 4.5h13v9h-6l-4 3v-3h-3zM7 8h6m-6 2.5h3.5" }
];

function ChannelIcon({ path }) {
    return (
        <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path d={path} stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );
}

const channel_notes = {
    display: "테마, 화면 전환, 로비 배경",
    sound: "로비 음악, 대국 음악, 효과음",
    game: "패 문자 및 위험패 안내",
    account: "설정 복원과 로그아웃",
    support: "버그 제보와 기능 문의"
};

function SettingsChoice({ title, description, options, value, on_change }) {
    return (
        <SettingsCard title={title} description={description}>
            <HallSelect label={title} options={options} value={value} on_change={on_change} />
        </SettingsCard>
    );
}

export default function Settings() {
    const navigate = useNavigate();
    const [settings, set_settings] = useState(get_settings);
    const [sheet, set_sheet] = useState("display");
    const [support_visited, set_support_visited] = useState(false);
    const channel = channels.find((item) => item.id === sheet);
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

    function update_settings(next_settings) {
        try {
            save_settings(next_settings);
            set_settings(next_settings);
        } catch {
            show_toast("설정을 저장하지 못했습니다.", "error");
        }
    }

    function render_switch(key, title, description) {
        return (
            <SettingsCard title={title} description={description}>
                <SettingsSwitch
                    label={title}
                    checked={settings[key]}
                    on_change={() => update_settings({ ...settings, [key]: !settings[key] })}
                   
                />
            </SettingsCard>
        );
    }

    return (
        <section className="client_screen settings pastel_scene pastel_settings hall_settings options_deck">
            <PageHeader centered title="환경설정" on_back={() => navigate("/lobby")} />
            <div className="options_deck_body">
                    <nav className="options_deck_channels" aria-label="설정 항목">
                        <ul>
                            {channels.map(({ id, label, icon }) => (
                                <li key={id}>
                                    <button type="button" data-sheet={id} aria-pressed={sheet === id} aria-controls="options_deck_panel" onClick={() => {
                                        if (id === "support") set_support_visited(true);
                                        set_sheet(id);
                                    }}>
                                        <span className="options_deck_icon"><ChannelIcon path={icon} /></span>
                                        <strong>{label}</strong>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </nav>
                    <section id="options_deck_panel" className="hall_settings_document options_deck_panel" data-sheet={sheet} aria-labelledby="hall_settings_document_title">
                        <header className="hall_settings_heading">
                            <span className="options_deck_icon"><ChannelIcon path={channel.icon} /></span>
                            <div>
                                <h2 id="hall_settings_document_title">{channel.label}</h2>
                                <p>{channel_notes[sheet]}</p>
                            </div>
                        </header>
                        {sheet !== "support" && <div key={sheet} className="hall_settings_controls">
                    {sheet === "display" && <>
                        <SettingsChoice
                            title="로비 배경"
                            description="크리스마스를 선택하면 로비 배경과 순환 캐릭터가 함께 바뀝니다."
                            options={[["classic", "기본"], ["winter", "크리스마스"]]}
                            value={settings.christmas_lobby ? "winter" : "classic"}
                            on_change={(value) => update_settings({ ...settings, christmas_lobby: value === "winter" })}
                        />
                        {render_switch("dark_mode", "다크 모드", "어두운 테마로 변경")}
                        {render_switch("motion", "장식 연출", "파티클과 반복 연출을 표시해요. 버튼과 화면 전환은 항상 부드럽게 이어져요.")}
                        {render_switch("character_auto", "캐릭터 자동 전환", "15초마다 로비 캐릭터 변경")}
                        <div className="hall_display_tools" aria-label="화면 도구" role="group">
                            <div className="settings_row">
                                <div><strong>전체화면</strong><small>지원되는 브라우저에서 화면을 확장합니다.</small></div>
                                <UiButton type="button" className="settings_action" onClick={async () => {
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
                            <div className="settings_row">
                                <div><strong>첫 대국 도움말</strong><small>대국 화면과 기본 조작을 다시 확인해요.</small></div>
                                <UiButton type="button" className="settings_action" onClick={() => navigate("/guide")}>다시 보기</UiButton>
                            </div>
                        </div>
                    </>}
                    {sheet === "sound" && <>
                        <SettingsChoice
                            title="로비 BGM"
                            description="대국 음악은 바뀌지 않습니다."
                            options={[["winter", "별빛의 겨울"], ["classic", "기본 BGM"]]}
                            value={settings.lobby_bgm_track}
                            on_change={(value) => update_settings({ ...settings, lobby_bgm_track: value })}
                        />
                        {render_switch("bgm_enabled", "전체 배경 음악", "로비 및 대국 배경 음악 켜기")}
                        {render_switch("game_bgm_enabled", "대국 음악", "대국 BGM 재생")}
                        {render_switch("sfx_enabled", "효과음 및 환경음", "대국 선언 및 환경 효과음 재생")}
                        <SettingsVolume id="sfx_volume" title="효과음 음량" value={settings.sfx_volume} on_change={(value) => update_settings({ ...settings, sfx_volume: value })} />
                        <SettingsVolume id="bgm_volume" title="배경 음악 음량" value={settings.bgm_volume} on_change={(value) => update_settings({ ...settings, bgm_volume: value })} />
                    </>}
                    {sheet === "game" && <>
                        {render_switch("tile_labels", "마작패 문자 표시", "패 숫자 및 문자 표시")}
                        {render_switch("danger_hint", "위험패 안내", "모든 대국에서 위험도가 높은 패 표시")}
                    </>}
                    {sheet === "account" && <>
                        <div className="settings_row">
                            <div><strong>기본 설정 복원</strong><small>이 기기의 화면과 사운드 설정만 초기화해요.</small></div>
                            <UiButton type="button" className="settings_action" onClick={() => { reset_dialog_ref.current.showModal(); reset_dialog_ref.current.querySelector("h2")?.focus({ preventScroll: true }); }}>복원</UiButton>
                        </div>
                        <div className="settings_row">
                            <div><strong>로그아웃</strong><small>대국 기록과 보유 스킨은 유지돼요.</small></div>
                            <UiButton type="button" className="settings_action danger_action" onClick={() => { logout_dialog_ref.current.showModal(); logout_dialog_ref.current.querySelector("h2")?.focus({ preventScroll: true }); }}>로그아웃</UiButton>
                        </div>
                    </>}
                        </div>}
                        {support_visited && (
                            <div key="support" className="hall_settings_controls" hidden={sheet !== "support"}>
                                <SettingsSupport />
                            </div>
                        )}
                    </section>
            </div>
            <dialog className="settings_logout_dialog" ref={logout_dialog_ref} onClick={dialog_backdrop(() => { if (!logout_busy) logout_dialog_ref.current?.close(); })} aria-labelledby="settings_logout_title" onCancel={(event) => {
                if (logout_busy) {
                    event.preventDefault();
                }
            }}>
                <h2 id="settings_logout_title" tabIndex={-1}>로그아웃 하시겠습니까?</h2>
                <p>계정 정보와 게임 기록은 유지됩니다.</p>
                {logout_notice && <p role="alert">{logout_notice}</p>}
                <div className="settings_logout_actions">
                    <UiButton type="button" disabled={logout_busy} onClick={() => logout_dialog_ref.current.close()}>취소</UiButton>
                    <UiButton type="button" className="mypage_primary danger_action" disabled={logout_busy} onClick={submit_logout}>{logout_busy ? "처리 중" : "로그아웃"}</UiButton>
                </div>
            </dialog>
            <dialog className="settings_reset_dialog" ref={reset_dialog_ref} onClick={dialog_backdrop()} aria-labelledby="settings_reset_title">
                <h2 id="settings_reset_title" tabIndex={-1}>설정 초기화</h2>
                <p>설정을 초기화하시겠습니까?</p>
                <div className="settings_reset_actions">
                    <UiButton type="button" onClick={() => reset_dialog_ref.current.close()}>취소</UiButton>
                    <UiButton type="button" className="mypage_primary" onClick={() => {
                        update_settings({ ...default_settings });
                        reset_dialog_ref.current.close();
                    }}>초기화</UiButton>
                </div>
            </dialog>
        </section>
    );
}
