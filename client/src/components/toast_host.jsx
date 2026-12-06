import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { get_settings } from "../services/settings";
import "../styles/components/_toast_host.scss";

let sequence = 0;
const toast_duration = 2500;
const reward_message = /^(별빛\s+)([\d,]+\s+포인트)(를 획득했습니다\.)$/u;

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
            set_items((previous) => [...previous.filter((old) => old.message !== item.message), item].slice(-2));
            const timer = window.setTimeout(() => {
                set_items((previous) => previous.filter((old) => old.id !== item.id));
                timers.delete(item.id);
            }, toast_duration);
            timers.set(item.id, timer);
        }
        window.addEventListener("pastel_toast", receive);
        return () => {
            window.removeEventListener("pastel_toast", receive);
            timers.forEach((timer) => window.clearTimeout(timer));
        };
    }, []);
    return createPortal(
        <div className="pastel_toast_host" aria-live="polite" aria-atomic="false" data-motion={get_settings().motion !== false}
            style={{ "--toast_duration": `${toast_duration}ms` }}>
            {[...items].reverse().map((item) => {
                const reward = item.type === "success" ? item.message.match(reward_message) : null;
                return (
                    <div key={item.id} className={`pastel_toast pastel_toast_${item.type}`} data-reward={reward ? "true" : undefined}>
                        <svg className="pastel_toast_icon" viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false">
                            {reward ? (
                                <path d="M8 1.5 9.8 6.2 14.5 8 9.8 9.8 8 14.5 6.2 9.8 1.5 8 6.2 6.2Z" fill="currentColor" />
                            ) : item.type === "error" ? (
                                <path d="M8 4v4.5m0 2.7v.2M14 8a6 6 0 1 1-12 0 6 6 0 0 1 12 0Z" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
                            ) : (
                                <path d="m3.1 8.3 3.2 3.2 6.6-6.7" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
                            )}
                        </svg>
                        {reward ? (
                            <>
                                <span className="pastel_toast_message">별빛 획득</span>
                                <strong className="pastel_toast_amount">{reward[2]}</strong>
                            </>
                        ) : <span className="pastel_toast_message">{item.message}</span>}
                    </div>
                );
            })}
        </div>,
        document.body
    );
}
