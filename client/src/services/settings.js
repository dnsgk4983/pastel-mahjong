const settings_key = "mahjong_settings";

export const default_settings = {
    motion: true,
    dark_mode: false,
    character_auto: true
};

export function get_settings() {
    try {
        const saved = JSON.parse(localStorage.getItem(settings_key));
        return {
            dark_mode: typeof saved?.dark_mode === "boolean" ? saved.dark_mode : default_settings.dark_mode,
            motion: typeof saved?.motion === "boolean" ? saved.motion : default_settings.motion,
            character_auto: typeof saved?.character_auto === "boolean" ? saved.character_auto : default_settings.character_auto
        };
    } catch {
        return { ...default_settings };
    }
}

export function save_settings(settings) {
    localStorage.setItem(settings_key, JSON.stringify(settings));
    apply_theme(settings, true);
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
