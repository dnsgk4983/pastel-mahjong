import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router-dom";
import App from "./App";
import { apply_theme } from "./services/settings";
import "./styles/style.scss";
import "./styles/mobile_viewport.css";

// Keep a real landscape viewport for the game, including native dialogs.
const is_mobile = window.matchMedia("(pointer: coarse)").matches
    && Math.min(window.screen.width, window.screen.height) <= 1024;
const is_game_frame = window.self !== window.top;

function mount_landscape_frame() {
    const root = document.getElementById("root");
    const frame = document.createElement("iframe");
    const style = document.createElement("style");

    style.textContent = `
        html, body, #root {
            margin: 0;
            width: 100%;
            height: 100%;
            overflow: hidden;
        }
        #root > .landscape_frame {
            position: fixed;
            top: 0;
            left: 0;
            width: var(--frame_width, 100dvw);
            height: var(--frame_height, 100dvh);
            border: 0;
            display: block;
            transform-origin: top left;
        }
        #root > .landscape_frame.native_auth_frame {
            top: var(--native_auth_top, 0px);
            height: var(--native_auth_height, 100dvh);
            transform: none;
        }
        @media (orientation: portrait) {
            #root > .landscape_frame:not(.native_auth_frame) {
                width: var(--frame_height, 100dvh);
                height: var(--frame_width, 100dvw);
                transform: translateX(var(--frame_width, 100dvw)) rotate(90deg);
            }
        }
    `;

    document.head.appendChild(style);
    frame.className = "landscape_frame";
    frame.title = "PASTEL MAHJONG";
    frame.allow = "autoplay; fullscreen";
    frame.allowFullscreen = true;
    frame.src = window.location.href;

    function update_frame_mode(hash = window.location.hash) {
        const route = hash.replace(/^#/, "").split("?")[0];
        const native_auth = route === "/register" || route === "/login";
        frame.classList.toggle("native_auth_frame", native_auth);
    }

    function sync_route() {
        try {
            const hash = frame.contentWindow.location.hash;
            update_frame_mode(hash);
            if (window.location.hash !== hash) {
                window.history.replaceState(null, "", hash || window.location.pathname + window.location.search);
            }
        } catch {
            // Ignore navigation while the frame is loading.
        }
    }

    frame.addEventListener("load", () => {
        frame.contentWindow.addEventListener("hashchange", sync_route);
        frame.contentWindow.addEventListener("popstate", sync_route);
        for (const method of ["pushState", "replaceState"]) {
            const history = frame.contentWindow.history;
            const original = history[method];
            history[method] = function (...args) {
                const result = original.apply(this, args);
                sync_route();
                return result;
            };
        }
        sync_route();
    });

    window.addEventListener("hashchange", () => {
        update_frame_mode();
        if (frame.contentWindow.location.hash !== window.location.hash) {
            frame.contentWindow.location.hash = window.location.hash;
        }
    });

    function update_frame_viewport() {
        const viewport = window.visualViewport;
        frame.style.setProperty("--frame_width", `${viewport?.width ?? window.innerWidth}px`);
        frame.style.setProperty("--frame_height", `${viewport?.height ?? window.innerHeight}px`);
        frame.style.setProperty("--native_auth_height", `${viewport?.height ?? window.innerHeight}px`);
        frame.style.setProperty("--native_auth_top", `${viewport?.offsetTop ?? 0}px`);
    }
    window.visualViewport?.addEventListener("resize", update_frame_viewport);
    window.visualViewport?.addEventListener("scroll", update_frame_viewport);
    window.addEventListener("resize", update_frame_viewport);
    update_frame_viewport();
    root.replaceChildren(frame);
    update_frame_mode();
}

if (is_mobile && !is_game_frame) {
    apply_theme();
    mount_landscape_frame();
} else {
    apply_theme();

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
        if (document.querySelector("dialog.online_match_panel[open], .online_match_floating")) return;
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
    );}
