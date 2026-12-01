import { UiButton } from "./ui_controls";
import { UiSwitch } from "./ui_controls";
import { dialog_backdrop } from "../services/dialog_backdrop";
import { useRef, useState } from "react";
import { get_settings, save_settings } from "../services/settings";

export default function GameSettings() {
    const dialog_ref = useRef(null);
    const [settings, set_settings] = useState(get_settings);
    const [notice, set_notice] = useState("");

    function update(key, value) {
        const next = { ...get_settings(), [key]: value };
        try {
            save_settings(next);
            set_settings(next);
            set_notice("");
        } catch {
            set_notice("설정을 저장하지 못했습니다.");
        }
    }

    return (
        <>
            <UiButton ui_kind="compact" type="button" onClick={() => {
                set_settings(get_settings());
                dialog_ref.current.showModal();
            }}>설정</UiButton>
            <dialog className="game_dialog battle_popup battle_settings_dialog" ref={dialog_ref} onClick={dialog_backdrop()} aria-label="대국 환경설정">
                <h2>대국 환경설정</h2>
                {[
                    ["tile_labels", "패 숫자 및 문자 표시"],
                    ["danger_hint", "위험패 안내"],
                    ["game_bgm_enabled", "대국 배경 음악"],
                    ["bgm_enabled", "전체 배경 음악"],
                    ["sfx_enabled", "게임 효과음"],
                    ["dark_mode", "다크 모드"],
                    ["motion", "화면 전환 효과"]
                ].map(([key, label]) => (
                    <div className="game_dialog_row" key={key}>
                        <span>{label}</span>
                        <UiSwitch label={label} checked={settings[key]} on_change={() => update(key, !settings[key])} />
                    </div>
                ))}
                <div className="settings_bgm_volume">
                    <label htmlFor="game_bgm_volume">배경 음악 음량 {settings.bgm_volume}%</label>
                    <input id="game_bgm_volume" className="settings_volume_slider" style={{ "--volume_fill": `${settings.bgm_volume}%` }} type="range" min="0" max="100" value={settings.bgm_volume} onChange={(event) => update("bgm_volume", Number(event.target.value))} />
                </div>
                <div className="settings_bgm_volume">
                    <label htmlFor="game_sfx_volume">효과음 음량 {settings.sfx_volume}%</label>
                    <input id="game_sfx_volume" className="settings_volume_slider" style={{ "--volume_fill": `${settings.sfx_volume}%` }} type="range" min="0" max="100" value={settings.sfx_volume} onChange={(event) => update("sfx_volume", Number(event.target.value))} />
                </div>
                {notice && <p role="alert">{notice}</p>}
                <div className="game_dialog_actions">
                    <UiButton ui_kind="action" type="button" className="ui_primary_action" onClick={() => dialog_ref.current.close()}>닫기</UiButton>
                </div>
            </dialog>
        </>
    );
}
