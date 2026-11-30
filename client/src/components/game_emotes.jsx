import { useEffect, useRef, useState } from "react";
import socket from "../services/socket";
import { get_settings } from "../services/settings";
import hurry_image from "../assets/images/skin/shibuki/chat_shibuki1.png";
import sad_image from "../assets/images/skin/shibuki/chat_shibuki2.png";
import laugh_image from "../assets/images/skin/shibuki/chat_shibuki3.png";
import "./game_emotes.scss";

const emotes = {
    hurry: { image: hurry_image, label: "빨리해!" },
    sad: { image: sad_image, label: "슬픔" },
    laugh: { image: laugh_image, label: "웃음" }
};

export function use_game_emotes(room_id, local_id, server_mode) {
    const [enabled, set_enabled] = useState(() => get_settings().emotes_enabled !== false);
    const [messages, set_messages] = useState({});
    const [cooldown, set_cooldown] = useState(0);
    const [error, set_error] = useState("");
    const timers = useRef(new Map());
    const deadline = useRef(0);
    const pending = useRef(false);
    const scope = useRef(null);

    useEffect(() => {
        function refresh() {
            set_enabled(get_settings().emotes_enabled !== false);
        }
        window.addEventListener("mahjong_settings_changed", refresh);
        return () => window.removeEventListener("mahjong_settings_changed", refresh);
    }, []);

    useEffect(() => {
        const session = {};
        scope.current = session;
        deadline.current = 0;
        pending.current = false;
        set_messages({});
        set_cooldown(0);
        set_error("");
        function receive(payload) {
            if (server_mode && payload.room_id !== room_id) return;
            if (!Object.hasOwn(emotes, payload.emote_id)) return;
            if (get_settings().emotes_enabled === false) return;
            const id = payload.player_id;
            clearTimeout(timers.current.get(id));
            set_messages((previous) => ({ ...previous, [id]: payload.emote_id }));
            timers.current.set(id, setTimeout(() => {
                timers.current.delete(id);
                set_messages((previous) => {
                    const next = { ...previous };
                    delete next[id];
                    return next;
                });
            }, 3000));
        }
        session.receive = receive;
        if (server_mode) socket.on("game_emote", receive);
        const timer = setInterval(() => {
            set_cooldown(Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000)));
        }, 100);
        return () => {
            scope.current = null;
            socket.off("game_emote", receive);
            clearInterval(timer);
            timers.current.forEach((value) => clearTimeout(value));
            timers.current.clear();
        };
    }, [room_id, local_id, server_mode]);

    useEffect(() => {
        if (!enabled) {
            timers.current.forEach((value) => clearTimeout(value));
            timers.current.clear();
            set_messages({});
        }
    }, [enabled]);

    function send(emote_id) {
        if (!enabled || pending.current || Date.now() < deadline.current || !local_id || !scope.current) return;
        if (!Object.hasOwn(emotes, emote_id)) return;
        set_error("");
        if (server_mode && (!room_id || !socket.connected)) {
            set_error("연결을 확인해주세요.");
            return;
        }
        deadline.current = Date.now() + 5000;
        set_cooldown(5);
        if (!server_mode) {
            scope.current.receive({ player_id: local_id, emote_id });
            return;
        }
        pending.current = true;
        const session = scope.current;
        socket.timeout(5000).emit("game_emote", { room_id, emote_id }, (failure, result) => {
            if (scope.current !== session) return;
            pending.current = false;
            if (failure || !result?.success) {
                set_error(result?.code === "EMOTE_COOLDOWN" ? "잠시 후 다시 보내주세요." : "전송하지 못했습니다.");
                return;
            }
            if (result.message) {
                session.receive(result.message);
            }
        });
    }

    return { enabled, messages, cooldown, error, send };
}

export function GameEmoteBubble({ emote_id }) {
    const emote = emotes[emote_id];
    if (!emote) return null;
    return (
        <div className="game_emote_bubble" role="status">
            <img src={emote.image} alt={emote.label} />
        </div>
    );
}

export function GameEmoteMenu({ state }) {
    const [open, set_open] = useState(false);
    const menu_ref = useRef(null);
    useEffect(() => {
        if (!open) return;
        function close_outside(event) {
            if (!menu_ref.current?.contains(event.target)) set_open(false);
        }
        function close_escape(event) {
            if (event.key === "Escape") set_open(false);
        }
        document.addEventListener("pointerdown", close_outside, true);
        document.addEventListener("keydown", close_escape, true);
        return () => {
            document.removeEventListener("pointerdown", close_outside, true);
            document.removeEventListener("keydown", close_escape, true);
        };
    }, [open]);
    useEffect(() => {
        if (!state.enabled) set_open(false);
    }, [state.enabled]);
    if (!state.enabled) return null;
    return (
        <div ref={menu_ref} className="game_emote_menu" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
            {open && (
                <div className="game_emote_choices">
                    {Object.entries(emotes).map(([id, emote]) => (
                        <button key={id} type="button" disabled={state.cooldown > 0} onClick={() => {
                            state.send(id);
                            set_open(false);
                        }} aria-label={emote.label}>
                            <img src={emote.image} alt="" />
                            <span>{emote.label}</span>
                        </button>
                    ))}
                </div>
            )}
            {state.error && <span className="game_emote_error" role="status">{state.error}</span>}
            <button type="button" className="game_emote_toggle" aria-expanded={open} aria-label="채팅 이모티콘" title="채팅 이모티콘" onClick={() => set_open((previous) => !previous)}>
                
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                        <circle cx="12" cy="12" r="9" />
                        <path d="M8 14c2 3 6 3 8 0" />
                        <path d="M9 9h.01M15 9h.01" strokeWidth="2.8" />
                    </svg>
                {state.cooldown > 0 && (
                    <>
                        <svg className="game_emote_progress" viewBox="0 0 44 44" aria-hidden="true">
                            <circle cx="22" cy="22" r="19" pathLength="100" />
                        </svg>
                        <span className="game_emote_cooldown">{state.cooldown}</span>
                    </>
                )}
            </button>
        </div>
    );
}
