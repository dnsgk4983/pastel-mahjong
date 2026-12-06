import { ProfileFrame, profile_frame_attributes } from "./profile_frame";
import { UiClose } from "./ui_controls";
import { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import gsap from "gsap";
import { get_settings } from "../services/settings";

export default function ProfilePreview({ skin, on_close }) {
    const dialog_ref = useRef(null);
    const panel_ref = useRef(null);
    const profile_frame = profile_frame_attributes(skin);

    useLayoutEffect(() => {
        const dialog = dialog_ref.current;
        const previous_focus = document.activeElement;
        dialog.showModal();
        panel_ref.current?.focus({ preventScroll: true });
        const context = gsap.context(() => {
            if (get_settings().motion && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
                gsap.from(panel_ref.current, {
                    opacity: 0,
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
        <dialog className="profile_image_lightbox" ref={dialog_ref} aria-label="프로필 이미지 확대" onKeyDown={(event) => { if (event.key === "Escape") event.stopPropagation(); }} onCancel={(event) => { event.preventDefault(); event.stopPropagation(); on_close(); }} onClick={(event) => { event.stopPropagation(); if (event.target === event.currentTarget) on_close(); }} style={{ position: "fixed", inset: 0, margin: "auto", width: "fit-content", height: "fit-content", padding: 0, border: 0, background: "transparent", color: "inherit", maxWidth: "calc(100vw - 24px)", maxHeight: "calc(100dvh - 24px)", overflow: "visible" }}>
            <style>{`dialog[aria-label="프로필 이미지 확대"]::backdrop { background: rgba(15, 19, 33, .76); }`}</style>
            <div ref={panel_ref} tabIndex={-1} autoFocus style={{ outline: "none", position: "relative", display: "grid", placeItems: "center", padding: "52px 16px 16px", background: "transparent", color: "#eef3ff" }}>
                <UiClose onClick={on_close} style={{ position: "absolute", top: 8, right: 8 }} />
                <div className="profile_preview_mount" {...profile_frame}>
                    <ProfileFrame kind={profile_frame["data-profile-frame"]} member={profile_frame["data-profile-member"]} />
                    {skin?.image ? <img src={skin.image} alt="장착 중인 프로필 이미지" draggable={false} /> : (
                        <span style={{ fontSize: "clamp(64px, 20vw, 160px)" }}>{skin?.symbol || "✦"}</span>
                    )}
                </div>
            </div>
        </dialog>,
        document.body
    );
}
