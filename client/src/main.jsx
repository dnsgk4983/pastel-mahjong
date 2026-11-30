import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router-dom";
import App from "./App";
import { apply_theme } from "./services/settings";
import "./styles/style.scss";

// Keep a real landscape viewport for the game, including native dialogs.
const is_mobile = window.matchMedia("(pointer: coarse)").matches
    && Math.min(window.screen.width, window.screen.height) <= 1024;
const is_game_frame = window.self !== window.top;

function mount_landscape_frame() {
    const root = document.getElementById("root");
    const frame = document.createElement("iframe");
    const style = document.createElement("style");
    const fullscreen_button = document.createElement("button");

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
            width: 100dvw;
            height: 100dvh;
            border: 0;
            display: block;
            transform-origin: top left;
        }
        #root > .landscape_frame.native_auth_frame {
            top: var(--native_auth_top, 0px);
            height: var(--native_auth_height, 100dvh);
            transform: none;
        }
        #root > .mobile_fullscreen_button {
            position: fixed;
            top: max(8px, env(safe-area-inset-top));
            right: max(8px, env(safe-area-inset-right));
            z-index: 10;
            padding: 8px 12px;
            border: 1px solid #8195b4;
            border-radius: 10px;
            background: #24344e;
            color: #fff;
            font: 12px sans-serif;
        }
        #root > .mobile_fullscreen_button[hidden] {
            display: none;
        }
        @media (orientation: portrait) {
            #root > .landscape_frame:not(.native_auth_frame) {
                width: 100dvh;
                height: 100dvw;
                transform: translateX(100dvw) rotate(90deg);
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
        fullscreen_button.hidden = native_auth || Boolean(document.fullscreenElement)
            || window.matchMedia("(display-mode: standalone)").matches
            || !document.documentElement.requestFullscreen;
    }

    fullscreen_button.className = "mobile_fullscreen_button";
    fullscreen_button.type = "button";
    fullscreen_button.textContent = "전체화면";
    fullscreen_button.addEventListener("click", async () => {
        try {
            await document.documentElement.requestFullscreen();
        } catch {
            fullscreen_button.textContent = "전체화면 지원 안 됨";
        }
    });
    document.addEventListener("fullscreenchange", () => update_frame_mode());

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
        frame.style.setProperty("--native_auth_height", `${viewport?.height ?? window.innerHeight}px`);
        frame.style.setProperty("--native_auth_top", `${viewport?.offsetTop ?? 0}px`);
    }
    window.visualViewport?.addEventListener("resize", update_frame_viewport);
    window.visualViewport?.addEventListener("scroll", update_frame_viewport);
    window.addEventListener("resize", update_frame_viewport);
    update_frame_viewport();
    root.replaceChildren(frame, fullscreen_button);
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
