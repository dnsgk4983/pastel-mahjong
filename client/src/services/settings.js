const settings_key = "mahjong_settings";

export const default_settings = {
    motion: true,
    dark_mode: false,
    christmas_lobby: false,
    character_auto: true,
    tile_labels: false,
    danger_hint: true,
    game_bgm_enabled: true,
    bgm_enabled: true,
    lobby_bgm_track: "winter",
    sfx_enabled: true,
    sfx_volume: 70,
    bgm_volume: 40
};

export function get_settings() {
    try {
        const saved = JSON.parse(localStorage.getItem(settings_key));
        return {
            dark_mode: typeof saved?.dark_mode === "boolean" ? saved.dark_mode : default_settings.dark_mode,
            christmas_lobby: saved?.christmas_lobby === true,
            motion: typeof saved?.motion === "boolean" ? saved.motion : default_settings.motion,
            character_auto: typeof saved?.character_auto === "boolean" ? saved.character_auto : default_settings.character_auto,
            tile_labels: saved?.tile_labels === true,
            danger_hint: saved?.danger_hint !== false,
            game_bgm_enabled: saved?.game_bgm_enabled !== false,
            bgm_enabled: typeof saved?.bgm_enabled === "boolean" ? saved.bgm_enabled : default_settings.bgm_enabled,
            lobby_bgm_track: saved?.lobby_bgm_track === "classic" ? "classic" : default_settings.lobby_bgm_track,
            sfx_enabled: saved?.sfx_enabled !== false,
            sfx_volume: typeof saved?.sfx_volume === "number" && Number.isFinite(saved.sfx_volume) ? Math.max(0, Math.min(100, saved.sfx_volume)) : default_settings.sfx_volume,
            bgm_volume: typeof saved?.bgm_volume === "number" && Number.isFinite(saved.bgm_volume) ? Math.max(0, Math.min(100, saved.bgm_volume)) : default_settings.bgm_volume
        };
    } catch {
        return { ...default_settings };
    }
}

export function save_settings(settings, animate_theme = true) {
    localStorage.setItem(settings_key, JSON.stringify(settings));
    apply_theme(settings, animate_theme);
    window.dispatchEvent(new Event("mahjong_settings_changed"));
}

export function apply_theme(settings = get_settings(), animate = false) {
    const root = document.documentElement;
    root.dataset.tileLabels = settings.tile_labels ? "on" : "off";
    root.dataset.motion = settings.motion !== false ? "on" : "off";
    const next_theme = settings.dark_mode ? "dark" : "light";

    if (root.dataset.theme === next_theme) {
        return;
    }

    const previous_theme = root.dataset.theme;
    const can_animate = animate && previous_theme && settings.motion && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (can_animate && typeof document.startViewTransition === "function") {
        document.startViewTransition(() => {
            root.dataset.theme = next_theme;
        });
    } else {
        root.dataset.theme = next_theme;
    }
}
