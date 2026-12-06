import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "../styles/components/hall_select.scss";

const gap = 10;
const gutter = 10;
const max_menu_height = 260;
const menu_tone_keys = ["surface", "ink", "signal", "edge", "hover"];

export default function HallSelect({ label, options, value, on_change, disabled = false, className = "" }) {
    const id = useId();
    const trigger = useRef(null);
    const layer = useRef(null);
    const search = useRef({ value: "", time: 0 });
    const closing_animation = useRef(null);
    const [closing, set_closing] = useState(false);
    const [open, set_open] = useState(false);
    const [active, set_active] = useState(0);
    const [position, set_position] = useState(null);
    const list_id = `hall_select_${id}`;
    const selected = options.findIndex(([key]) => key === value);
    const item_id = (index) => `${list_id}_option_${index}`;
    const close = () => {
        if (closing_animation.current) return;
        const menu = layer.current;
        const smooth = menu && open && menu.dataset.positioned === "true" &&
            !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
            typeof menu.animate === "function";
        set_open(false);
        search.current = { value: "", time: 0 };
        if (!smooth) {
            set_position(null);
            return;
        }

        const current = getComputedStyle(menu);
        const arrival = current.getPropertyValue("--select_arrival").trim() || "-6px";
        const fade = menu.animate([
            { opacity: Number(current.opacity), translate: current.translate },
            { opacity: 0, translate: "0 " + arrival }
        ], { duration: 170, easing: "cubic-bezier(.35,.04,.58,1)", fill: "forwards" });
        closing_animation.current = fade;
        set_closing(true);
        fade.finished.then(() => {
            if (closing_animation.current !== fade) return;
            closing_animation.current = null;
            set_closing(false);
            set_position(null);
        }).catch(() => {});
    };

    useEffect(() => () => {
        closing_animation.current?.cancel();
        closing_animation.current = null;
    }, []);

    useLayoutEffect(() => {
        if (!open || disabled || !trigger.current) return;
        const button = trigger.current;

        function place() {
            const art = layer.current;
            const rect = button.getBoundingClientRect();
            const viewport = window.visualViewport;
            const origin_x = viewport?.offsetLeft ?? 0;
            const origin_y = viewport?.offsetTop ?? 0;
            const width = viewport?.width ?? document.documentElement.clientWidth;
            const height = viewport?.height ?? document.documentElement.clientHeight;
            if (rect.bottom < origin_y || rect.top > origin_y + height) {
                close();
                return;
            }

            const width_limit = Math.max(0, width - gutter * 2);
            const tone = getComputedStyle(button);
            const match_trigger = tone.getPropertyValue("--select_match_trigger").trim() === "1";
            const menu_width = Math.min(width_limit, Math.max(rect.width, match_trigger ? 0 : 176));
            const x = Math.max(origin_x + gutter, Math.min(rect.right - menu_width, origin_x + width - menu_width - gutter));
            const below = origin_y + height - gutter - rect.bottom - gap;
            const above = rect.top - origin_y - gutter - gap;
            const full_height = Math.min(max_menu_height, (art?.scrollHeight ?? (options.length * 36 + Math.max(0, options.length - 1) * 5 + 12)) + 2);
            const upward = full_height > below && above > below;
            const space = Math.max(0, upward ? above : below);
            const visible_height = Math.min(full_height, space);
            const palette = Object.fromEntries(menu_tone_keys.map((key) => {
                const property = `--select_${key}`;
                return [property, tone.getPropertyValue(property).trim()];
            }).filter(([, value]) => value));
            set_position({
                ...palette,
                left: x,
                top: upward ? rect.top - gap - visible_height : rect.bottom + gap,
                width: menu_width,
                maxHeight: space,
                "--select_arrival": upward ? "6px" : "-6px"
            });
        }

        place();
        const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(place) : null;
        observer?.observe(button);
        window.addEventListener("resize", place);
        window.addEventListener("scroll", place, true);
        window.visualViewport?.addEventListener("resize", place);
        window.visualViewport?.addEventListener("scroll", place);

        return () => {
            observer?.disconnect();
            window.removeEventListener("resize", place);
            window.removeEventListener("scroll", place, true);
            window.visualViewport?.removeEventListener("resize", place);
            window.visualViewport?.removeEventListener("scroll", place);
        };
    }, [open, disabled, options.length]);

    useLayoutEffect(() => {
        if (!open || !position) return;
        const menu = layer.current;
        const row = menu?.children[active];
        if (!row || !menu) return;
        const start = row.offsetTop;
        const end = start + row.offsetHeight;
        if (start < menu.scrollTop) menu.scrollTop = start;
        else if (end > menu.scrollTop + menu.clientHeight) menu.scrollTop = end - menu.clientHeight;
    }, [open, active, position]);

    useEffect(() => {
        if (!open || disabled) return;
        function dismiss(event) {
            if (trigger.current?.contains(event.target) || layer.current?.contains(event.target)) return;
            close();
        }
        document.addEventListener("pointerdown", dismiss, true);
        document.addEventListener("focusin", dismiss, true);
        return () => {
            document.removeEventListener("pointerdown", dismiss, true);
            document.removeEventListener("focusin", dismiss, true);
        };
    }, [open, disabled, position]);

    function choose(index) {
        const option = options[index];
        if (!option) return;
        on_change(option[0]);
        close();
        trigger.current?.focus({ preventScroll: true });
    }

    function start(target = Math.max(0, selected)) {
        if (disabled || options.length === 0) return;
        const fade = closing_animation.current;
        if (fade) {
            closing_animation.current = null;
            fade.cancel();
            set_closing(false);
        }
        set_active(target);
        set_open(true);
    }

    function key_down(event) {
        const key = event.key;
        if (key === "Tab") {
            if (open) close();
            return;
        }
        if (key === "Escape" && open) {
            event.preventDefault();
            event.stopPropagation();
            close();
            return;
        }
        if (["Enter", " ", "ArrowDown", "ArrowUp", "Home", "End"].includes(key)) {
            event.preventDefault();
            if (key === "Enter" || key === " ") {
                if (open) choose(active);
                else start();
            } else if (key === "Home") {
                if (open) set_active(0);
                else start(0);
            } else if (key === "End") {
                if (open) set_active(options.length - 1);
                else start(options.length - 1);
            } else if (!open) {
                start(selected >= 0 ? selected : key === "ArrowUp" ? options.length - 1 : 0);
            } else {
                const change = key === "ArrowDown" ? 1 : -1;
                set_active((index) => Math.max(0, Math.min(options.length - 1, index + change)));
            }
            return;
        }

        if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
            const now = performance.now();
            const next = now - search.current.time < 650 ? search.current.value + key : key;
            const found = options.findIndex(([, text]) => text.toLocaleLowerCase().startsWith(next.toLocaleLowerCase()));
            search.current = { value: next, time: now };
            if (found >= 0) {
                event.preventDefault();
                if (open) set_active(found);
                else start(found);
            }
        }
    }

    const visible = open && !disabled && options.length > 0;
    const mounted = visible || closing;
    const target = mounted ? trigger.current?.closest("dialog[open]") ?? document.body : null;

    return (
        <>
            <button
                type="button"
                ref={trigger}
                className={`hall_select${className ? ` ${className}` : ""}`}
                role="combobox"
                aria-label={label}
                aria-expanded={visible}
                aria-haspopup="listbox"
                aria-controls={visible ? list_id : undefined}
                aria-activedescendant={visible ? item_id(active) : undefined}
                disabled={disabled || options.length === 0}
                onClick={() => visible ? close() : start()}
                onKeyDown={key_down}
            >
                <span>{options[selected]?.[1] ?? "선택"}</span>
                <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m5.5 8 4.5 4.5L14.5 8" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
            {mounted && target && createPortal(
                <div
                    ref={layer}
                    id={list_id}
                    className="hall_select_options"
                    data-positioned={Boolean(position)}
                    aria-hidden={!visible}
                    inert={!visible}
                    role="listbox"
                    aria-label={label}
                    style={position ?? { visibility: "hidden" }}
                    onMouseDown={(event) => event.preventDefault()}
                    onScroll={(event) => event.stopPropagation()}
                >
                    {options.map(([key, text], index) => (
                        <div
                            key={key}
                            id={item_id(index)}
                            className="hall_select_option"
                            role="option"
                            aria-selected={index === selected}
                            data-active={index === active || undefined}
                            onMouseMove={() => set_active(index)}
                            onClick={() => choose(index)}
                        >
                            <span>{text}</span>
                            <svg viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="m4 9 3.2 3L14 5.6" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" /></svg>
                        </div>
                    ))}
                </div>,
                target
            )}
        </>
    );
}
