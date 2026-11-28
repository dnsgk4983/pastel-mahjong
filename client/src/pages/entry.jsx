import { useLayoutEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import gsap from "gsap";
import Auth from "./auth";
import { get_player } from "../services/auth";

export default function Entry() {
    const entry_ref = useRef(null);
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const mode = pathname === "/" ? null : get_player()?.must_change_password ? "change" : pathname === "/register" ? "register" : pathname === "/login" ? "login" : null;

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
            <div className="entry_orbit" aria-hidden="true" />
            <div className="entry_content">
                <span className="entry_eyebrow">UNOFFICIAL FAN GAME</span>
                <div className="entry_emblem" aria-hidden="true">✦</div>
                <h1>PASTEL <span>MAHJONG</span></h1>
                <p>별빛과 함께하는 한 판</p>
                <div className="entry_actions">
                    <button className="entry_button" onClick={() => navigate(get_player() && !get_player().must_change_password ? "/lobby" : "/login")}>START</button>
                    
                </div>
            </div>
            <footer className="entry_footer">
                <span>스텔라이브 비공식 팬메이드 게임</span>
                <span>Ver. 0.1.0</span>
            </footer>
            {mode && <Auth key={mode} mode={mode} />}
        </section>
    );
}
