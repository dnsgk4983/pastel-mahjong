import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { request } from "../services/auth";
import socket from "../services/socket";
import "../styles/components/_announcements.scss";

export default function Announcements() {
    const { pathname } = useLocation();
    const [items, set_items] = useState([]);
    const [dismissed, set_dismissed] = useState([]);
    const [clock, set_clock] = useState(Date.now());
    const [offset, set_offset] = useState(0);
    const in_game = pathname.startsWith("/game/");

    useEffect(() => {
        let active = true;
        let pending = false;
        function receive(result) {
            if (!active || !Array.isArray(result?.announcements)) return;
            set_items(result.announcements);
            if (Number.isFinite(result.server_time)) set_offset(result.server_time - Date.now());
        }
        async function refresh() {
            if (pending) return;
            pending = true;
            try {
                receive(await request("announcements", undefined, false));
            } catch {
                // Keep the last valid announcement during a temporary network failure.
            } finally {
                pending = false;
            }
        }
        socket.on("announcements", receive);
        socket.on("connect", refresh);
        const poll = window.setInterval(refresh, 10000);
        const tick = window.setInterval(() => set_clock(Date.now()), 1000);
        refresh();
        return () => {
            active = false;
            socket.off("announcements", receive);
            socket.off("connect", refresh);
            window.clearInterval(poll);
            window.clearInterval(tick);
        };
    }, []);

    const now = clock + offset;
    const active = items.filter((item) =>
        Date.parse(item.starts_at) <= now &&
        (!item.ends_at || Date.parse(item.ends_at) > now)
    );
    const key = (item) => `${item.id}:${item.updated_at}`;
    const blocked = active.some((item) => item.block_new_matches &&
        (!item.maintenance_at || Date.parse(item.maintenance_at) <= now));
    const popup = !in_game && active.find((item) =>
        ["urgent", "maintenance", "update"].includes(item.kind) && !dismissed.includes(key(item))
    );
    const banner = active.find((item) => item.block_new_matches) ||
        active.find((item) => in_game ? item.kind !== "normal" : pathname === "/lobby");
    const notice = popup || banner;
    if (!notice) return null;

    const seconds = notice.maintenance_at
        ? Math.max(0, Math.ceil((Date.parse(notice.maintenance_at) - now) / 1000))
        : 0;
    const countdown = seconds > 0
        ? `${Math.floor(seconds / 3600)}시간 ${Math.floor(seconds % 3600 / 60)}분 ${seconds % 60}초`
        : "";
    return (
        <aside className={`announcement_layer ${popup ? "announcement_popup" : "announcement_banner"} ${in_game ? "announcement_game" : ""}`} aria-live="polite">
            <section className="announcement_panel">
                <small>✦ PASTEL MAHJONG · {notice.kind === "normal" ? "공지" : "운영 공지"}</small>
                <strong>{notice.title}</strong>
                <p>{notice.body}</p>
                {countdown && <span>점검 시작까지 {countdown}</span>}
                {blocked && <span>신규 대국 제한 중 · 진행 중인 대국은 유지됩니다.</span>}
                {popup && <button type="button" onClick={() => set_dismissed((previous) => [...previous, key(notice)])}>확인</button>}
            </section>
        </aside>
    );
}
