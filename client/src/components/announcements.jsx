import { UiButton } from "./ui_controls";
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
    const labels = { normal: "일반 공지", urgent: "긴급 공지", maintenance: "서버 점검", update: "업데이트 안내" };
    return (
        <aside className={`announcement_layer ${popup ? "announcement_popup" : "announcement_banner"} ${in_game ? "announcement_game" : ""} announcement_kind_${notice.kind}`} aria-live="polite">
            <section className="announcement_panel" role={popup ? "dialog" : undefined} aria-label={notice.title}>
                <header className="announcement_header">
                    <div className="announcement_icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M3 10v4h4l10 5V5L7 10H3Z" />
                            <path d="m7 14 2 6h3l-2-5M20 9l2-2m-2 8 2 2" />
                        </svg>
                    </div>
                    <div className="announcement_heading">
                        <small>PASTEL MAHJONG · {labels[notice.kind] || "운영 공지"}</small>
                        <strong>{notice.title}</strong>
                    </div>
                </header>
                <div className="announcement_content">
                    <p>{notice.body}</p>
                    {countdown && <span className="announcement_status">점검 시작까지 {countdown}</span>}
                    {blocked && <span className="announcement_status">신규 대국 제한 중 · 진행 중인 대국은 유지됩니다.</span>}
                </div>
                {popup && (
                    <footer className="announcement_footer">
                        <UiButton ui_kind="action" type="button" onClick={() => set_dismissed((previous) => [...previous, key(notice)])}>확인</UiButton>
                    </footer>
                )}
            </section>
        </aside>
    );
}
