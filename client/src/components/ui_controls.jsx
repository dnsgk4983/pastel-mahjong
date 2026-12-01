import { forwardRef } from "react";

export const UiButton = forwardRef(function UiButton({ children, className = "", ui_kind = "action", ...props }, ref) {
    if (ui_kind === "icon" && /닫기|close/i.test(props["aria-label"] || "")) ui_kind = "bare_icon";
    const is_close = (typeof children === "string" && children.trim() === "닫기") || /닫기|close/i.test(props["aria-label"] || "");
    const classes = [is_close && "ui_close_control","ui_button", `ui_button_${ui_kind}`, !["surface", "floating", "bare_icon", "image"].includes(ui_kind) && "ui_standard", className].filter(Boolean).join(" ");
    return (
        <button {...props} ref={ref} className={classes}>
            {children}
        </button>
    );
});

export function UiTab({ children, className = "", ...props }) {
    return (
        <UiButton {...props} type="button" ui_kind="tab" className={`ui_tab ${className}`}>
            {children}
        </UiButton>
    );
}

export function UiSwitch({ label, checked, on_change }) {
    return (
        <UiButton ui_kind="surface" type="button" className="ui_game_switch" role="switch" aria-label={label} aria-checked={Boolean(checked)} onClick={on_change}>
            <span className="ui_switch_state">{checked ? "ON" : "OFF"}</span>
            <span className="ui_switch_thumb" aria-hidden="true" />
        </UiButton>
    );
}

export function UiArrow({ direction, ...props }) {
    return (
        <UiButton ui_kind="surface" {...props} type="button" className={`ui_arrow starlight_${direction}`}>
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
                <path d={direction === "prev" ? "M15 5L8 12L15 19" : "M9 5L16 12L9 19"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
        </UiButton>
    );
}
