import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { get_settings } from "../services/settings";
import lobby_music from "../assets/sounds/pastel_lounge.mp3";

const sound_assets = import.meta.glob("../assets/sounds/*.mp3", { eager: true, query: "?url", import: "default" });
const riichi_music = sound_assets["../assets/sounds/riichi_heartbeat.mp3"];

const lobby_paths = new Set(["/lobby", "/mypage", "/gacha", "/collection", "/settings"]);

export default function LobbyBgm({ enabled }) {
    const { pathname } = useLocation();
    const audio_ref = useRef(null);
    const [riichi_active, set_riichi_active] = useState(false);
    const music = riichi_active && pathname.startsWith("/game/") ? riichi_music || lobby_music : lobby_music;

    useEffect(() => {
        function sync_riichi(event) {
            set_riichi_active(Boolean(event.detail));
        }

        window.addEventListener("mahjong_riichi_bgm", sync_riichi);
        return () => window.removeEventListener("mahjong_riichi_bgm", sync_riichi);
    }, []);
    const [settings, set_settings] = useState(get_settings);
    const [visible, set_visible] = useState(() => !document.hidden && document.hasFocus());
    const active = visible && enabled && (pathname.startsWith("/game/") ? settings.game_bgm_enabled : lobby_paths.has(pathname) || pathname.startsWith("/room/")) && settings.bgm_enabled && settings.bgm_volume > 0;

    useEffect(() => {
        function sync_visibility() {
            const next = !document.hidden && document.hasFocus();
            if (!next) {
                audio_ref.current?.pause();
            }
            set_visible(next);
        }

        document.addEventListener("visibilitychange", sync_visibility);
        window.addEventListener("blur", sync_visibility);
        window.addEventListener("focus", sync_visibility);
        window.addEventListener("pagehide", sync_visibility);
        window.addEventListener("pageshow", sync_visibility);

        return () => {
            document.removeEventListener("visibilitychange", sync_visibility);
            window.removeEventListener("blur", sync_visibility);
            window.removeEventListener("focus", sync_visibility);
            window.removeEventListener("pagehide", sync_visibility);
            window.removeEventListener("pageshow", sync_visibility);
        };
    }, []);

    useEffect(() => {
        function sync_settings() {
            set_settings(get_settings());
        }

        window.addEventListener("mahjong_settings_changed", sync_settings);
        window.addEventListener("storage", sync_settings);

        return () => {
            window.removeEventListener("mahjong_settings_changed", sync_settings);
            window.removeEventListener("storage", sync_settings);
        };
    }, []);

    useEffect(() => {
        const audio = audio_ref.current;
        audio.volume = 0;

        return () => {
            audio.pause();
        };
    }, []);

    useEffect(() => {
        const audio = audio_ref.current;
        let frame = 0;
        let disposed = false;
        const target = active ? settings.bgm_volume / 100 : 0;

        function fade() {
            cancelAnimationFrame(frame);
            const start = audio.volume;
            const started = performance.now();

            function tick(now) {
                if (disposed) {
                    return;
                }

                const progress = Math.min(1, (now - started) / 450);
                audio.volume = Math.max(0, Math.min(1, start + (target - start) * progress));

                if (progress < 1) {
                    frame = requestAnimationFrame(tick);
                } else if (!active) {
                    audio.pause();
                }
            }

            frame = requestAnimationFrame(tick);
        }

        function attempt_play() {
            if (!active || disposed || document.hidden || !document.hasFocus() || !audio.paused) {
                return;
            }

            audio.play().then(() => {
                if (document.hidden || !document.hasFocus()) {
                    audio.pause();
                } else if (!disposed) {
                    fade();
                }
            }).catch(() => {});
        }

        if (!visible) {
            audio.pause();
            audio.volume = 0;
        } else if (active) {
            if (audio.paused) {
                attempt_play();
            } else {
                fade();
            }
            window.addEventListener("pointerdown", attempt_play);
            window.addEventListener("keydown", attempt_play);
        } else {
            fade();
        }

        return () => {
            disposed = true;
            cancelAnimationFrame(frame);
            window.removeEventListener("pointerdown", attempt_play);
            window.removeEventListener("keydown", attempt_play);
        };
    }, [active, visible, settings.bgm_volume, music]);

    return <audio ref={audio_ref} src={music} loop preload="none" />;
}
