const closing_popups = new WeakMap();

export function dismiss_popup(popup) {
    if (!popup?.open) return Promise.resolve(false);
    const pending = closing_popups.get(popup);
    if (pending) return pending;

    const motion_on = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function close() {
        closing_popups.delete(popup);
        if (!popup.open || !popup.isConnected) return false;
        popup.close();
        return true;
    }

    if (!motion_on || typeof popup.animate !== "function") return Promise.resolve(close());

    // Shared dialog surfaces fade as a pair before a caller can unmount the
    // dialog. Transparent matchmaking keeps its dedicated presentation.
    if (!popup.matches(".online_match_fullscreen, .match_hall_online, .online_match_panel")) {
        const value = getComputedStyle(popup).getPropertyValue("--dialog_time").trim();
        const duration = (parseFloat(value) || 0) * (value.endsWith("ms") ? 1 : 1000);
        if (!duration) return Promise.resolve(close());
        popup.dataset.dismissing = "true";
        const finish = new Promise((resolve) => window.setTimeout(resolve, duration)).then(close).finally(() => {
            delete popup.dataset.dismissing;
        });
        closing_popups.set(popup, finish);
        return finish;
    }

    const from = Math.max(0, Math.min(1, Number(getComputedStyle(popup).opacity)));
    const easing = "cubic-bezier(.35, .04, .58, 1)";
    const fade = popup.animate([{ opacity: from }, { opacity: 0 }], {
        duration: Math.max(65, 185 * from),
        easing,
        fill: "forwards"
    });
    popup.dataset.dismissing = "true";
    const finish = fade.finished.then(close, close).finally(() => {
        delete popup.dataset.dismissing;
        fade.cancel();
    });
    closing_popups.set(popup, finish);
    return finish;
}
