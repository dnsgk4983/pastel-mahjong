import { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import gsap from "gsap";
import { get_settings } from "../services/settings";

export default function ProfilePreview({ skin, on_close }) {
    const dialog_ref = useRef(null);
    const panel_ref = useRef(null);

    useLayoutEffect(() => {
        const dialog = dialog_ref.current;
        const previous_focus = document.activeElement;
        dialog.showModal();
        const context = gsap.context(() => {
            if (get_settings().motion && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
                gsap.from(panel_ref.current, {
                    opacity: 0,
                    scale: 0.92,
                    duration: 0.28,
                    ease: "power2.out",
                    clearProps: "opacity,transform"
                });
            }
        }, dialog);
        return () => {
            context.revert();
            if (dialog.open) {
                dialog.close();
            }
            previous_focus?.focus();
        };
    }, []);

    return createPortal(
        <dialog ref={dialog_ref} aria-label="프로필 이미지 확대" onKeyDown={(event) => { if (event.key === "Escape") event.stopPropagation(); }} onCancel={(event) => { event.preventDefault(); event.stopPropagation(); on_close(); }} onClick={(event) => { event.stopPropagation(); if (event.target === event.currentTarget) on_close(); }} style={{ position: "fixed", inset: 0, margin: "auto", width: "fit-content", height: "fit-content", padding: 0, border: 0, background: "transparent", color: "inherit", maxWidth: "calc(100vw - 24px)", maxHeight: "calc(100dvh - 24px)", overflow: "auto" }}>
            <style>{`dialog[aria-label="프로필 이미지 확대"]::backdrop { background: rgba(15, 19, 33, .76); }`}</style>
            <div ref={panel_ref} style={{ position: "relative", display: "grid", placeItems: "center", padding: "48px 16px 16px", borderRadius: 20, background: "var(--ui_surface, #f9fbfe)", color: "var(--ui_text, #47556e)", boxShadow: "0 16px 64px rgba(0,0,0,.25)" }}>
                <button type="button" aria-label="닫기" autoFocus onClick={on_close} style={{ position: "absolute", top: 8, right: 8, width: 36, height: 36, border: 0, borderRadius: 12, background: "var(--ui_field, #e9eef8)", color: "inherit", fontSize: 24, cursor: "pointer" }}>×</button>
                {skin?.image ? (
                    <img src={skin.image} alt="장착 중인 프로필 이미지" draggable={false} style={{ display: "block", width: "auto", height: "auto", maxWidth: "min(calc(100vw - 64px), 560px)", maxHeight: "min(calc(100dvh - 96px), 560px)", objectFit: "contain" }} />
                ) : (
                    <div style={{ display: "grid", placeItems: "center", width: "min(calc(100vw - 64px), calc(100dvh - 96px), 400px)", aspectRatio: "1", borderRadius: 16, background: skin?.color || "#ccd9ef", fontSize: "clamp(64px, 20vw, 160px)" }}>{skin?.symbol || "✦"}</div>
                )}
            </div>
        </dialog>,
        document.body
    );
}
