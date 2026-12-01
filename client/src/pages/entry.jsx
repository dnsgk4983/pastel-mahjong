import { UiButton } from "../components/ui_controls";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import gsap from "gsap";
import Auth from "./auth";
import { get_player } from "../services/auth";

export default function Entry({ loading = false, error = "", loading_message = "게임 접속을 준비하고 있습니다..." }) {
    const [meteors] = useState(() => Array.from({ length: 24 }, (_, index) => ({
        id: index,
        x: Math.random() * 180,
        y: -5 - Math.random() * 15,
        delay: -Math.random() * 12,
        duration: 7 + Math.random() * 6,
        scale: 0.55 + Math.random() * 0.85
    })));
    const [login_pending, set_login_pending] = useState(false);
    const [login_delayed, set_login_delayed] = useState(false);
    const entry_ref = useRef(null);
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const mode = loading || error ? null : pathname === "/" ? null : get_player()?.must_change_password ? "change" : pathname === "/register" ? "register" : pathname === "/login" ? "login" : null;

    useEffect(() => {
        set_login_delayed(false);
        if (!login_pending) {
            return;
        }
        const timer = window.setTimeout(() => set_login_delayed(true), 5000);
        return () => window.clearTimeout(timer);
    }, [login_pending]);

    useLayoutEffect(() => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            return;
        }

        const context = gsap.context(() => {
            gsap.from(".entry_content > *", {
                opacity: 0,
                y: 24,
                duration: 0.7,
                stagger: 0.12,
                ease: "power2.out"
            });
        }, entry_ref);

        return () => context.revert();
    }, []);

    return (
        <section className="entry" ref={entry_ref}>
            <div className="entry_meteor_field" aria-hidden="true">
                {meteors.map((meteor) => (
                    <span
                        key={meteor.id}
                        style={{
                            "--meteor_x": meteor.x,
                            "--meteor_y": meteor.y,
                            "--meteor_delay": `${meteor.delay}s`,
                            "--meteor_duration": `${meteor.duration}s`,
                            "--meteor_scale": meteor.scale
                        }}
                    >✦</span>
                ))}
            </div>
            <div className="entry_orbit" aria-hidden="true">
                <svg viewBox="0 0 800 800" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <g className="entry_orbit_outer" stroke="currentColor" strokeWidth="1.5">
                        <path d="M 400 30 A 370 370 0 0 1 720 215 M 756 300 A 370 370 0 0 1 585 720 M 500 756 A 370 370 0 0 1 80 585 M 44 500 A 370 370 0 0 1 215 80" />
                        <circle cx="400" cy="30" r="5" />
                        <circle cx="585" cy="720" r="5" />
                        <circle cx="80" cy="585" r="4" fill="currentColor" />
                        <circle cx="215" cy="80" r="4" fill="currentColor" />
                    </g>
                    <g className="entry_orbit_inner" stroke="currentColor" strokeWidth="1.2">
                        <path d="M 400 85 A 315 315 0 0 1 673 242 M 704 482 A 315 315 0 0 1 400 715 M 242 673 A 315 315 0 0 1 96 318 M 177 177 A 315 315 0 0 1 318 96" />
                        <circle cx="673" cy="242" r="4" />
                        <circle cx="400" cy="715" r="5" />
                        <circle cx="96" cy="318" r="3" fill="currentColor" />
                    </g>
                </svg>
            </div>
            <div className="entry_content">
                <span className="entry_eyebrow">UNOFFICIAL FAN GAME</span>
                <div className="entry_emblem" aria-hidden="true">✦</div>
                <h1>PASTEL <span>MAHJONG</span></h1>
                <p>별빛과 함께하는 한 판</p>
                <div className="entry_actions">
                    {loading || login_pending ? (
                        <div className="entry_loading" role="status">
                            <span className="entry_loading_label">{login_pending ? (login_delayed ? "서버 응답을 기다리고 있습니다..." : "로그인 중...") : loading_message}</span>
                            <div className="entry_loading_track" aria-hidden="true">
                                <span className="entry_loading_fill" />
                            </div>
                        </div>
                    ) : error ? (
                        <div className="entry_loading" role="alert">
                            <span className="entry_loading_label">{error}</span>
                            <UiButton ui_kind="action" className="entry_button" onClick={() => window.location.reload()}>
                                <span className="entry_button_label">재시도</span>
                            </UiButton>
                        </div>
                    ) : (
                        <UiButton ui_kind="action" className="entry_button" onClick={() => navigate(get_player() && !get_player().must_change_password ? "/lobby" : "/login")}>
                                <span className="entry_button_shine" aria-hidden="true" />
                                <span className="entry_button_label">별빛 대국 시작하기</span>
                            </UiButton>
                    )}
                </div>
            </div>
            <footer className="entry_footer">
                <span>스텔라이브 비공식 팬메이드 게임</span>
                <span>Ver. 0.1.3</span>
            </footer>
            {mode && <Auth key={mode} mode={mode} on_login_pending={set_login_pending} />}
        </section>
    );
}
