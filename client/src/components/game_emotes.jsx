import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import socket from "../services/socket";
import { get_settings } from "../services/settings";
import hurry_image from "../assets/images/skin/default/shibuki/chat_shibuki1.png";
import sad_image from "../assets/images/skin/default/shibuki/chat_shibuki2.png";
import laugh_image from "../assets/images/skin/default/shibuki/chat_shibuki3.png";
import { rin_emotes } from "../config/rin_emotes";
import "./game_emotes.scss";

const emotes = {
    hurry: { image: hurry_image, label: "빨리해!" },
    sad: { image: sad_image, label: "슬픔" },
    laugh: { image: laugh_image, label: "웃음" }
};

const packs = { shibuki: emotes, rin: rin_emotes };
const wire_keys = new Set(["hurry", "sad", "laugh"]);

function get_pack(member) {
    return member === "rin" ? packs.rin : packs.shibuki;
}

let emote_art_warmed = false;

function warm_emote_art() {
    if (emote_art_warmed) return;
    emote_art_warmed = true;
    for (const { image } of Object.values(packs).flatMap(Object.values)) {
        const preload = new Image();
        preload.src = image;
        preload.decode?.().catch(() => {});
    }
}

export function use_game_emotes(room_id, local_id, server_mode, member) {
    const [enabled, set_enabled] = useState(() => get_settings().emotes_enabled !== false);
    const [messages, set_messages] = useState({});
    const [cooldown, set_cooldown] = useState(0);
    const [error, set_error] = useState("");
    const timers = useRef(new Map());
    const deadline = useRef(0);
    const pending = useRef(false);
    const scope = useRef(null);

    useEffect(() => {
        if (enabled) warm_emote_art();
    }, [enabled]);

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
            if (!wire_keys.has(payload.emote_id) && (server_mode || payload.emote_id !== "angry")) return;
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
            }, 3950));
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
        if (!Object.hasOwn(get_pack(member), emote_id) || (server_mode && !wire_keys.has(emote_id))) return;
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

    return { enabled, messages, cooldown, error, send, server_mode, member };
}

export function GameEmoteBubble({ emote_id, member }) {
    const pack = get_pack(member);
    const emote = Object.hasOwn(pack, emote_id) ? pack[emote_id] : null;
    return emote ? <DecodedEmote key={emote_id} emote={emote} /> : null;
}

function DecodedEmote({ emote }) {
    const image_ref = useRef(null);
    const [ready, set_ready] = useState(false);

    useEffect(() => {
        const image = image_ref.current;
        if (!image) return;
        let cancelled = false;

        function reveal() {
            if (!cancelled && image.naturalWidth) set_ready(true);
        }

        if (image.complete && image.naturalWidth) {
            if (typeof image.decode === "function") image.decode().then(reveal, reveal);
            else reveal();
        } else {
            image.addEventListener("load", reveal, { once: true });
        }

        return () => {
            cancelled = true;
            image.removeEventListener("load", reveal);
        };
    }, []);

    return (
        <div className="game_emote_bubble" role="status">
            <img className={ready ? "is_ready" : undefined} data-rin-motion={emote.motion} ref={image_ref} src={emote.image} alt={emote.label} />
        </div>
    );
}

export function GameEmoteMenu({ state }) {
    const [open, set_open] = useState(false);
    const menu_ref = useRef(null);
    const toggle_ref = useRef(null);
    const choices_ref = useRef(null);
    const choices_id = useId();

    useLayoutEffect(() => {
        if (!open || !state.enabled) return;
        const choices = choices_ref.current;
        const anchor = toggle_ref.current;
        if (!choices || !anchor) return;
        const viewport = window.visualViewport;

        function position_choices() {
            const trigger = anchor.getBoundingClientRect();
            const edge = 8;
            const gap = 8;
            const x = viewport?.offsetLeft ?? 0;
            const y = viewport?.offsetTop ?? 0;
            const right = x + (viewport?.width ?? window.innerWidth);
            const bottom = y + (viewport?.height ?? window.innerHeight);
            const width = choices.offsetWidth;
            const height = choices.offsetHeight;
            const above = trigger.top - gap - height;
            const below = trigger.bottom + gap;
            choices.style.left = `${Math.round(Math.max(x + edge, Math.min(trigger.right - width, right - width - edge)))}px`;
            choices.style.top = `${Math.round(Math.max(y + edge, Math.min(above >= y + edge ? above : below, bottom - height - edge)))}px`;
        }

        position_choices();
        if (anchor.matches(":focus-visible")) {
            (choices.querySelector("button:not(:disabled)") || choices).focus({ preventScroll: true });
        }
        window.addEventListener("resize", position_choices);
        window.addEventListener("scroll", position_choices, true);
        viewport?.addEventListener("resize", position_choices);
        viewport?.addEventListener("scroll", position_choices);
        const observer = new ResizeObserver(position_choices);
        observer.observe(anchor);
        observer.observe(choices);
        return () => {
            window.removeEventListener("resize", position_choices);
            window.removeEventListener("scroll", position_choices, true);
            viewport?.removeEventListener("resize", position_choices);
            viewport?.removeEventListener("scroll", position_choices);
            observer.disconnect();
        };
    }, [open, state.enabled]);

    useEffect(() => {
        if (!open) return;
        function close_outside(event) {
            if (!menu_ref.current?.contains(event.target) && !choices_ref.current?.contains(event.target)) set_open(false);
        }
        function close_escape(event) {
            if (event.key !== "Escape") return;
            event.preventDefault();
            set_open(false);
            toggle_ref.current?.focus({ preventScroll: true });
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
            {open && createPortal(
                <div ref={choices_ref} id={choices_id} className="game_emote_choices is_portalled" role="group" aria-label="채팅 이모티콘 선택" tabIndex={-1} onClick={(event) => event.stopPropagation()}>
                    {Object.entries(get_pack(state.member)).filter(([id]) => !state.server_mode || wire_keys.has(id)).map(([id, emote]) => (
                        <button key={id} type="button" disabled={state.cooldown > 0} onClick={() => {
                            state.send(id);
                            set_open(false);
                            toggle_ref.current?.focus({ preventScroll: true });
                        }} aria-label={emote.label}>
                            <img src={emote.image} alt="" />
                            <span>{emote.label}</span>
                        </button>
                    ))}
                </div>,
                document.body
            )}
            {state.error && <span className="game_emote_error" role="status">{state.error}</span>}
            <button ref={toggle_ref} type="button" className="game_emote_toggle" aria-controls={open ? choices_id : undefined} aria-expanded={open} aria-label="채팅 이모티콘" title="채팅 이모티콘" onClick={() => set_open((previous) => !previous)}>
                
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
