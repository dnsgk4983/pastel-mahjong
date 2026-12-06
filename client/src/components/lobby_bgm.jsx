import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { get_settings } from "../services/settings";
import lobby_music from "../assets/sounds/pastel_lounge.mp3";
import winter_music from "../assets/sounds/star_trail_winter_room.mp3";

const sound_assets = import.meta.glob("../assets/sounds/*.mp3", { eager: true, query: "?url", import: "default" });
const riichi_music = sound_assets["../assets/sounds/riichi_heartbeat.mp3"];

const lobby_paths = new Set(["/lobby", "/mypage", "/gacha", "/collection", "/settings"]);

export default function LobbyBgm({ enabled }) {
    const { pathname } = useLocation();
    const audio_ref = useRef(null);
    const [riichi_active, set_riichi_active] = useState(false);
    const [settings, set_settings] = useState(get_settings);
    const riichi_ref = useRef(null);
    const in_game = pathname.startsWith("/game/");
    const music = in_game
        ? lobby_music
        : (settings.lobby_bgm_track === "winter" ? winter_music : lobby_music);

    useEffect(() => {
        function sync_riichi(event) {
            set_riichi_active(Boolean(event.detail));
        }

        window.addEventListener("mahjong_riichi_bgm", sync_riichi);
        return () => window.removeEventListener("mahjong_riichi_bgm", sync_riichi);
    }, []);
    const [visible, set_visible] = useState(() => !document.hidden && document.hasFocus());
    const active = visible && enabled && (in_game ? settings.game_bgm_enabled : lobby_paths.has(pathname) || pathname.startsWith("/room/")) && settings.bgm_enabled && settings.bgm_volume > 0;

    useEffect(() => {
        function sync_visibility() {
            const next = !document.hidden && document.hasFocus();
            if (!next) {
                audio_ref.current?.pause();
            riichi_ref.current?.pause();
            }
            set_visible(next);
        }

        function hide_audio() {
            audio_ref.current?.pause();
            riichi_ref.current?.pause();
            set_visible(false);
        }

        document.addEventListener("visibilitychange", sync_visibility);
        window.addEventListener("blur", hide_audio);
        window.addEventListener("focus", sync_visibility);
        window.addEventListener("pagehide", hide_audio);
        window.addEventListener("pageshow", sync_visibility);

        return () => {
            document.removeEventListener("visibilitychange", sync_visibility);
            window.removeEventListener("blur", hide_audio);
            window.removeEventListener("focus", sync_visibility);
            window.removeEventListener("pagehide", hide_audio);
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
        const riichi = riichi_ref.current;
        audio.volume = 0;
        if (riichi) riichi.volume = 0;

        return () => {
            audio.pause();
            riichi?.pause();
        };
    }, []);

    useEffect(() => {
        const base = audio_ref.current;
        const riichi = riichi_ref.current;
        const tracks = [base, riichi].filter(Boolean);
        const desired = in_game && riichi_active && riichi ? riichi : base;
        let frame = 0;
        let disposed = false;
        let pending = false;
        const volume = active ? settings.bgm_volume / 100 : 0;

        function mix(target) {
            cancelAnimationFrame(frame);
            const start = performance.now();
            const initial = tracks.map((audio) => audio.volume);
            function tick(now) {
                if (disposed) return;
                const fraction = Math.min(1, (now - start) / 420);
                const progress = fraction * fraction * (3 - 2 * fraction);
                tracks.forEach((audio, index) => {
                    const value = audio === target ? volume : 0;
                    audio.volume = initial[index] + (value - initial[index]) * progress;
                    if (fraction === 1 && audio !== target) audio.pause();
                });
                if (fraction < 1) frame = requestAnimationFrame(tick);
            }
            frame = requestAnimationFrame(tick);
        }

        async function attempt_play() {
            if (!active || disposed || pending || document.hidden || !document.hasFocus()) return;
            pending = true;
            try {
                if (desired.paused) {
                    desired.volume = 0;
                    await desired.play();
                }
                if (!disposed && !document.hidden && document.hasFocus()) mix(desired);
            } catch {
                if (!disposed && desired !== base && !base.paused) mix(base);
            } finally {
                pending = false;
                if (document.hidden || !document.hasFocus()) tracks.forEach((audio) => audio.pause());
            }
        }

        if (!visible) {
            tracks.forEach((audio) => {
                audio.pause();
                audio.volume = 0;
            });
        } else if (active) {
            attempt_play();
            window.addEventListener("pointerdown", attempt_play);
            window.addEventListener("keydown", attempt_play);
            window.addEventListener("click", attempt_play);
        } else {
            mix(null);
        }

        return () => {
            disposed = true;
            cancelAnimationFrame(frame);
            window.removeEventListener("pointerdown", attempt_play);
            window.removeEventListener("keydown", attempt_play);
            window.removeEventListener("click", attempt_play);
        };
    }, [active, visible, settings.bgm_volume, music, in_game, riichi_active]);

    return (
        <>
            <audio ref={audio_ref} src={music} loop preload="none" />
            {riichi_music && <audio ref={riichi_ref} src={riichi_music} loop preload={in_game && active ? "auto" : "none"} />}
        </>
    );
}
