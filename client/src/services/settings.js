const settings_key = "mahjong_settings";

export const default_settings = {
    motion: true,
    dark_mode: false,
    character_auto: true,
    bgm_enabled: true,
    bgm_volume: 40
};

export function get_settings() {
    try {
        const saved = JSON.parse(localStorage.getItem(settings_key));
        return {
            dark_mode: typeof saved?.dark_mode === "boolean" ? saved.dark_mode : default_settings.dark_mode,
            motion: typeof saved?.motion === "boolean" ? saved.motion : default_settings.motion,
            character_auto: typeof saved?.character_auto === "boolean" ? saved.character_auto : default_settings.character_auto,
            bgm_enabled: typeof saved?.bgm_enabled === "boolean" ? saved.bgm_enabled : default_settings.bgm_enabled,
            bgm_volume: typeof saved?.bgm_volume === "number" && Number.isFinite(saved.bgm_volume) ? Math.max(0, Math.min(100, saved.bgm_volume)) : default_settings.bgm_volume
        };
    } catch {
        return { ...default_settings };
    }
}

export function save_settings(settings) {
    localStorage.setItem(settings_key, JSON.stringify(settings));
    apply_theme(settings, true);
    window.dispatchEvent(new Event("mahjong_settings_changed"));
}

export function apply_theme(settings = get_settings(), animate = false) {
    const root = document.documentElement;
    root.dataset.motion = settings.motion ? "on" : "off";
    const next_theme = settings.dark_mode ? "dark" : "light";

    if (root.dataset.theme === next_theme) {
        return;
    }

    root.dataset.theme = next_theme;
}
