import SceneTrails from "../components/scene_trails";
import StarGauge from "../components/star_gauge";
import { useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import Auth from "./auth";
import StageOrbit from "../components/stage_orbit";
import logo_wordmark from "../assets/images/pastel_title_wordmark.svg";
import { HallButton } from "../components/hall_controls";
import { get_player } from "../services/auth";

export default function Entry({ loading = false, error = "", loading_duration, loading_progress, loading_complete, on_loading_complete, loading_variant, loading_title = "대국 준비", loading_message = "게임 접속을 준비하고 있습니다..." }) {
    const timed_duration = useRef(loading_duration);
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const mode = loading || error ? null : pathname === "/" ? null : get_player()?.must_change_password ? "change" : pathname === "/register" ? "register" : pathname === "/login" ? "login" : null;


    if (loading) {
        return <LoadingScene variant={loading_variant} title={loading_title} message={loading_message} value={loading_progress} duration={timed_duration.current} complete={loading_complete} on_complete={on_loading_complete} />;
    }

    function begin() {
        const player = get_player();
        navigate(player && !player.must_change_password ? "/lobby" : "/login");
    }

    return (
        <>
        <section className="entry hall_intro" aria-label="파스텔 마작">
            <SceneTrails />
            <div className="hall_intro_panel">
                <h1 className="hall_logotype" aria-label="파스텔 마작"><img className="hall_wordmark" src={logo_wordmark} alt="PASTEL MAHJONG" /></h1>
                <p className="hall_title_line">별빛과 함께하는 한 판</p>
                <div className="hall_intro_actions">
                    {error ? (
                        <div className="hall_intro_status" role="alert">
                            <span>{error}</span>
                            <HallButton tone="play" onClick={() => window.location.reload()}>재시도</HallButton>
                        </div>
                    ) : (
                        <HallButton tone="play" className="hall_begin" onClick={begin}>
                            <svg className="launch_stage_key" width="284" height="70" viewBox="0 0 284 70" preserveAspectRatio="none" aria-hidden="true" focusable="false">
                                <defs>
                                    <linearGradient id="entry_stage_reflection" x1="0%" y1="65%" x2="100%" y2="28%">
                                        <stop offset="0%" stopColor="#93bded" stopOpacity=".5" />
                                        <stop offset="31%" stopColor="#e1ecfc" stopOpacity=".08" />
                                        <stop offset="69%" stopColor="#e4e6fb" stopOpacity=".08" />
                                        <stop offset="100%" stopColor="#d8b7de" stopOpacity=".44" />
                                    </linearGradient>
                                </defs>
                                <path className="launch_stage_body" d="M24 12 Q142 -4 260 12 Q274 14 278 26 L281 48 Q281 58 264 63 Q142 76 20 63 Q3 58 3 48 L6 26 Q10 14 24 12Z" />
                                <path className="launch_stage_face" d="M23 8 Q142 -5 261 8 Q274 10 277 22 L280 41 Q281 52 265 56 Q142 67 19 56 Q3 52 4 41 L7 22 Q10 10 23 8Z" />
                                <path className="launch_stage_glass" d="M23 8 Q142 -5 261 8 Q274 10 277 22 L280 41 Q281 52 265 56 Q142 67 19 56 Q3 52 4 41 L7 22 Q10 10 23 8Z" fill="url(#entry_stage_reflection)" />
                            </svg>
                            <span className="launch_label">대국 시작하기</span>
                        </HallButton>
                    )}
                </div>
            </div>
            <footer className="hall_intro_credit">
                <span>스텔라이브 비공식 팬메이드 게임</span>
                <span>Ver. 0.1.5</span>
            </footer>
            {mode && <Auth mode={mode} />}
        </section>
        </>
    );
}

function LoadingScene({ variant, title, message, value, duration, complete, on_complete, overlay = false }) {
    const measured = Number.isFinite(value);
    const timed = Number.isFinite(duration) && duration >= 500 && !measured;
    return (
        <section className="entry entry_match_ready pastel_loading_gate" data-loading-variant={variant} data-overlay={overlay || undefined} data-timed={timed || undefined} style={timed ? { "--loading_scene_ms": duration + "ms" } : undefined} data-loading={measured ? "measured" : undefined} aria-label={title}>
            <div className="entry_ready_card" role="status">
                <span className="entry_ready_mark" aria-hidden="true"><StageOrbit /><span>✦</span></span>
                <h1>{title}</h1>
                <p>{message}</p>
                <StarGauge label={title} value={measured ? value : undefined} duration={duration} complete={complete} on_complete={on_complete} />
            </div>
        </section>
    );
}
