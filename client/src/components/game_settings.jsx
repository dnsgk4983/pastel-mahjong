import { UiButton } from "./ui_controls";
import { SettingsCard, SettingsSwitch, SettingsVolume } from "./settings_controls";
import "../styles/pages/stellar_settings.css";
import { dialog_backdrop } from "../services/dialog_backdrop";
import { useEffect, useId, useRef, useState } from "react";
import { get_settings, save_settings } from "../services/settings";

const quick_settings = [
    ["dark_mode", "다크 모드"],
    ["tile_labels", "패 숫자·문자 표시"],
    ["danger_hint", "위험패 안내"],
    ["motion", "장식 연출"]
];

export default function GameSettings() {
    const dialog_ref = useRef(null);
    const quick_ref = useRef(null);
    const quick_trigger_ref = useRef(null);
    const panel_id = useId();
    const [quick_open, set_quick_open] = useState(false);
    const [settings, set_settings] = useState(get_settings);
    const [notice, set_notice] = useState("");
    const [fullscreen, set_fullscreen] = useState(() => Boolean(document.fullscreenElement));
    const [fullscreen_notice, set_fullscreen_notice] = useState("");
    const fullscreen_supported = document.fullscreenEnabled && typeof document.documentElement.requestFullscreen === "function";

    async function toggle_fullscreen() {
        try {
            if (document.fullscreenElement) {
                await document.exitFullscreen();
            } else {
                await document.documentElement.requestFullscreen();
            }
            set_fullscreen_notice("");
        } catch {
            set_fullscreen_notice("이 화면에서는 전체화면을 열거나 종료할 수 없어요.");
        }
    }

    function update_audio_music() {
        const current = get_settings();
        const enabled = current.bgm_enabled && current.game_bgm_enabled;
        update("game_bgm_enabled", !enabled, !enabled ? { bgm_enabled: true } : {});
    }

    function update(key, value, options = {}) {
        const next = { ...get_settings(), ...options, [key]: value };
        try {
            save_settings(next, false);
            set_settings(next);
            set_notice("");
        } catch {
            set_notice("설정을 저장하지 못했습니다.");
        }
    }

    useEffect(() => {
        const sync = () => set_settings(get_settings());
        const close_outside = (event) => {
            if (quick_ref.current && !quick_ref.current.contains(event.target)) set_quick_open(false);
        };
        const close_escape = (event) => {
            if (event.key === "Escape" && quick_trigger_ref.current?.getAttribute("aria-expanded") === "true") {
                set_quick_open(false);
                quick_trigger_ref.current.focus({ preventScroll: true });
            }
        };
        const sync_fullscreen = () => set_fullscreen(Boolean(document.fullscreenElement));
        document.addEventListener("fullscreenchange", sync_fullscreen);
        window.addEventListener("mahjong_settings_changed", sync);
        document.addEventListener("pointerdown", close_outside);
        document.addEventListener("keydown", close_escape);
        return () => {
            document.removeEventListener("fullscreenchange", sync_fullscreen);
            window.removeEventListener("mahjong_settings_changed", sync);
            document.removeEventListener("pointerdown", close_outside);
            document.removeEventListener("keydown", close_escape);
        };
    }, []);

    return (
        <>
            <div className="battle_quick_settings" data-expanded={quick_open} ref={quick_ref}>
                <UiButton ui_kind="compact" className="battle_quick_trigger" type="button" ref={quick_trigger_ref} aria-expanded={quick_open} aria-controls={panel_id} onClick={() => set_quick_open((value) => !value)}>
                    빠른 설정
                    <svg viewBox="0 0 12 12" width="12" height="12" fill="none" aria-hidden="true"><path d="m3 4.5 3 3 3-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </UiButton>
                <div className="battle_quick_settings_panel" id={panel_id} role="region" aria-label="빠른 설정" inert={!quick_open} aria-hidden={!quick_open}>
                    {fullscreen_supported && (
                        <UiButton ui_kind="compact" type="button" onClick={toggle_fullscreen}>
                            {fullscreen ? "전체화면 종료" : "전체화면"}
                        </UiButton>
                    )}
                    {fullscreen_notice && <p role="status">{fullscreen_notice}</p>}
                    <section className="battle_quick_group" aria-label="화면 및 플레이">
                        <p className="battle_quick_group_title" aria-hidden="true">화면 및 플레이</p>
                        {quick_settings.map(([key, label]) => (
                        <SettingsCard key={key} title={label}>
                            <SettingsSwitch label={label} checked={settings[key]} on_change={() => update(key, !settings[key])} />
                        </SettingsCard>
                    ))}
                    </section>
                    <details className="battle_quick_audio">
                        <summary>사운드 설정</summary>
                        <div className="battle_audio_channels">
                            <SettingsVolume id={panel_id + "_bgm"} title="배경 음악" value={settings.bgm_volume} enabled={settings.game_bgm_enabled && settings.bgm_enabled} on_toggle={update_audio_music} on_change={(value) => update("bgm_volume", value)} />
                            <SettingsVolume id={panel_id + "_sfx"} title="효과음" value={settings.sfx_volume} enabled={settings.sfx_enabled} on_toggle={() => update("sfx_enabled", !settings.sfx_enabled)} on_change={(value) => update("sfx_volume", value)} />
                        </div>
                    </details>
                    {notice && <p role="alert">{notice}</p>}
                    <UiButton ui_kind="compact" type="button" onClick={() => {
                        set_quick_open(false);
                        set_settings(get_settings());
                        dialog_ref.current.showModal();
                    }}>전체 설정</UiButton>
                </div>
            </div>
            <dialog className="game_dialog battle_popup battle_settings_dialog" ref={dialog_ref} onClose={() => quick_trigger_ref.current?.focus()} onClick={dialog_backdrop()} aria-label="대국 환경설정">
                <h2 tabIndex={-1} autoFocus>대국 환경설정</h2>
                <div className="battle_settings_body">
                    <section>
                        <h3>플레이</h3>
                        {[
                            ["tile_labels", "패 숫자 및 문자 표시"],
                            ["danger_hint", "위험패 안내"],
                            ["dark_mode", "다크 모드"],
                            ["motion", "장식 연출"]
                        ].map(([key, label]) => (
                            <SettingsCard key={key} title={label}>
                                <SettingsSwitch label={label} checked={settings[key]} on_change={() => update(key, !settings[key])} />
                            </SettingsCard>
                        ))}
                    </section>
                    <section>
                        <h3>사운드</h3>
                        <SettingsCard title="전체 배경 음악">
                            <SettingsSwitch label="전체 배경 음악" checked={settings.bgm_enabled} on_change={() => update("bgm_enabled", !settings.bgm_enabled)} />
                        </SettingsCard>
                        <div className="battle_audio_channels">
                            <SettingsVolume id="game_bgm_volume" title="대국 배경 음악" value={settings.bgm_volume} enabled={settings.game_bgm_enabled} on_toggle={() => update("game_bgm_enabled", !settings.game_bgm_enabled)} on_change={(value) => update("bgm_volume", value)} />
                            <SettingsVolume id="game_sfx_volume" title="효과음" value={settings.sfx_volume} enabled={settings.sfx_enabled} on_toggle={() => update("sfx_enabled", !settings.sfx_enabled)} on_change={(value) => update("sfx_volume", value)} />
                        </div>
                    </section>
                {notice && <p role="alert">{notice}</p>}
                </div>
                <div className="game_dialog_actions">
                    <UiButton ui_kind="action" type="button" className="danger_action" onClick={() => dialog_ref.current.close()}>닫기</UiButton>
                </div>
            </dialog>
        </>
    );
}
