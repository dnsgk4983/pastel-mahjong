import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router-dom";
import App from "./App";
import { apply_theme } from "./services/settings";
import "./styles/style.scss";

apply_theme();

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