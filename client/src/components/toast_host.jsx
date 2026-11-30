import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { get_settings } from "../services/settings";
import "../styles/components/_toast_host.scss";

let sequence = 0;

export function show_toast(message, type = "success") {
    if (!message) return;
    window.dispatchEvent(new CustomEvent("pastel_toast", {
        detail: { id: ++sequence, message: String(message), type }
    }));
}

export default function ToastHost() {
    const [items, set_items] = useState([]);
    useEffect(() => {
        const timers = new Map();
        function receive(event) {
            const item = event.detail;
            set_items((previous) => [...previous.filter((old) => old.message !== item.message), item].slice(-4));
            const timer = window.setTimeout(() => {
                set_items((previous) => previous.filter((old) => old.id !== item.id));
                timers.delete(item.id);
            }, 2500);
            timers.set(item.id, timer);
        }
        window.addEventListener("pastel_toast", receive);
        return () => {
            window.removeEventListener("pastel_toast", receive);
            timers.forEach((timer) => window.clearTimeout(timer));
        };
    }, []);
    return createPortal(
        <div className="pastel_toast_host" aria-live="polite" aria-atomic="false" data-motion={get_settings().motion !== false}>
            {items.map((item) => (
                <div key={item.id} className={`pastel_toast pastel_toast_${item.type}`}>
                    {item.message}
                </div>
            ))}
        </div>,
        document.body
    );
}
