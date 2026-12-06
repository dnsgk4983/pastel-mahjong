import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router-dom";
import App from "./App";
import { apply_theme } from "./services/settings";
import "./styles/style.scss";
import "./styles/mobile_viewport.css";
import "./styles/nova.scss";
import "./styles/components/_motion_finish.scss";
import "./styles/game_scenes.scss";
import "./styles/components/_pastel_liquid_gauge.scss";
import "./styles/hall.scss";
import "./styles/components/_ui_dialog.scss";
import "./styles/components/_action_finish.scss";
import "./styles/components/_interaction_response.scss";
import "./styles/components/_control_family.scss";
import "./styles/components/_popup_finish.scss";

const focus_control_selector = 'button, a[href], [tabindex], summary';
const form_control_selector = 'input, textarea, select, label, [contenteditable]:not([contenteditable="false"])';

document.documentElement.dataset.input_mode = 'pointer';

document.addEventListener('pointerdown', () => {
    document.documentElement.dataset.input_mode = 'pointer';
}, true);

document.addEventListener('keydown', (event) => {
    if (event.key === 'Tab') {
        document.documentElement.dataset.input_mode = 'keyboard';
    }
}, true);

function get_pointer_control(event) {
    const target = event.target instanceof Element ? event.target : null;

    if (!target || target.closest(form_control_selector)) {
        return null;
    }

    return target.closest(focus_control_selector);
}

document.addEventListener('mousedown', (event) => {
    if (event.button === 0 && get_pointer_control(event)) {
        // Only block the browser's mouse focus; pointer gestures and click stay intact.
        event.preventDefault();
    }
}, true);

document.addEventListener('click', (event) => {
    if (event.detail === 0 || document.documentElement.dataset.input_mode !== 'pointer') {
        return;
    }

    const radio_or_checkbox = event.target instanceof HTMLInputElement
        && event.target.matches('input[type="radio"], input[type="checkbox"]');

    if (radio_or_checkbox) {
        const input = event.target;
        queueMicrotask(() => {
            if (document.documentElement.dataset.input_mode === 'pointer' && document.activeElement === input) {
                input.blur();
            }
        });
        return;
    }

    const control = get_pointer_control(event);

    if (control instanceof HTMLElement && control === document.activeElement) {
        control.blur();
    }
}, true);

// Native dialogs and their close handlers can restore focus programmatically.
document.addEventListener('focusin', (event) => {
    const target = event.target;
    if (document.documentElement.dataset.input_mode !== 'pointer' ||
        !(target instanceof HTMLElement) || !target.matches(focus_control_selector) ||
        target.matches(form_control_selector) || target.tabIndex < 0) {
        return;
    }

    queueMicrotask(() => {
        if (document.documentElement.dataset.input_mode === 'pointer' && document.activeElement === target) {
            target.blur();
        }
    });
}, true);

apply_theme();

function sync_local_display() {
    apply_theme();
    window.dispatchEvent(new Event("mahjong_settings_changed"));
}

window.addEventListener("pageshow", (event) => {
    if (event.persisted) sync_local_display();
});
window.addEventListener("storage", (event) => {
    if (event.key === "mahjong_settings" || event.key === null) sync_local_display();
});

// Compare the deployed HTML entry script with the currently running build.
const current_entry = Array.from(document.querySelectorAll('script[type="module"][src]'))
    .map((script) => new URL(script.src).pathname)
    .find((path) => /\/assets\/index-[^/]+\.js$/.test(path));
let update_available = false;
let checking_update = false;

function apply_available_update() {
    if (!update_available) return;
    const route = window.location.hash.replace(/^#/, "");
    if (route !== "/lobby" && route !== "/" && route !== "/login") return;
    if (document.querySelector("dialog.online_match_panel[open], dialog.match_hall_online[open], .online_match_floating")) return;
    window.location.reload();
}

async function check_update() {
    if (!current_entry || checking_update || document.hidden) return;
    if (update_available) {
        apply_available_update();
        return;
    }
    checking_update = true;
    try {
        const url = new URL(import.meta.env.BASE_URL, window.location.origin);
        url.searchParams.set("_version_check", String(Date.now()));
        const response = await fetch(url, { cache: "no-store" });
        if (!response.ok) return;
        const html = new DOMParser().parseFromString(await response.text(), "text/html");
        const deployed_entry = Array.from(html.querySelectorAll('script[type="module"][src]'))
            .map((script) => new URL(script.getAttribute("src"), url).pathname)
            .find((path) => /\/assets\/index-[^/]+\.js$/.test(path));
        if (deployed_entry && deployed_entry !== current_entry) {
            update_available = true;
            apply_available_update();
        }
    } catch {
        // A temporary network failure must not interrupt the game.
    } finally {
        checking_update = false;
    }
}

if (import.meta.env.PROD) {
    window.setInterval(check_update, 30000);
    window.addEventListener("focus", check_update);
    window.addEventListener("hashchange", apply_available_update);
    document.addEventListener("visibilitychange", check_update);
    check_update();
}

// Recover once per tab from a stale deployment chunk, without clearing login.
window.addEventListener("vite:preloadError", (event) => {
    const key = "pastel_chunk_recovery";
    try {
        const previous = Number(sessionStorage.getItem(key) || 0);
        if (Date.now() - previous < 60000) return;
        sessionStorage.setItem(key, String(Date.now()));
        event.preventDefault();
        window.location.reload();
    } catch {
        // Preserve the original error if storage is unavailable.
    }
});

createRoot(document.getElementById("root")).render(
    <StrictMode>
        <HashRouter>
            <App />
        </HashRouter>
    </StrictMode>
);
