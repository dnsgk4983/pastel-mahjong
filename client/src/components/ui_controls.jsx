import { forwardRef } from "react";
import "../styles/components/_ui_checkbox.scss";

export const UiButton = forwardRef(function UiButton({ children, className = "", ui_kind = "action", type = "button", ...props }, ref) {
    const is_command = ["primary", "action", "compact"].includes(ui_kind);
    const classes = ["ui_button", is_command && "ui_command", `ui_button_${ui_kind}`, ui_kind !== "surface" && "ui_standard", className].filter(Boolean).join(" ");
    return (
        <button type={type} {...props} ref={ref} className={classes} data-control-family={is_command ? ui_kind : undefined}>
            {children}
        </button>
    );
});

export function LobbyReturnButton({ className = "", ...props }) {
    return (
        <UiButton ui_kind="bare_icon" className={["scene_lobby_return", className].filter(Boolean).join(" ")} {...props}>
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" focusable="false">
                <path d="m10.5 5-5 5 5 5M6 10h9" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>로비로</span>
        </UiButton>
    );
}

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

export function UiClose({ className = "", "aria-label": label = "닫기", ...props }) {
    return (
        <UiButton {...props} type="button" ui_kind="icon" aria-label={label} className={["ui_close_icon", className].filter(Boolean).join(" ")}>
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" focusable="false">
                <path d="m4.5 4.5 11 11m0-11-11 11" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
            </svg>
        </UiButton>
    );
}

export function UiCard({ as: Element = "div", className = "", children, ...props }) {
    return (
        <Element {...props} className={`ui_card ${className}`.trim()}>
            {children}
        </Element>
    );
}

export function UiCheckbox({ children, className = "", ...input_props }) {
    return (
        <label className={["ui_checkbox", className].filter(Boolean).join(" ")}>
            <input {...input_props} type="checkbox" className="ui_checkbox_input" />
            <span className="ui_checkbox_mark" aria-hidden="true">
                <svg viewBox="0 0 16 16" focusable="false">
                    <path d="m3.5 8 3 3 6-6" />
                </svg>
            </span>
            <span>{children}</span>
        </label>
    );
}