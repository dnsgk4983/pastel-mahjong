import OshiPicker from "../components/oshi_picker";
import { subscribe_auth, get_player } from "../services/auth";
import { useSyncExternalStore } from "react";
import { get_equipped_skins, get_rewards, use_skin_revision } from "../services/skins";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import gsap from "gsap";
import FriendMatch from "../components/friend_match";
import MatchResult from "../components/match_result";
import { get_settings } from "../services/settings";
import { get_profile } from "../services/profile";
import { lobby_characters } from "../config/lobby_characters";

export default function Lobby() {
    const lobby_ref = useRef(null);
    const character_ref = useRef(null);
    const touch_ref = useRef(null);
    const navigate = useNavigate();
    use_skin_revision();
    const profile_skin = get_equipped_skins().profile;
    const [is_result_preview_open, set_is_result_preview_open] = useState(false);
    const profile = useSyncExternalStore(subscribe_auth, get_player) || get_profile();
    const [is_friend_match_open, set_is_friend_match_open] = useState(false);
    const [character_index, set_character_index] = useState(
        () => Math.floor(Math.random() * lobby_characters.length)
    );
    const [is_paused, set_is_paused] = useState(() => !get_settings().character_auto);
    const character = lobby_characters[character_index];

    function change_character(direction) {
        set_character_index((index) => (
            (index + direction + lobby_characters.length) % lobby_characters.length
        ));
    }

    useEffect(() => {
        if (is_paused || is_friend_match_open || is_result_preview_open || lobby_characters.length < 2) {
            return;
        }
        const timer = window.setInterval(() => change_character(1), 15000);
        return () => window.clearInterval(timer);
    }, [character_index, is_paused, is_friend_match_open, is_result_preview_open]);

    useLayoutEffect(() => {
        if (!get_settings().motion || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            return;
        }
        const context = gsap.context(() => {
            gsap.from(".lobby_header, .lobby_primary, .lobby_menu, .lobby_notice, .lobby_settings", {
                opacity: 0,
                duration: 0.35,
                ease: "power2.out",
                clearProps: "opacity"
            });
        }, lobby_ref);
        return () => context.revert();
    }, []);

    return (
        <section className={`lobby ${get_settings().motion ? "" : "is_motion_disabled"}`} ref={lobby_ref} style={{ "--lobby_tint": character.color }}>
            <div className="lobby_watermark" aria-hidden="true">PASTEL<br />MAHJONG</div>
            <header className="lobby_header">
                <button className="lobby_profile" onClick={() => navigate("/mypage")}>
                    <span className="lobby_avatar" style={{ background: profile_skin.color }} aria-hidden="true">{profile_skin.symbol}</span>
                    <span className="lobby_identity">
                        <span className="lobby_identity_name">
                            {profile.oshi?.oshi_mark && <span className="lobby_oshi">{profile.oshi.oshi_mark}</span>}
                            <strong>{profile.nickname || "플레이어"}</strong>
                        </span>
                        <small>마이페이지 ›</small>
                    </span>
                </button>
                <div className="lobby_brand" aria-label="Pastel Mahjong">
                    <strong>PASTEL MAHJONG</strong>
                    <small>R I I C H I  ·  M A H J O N G</small>
                </div>
                <div className="lobby_currency">
                    <span className="lobby_currency_icon" aria-hidden="true">✦</span>
                    <span className="lobby_currency_value">
                        <small>보유 재화</small>
                        <strong>{get_rewards().balance.toLocaleString()}</strong>
                    </span>
                </div>
            </header>
            {profile.oshi_selected_at == null && <OshiPicker on_close={() => {}} />}
            <div className="lobby_stage" ref={character_ref}
                onTouchStart={(event) => { touch_ref.current = event.touches[0].clientX; }}
                onTouchEnd={(event) => {
                    if (touch_ref.current === null) {
                        return;
                    }
                    const distance = event.changedTouches[0].clientX - touch_ref.current;
                    touch_ref.current = null;
                    if (Math.abs(distance) > 45) {
                        change_character(distance < 0 ? 1 : -1);
                    }
                }}
                onTouchCancel={() => { touch_ref.current = null; }}>
                <div className="lobby_orbit" aria-hidden="true" />
                {lobby_characters.map((item, index) => (
                    <div className="lobby_character_visual" key={item.id} aria-hidden={index !== character_index} style={{ opacity: index === character_index ? 1 : 0 }}>
                        <div className="lobby_character_float">
                            {item.image ? <img src={item.image} alt="로비 캐릭터" draggable="false" /> : <div className="lobby_placeholder"><span>✧</span><small>CHARACTER PREVIEW</small></div>}
                        </div>
                    </div>
                ))}
                <div className="lobby_character_controls">
                    <button aria-label="이전 캐릭터" onClick={() => change_character(-1)}>‹</button>
                    {lobby_characters.map((item, index) => <button key={item.id} className={`lobby_dot ${index === character_index ? "is_active" : ""}`} aria-label={`캐릭터 ${index + 1}`} aria-pressed={index === character_index} onClick={() => set_character_index(index)} />)}
                    <button aria-label="다음 캐릭터" onClick={() => change_character(1)}>›</button>
                    <button aria-label={is_paused ? "자동 전환 재생" : "자동 전환 정지"} onClick={() => set_is_paused(!is_paused)}>{is_paused ? "▶" : "Ⅱ"}</button>
                </div>
            </div>
            <button className="lobby_menu_button lobby_primary" disabled><small>ONLINE MATCH · 준비 중</small><strong>대국 시작</strong><span aria-hidden="true">東</span></button>
            <nav className="lobby_menu lobby_match" aria-label="대국 메뉴">
                <button className="lobby_menu_button" onClick={() => set_is_friend_match_open(true)}><small>FRIEND MATCH</small><strong>친선 대국</strong></button>
                <button className="lobby_menu_button" onClick={() => navigate("/game/demo")}><small>PRACTICE</small><strong>연습 대국</strong></button>
                </nav>
            <nav className="lobby_menu lobby_skins" aria-label="스킨 메뉴">
                <button className="lobby_menu_button" onClick={() => navigate("/collection")}><small>COLLECTION</small><strong>스킨 보관함</strong></button>
                <button className="lobby_menu_button" onClick={() => navigate("/gacha")}><small>GACHA</small><strong>스킨 뽑기</strong></button>
            </nav>
            <aside className="lobby_notice"><small>NOTICE &amp; EVENT</small><strong>PASTEL MAHJONG</strong><span>공지사항 및 업데이트 · 준비 중</span></aside>
            <button className="lobby_menu_button lobby_settings" onClick={() => navigate("/settings")}><strong>환경설정</strong><small>SETTINGS</small></button>
            {import.meta.env.DEV && (
                <button
                    type="button"
                    className="lobby_result_preview"
                    onClick={() => set_is_result_preview_open(true)}
                >
                    DEV / 대국 결과 미리보기
                </button>
            )}
            {import.meta.env.DEV && is_result_preview_open && (
                <MatchResult
                    game={{
                        status: "match_end",
                        match_result: {
                            game_mode: "tonpuu",
                            reason: "scheduled_finish",
                            riichi_bonus: 0,
                            rankings: [
                                { player_id: "preview_1", rank: 1, nickname: profile.nickname || "플레이어", oshi_mark: profile.oshi?.oshi_mark || "", score: 42500, is_local: true, is_bot: false },
                                { player_id: "preview_2", rank: 2, nickname: "AI 플레이어 1", score: 28000, is_bot: true },
                                { player_id: "preview_3", rank: 3, nickname: "AI 플레이어 2", score: 19500, is_bot: true },
                                { player_id: "preview_4", rank: 4, nickname: "AI 플레이어 3", score: 10000, is_bot: true }
                            ]
                        }
                    }}
                    on_close={() => set_is_result_preview_open(false)}
                />
            )}
            {is_friend_match_open && <FriendMatch on_close={() => {
                set_is_friend_match_open(false);
            }} />}
        </section>
    );
}
