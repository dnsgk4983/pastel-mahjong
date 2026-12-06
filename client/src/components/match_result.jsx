import { ProfilePortrait } from "./profile_frame";
import { useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { UiButton } from "./ui_controls";
import WinnerArt from "./winner_art";
import { get_equipped_skins, skin_catalog } from "../services/skins";
import { get_settings } from "../services/settings";
import { get_match_end_name, get_round_rules } from "../services/game_round";
import "../styles/components/_nova_results.scss";

const heard_results = new Set();
const voice_files = import.meta.glob("../assets/images/skin/default/*/voice_*.mp3", {
    eager: true,
    query: "?url",
    import: "default"
});

function format_score(score) {
    return Number(score).toLocaleString("ko-KR");
}

function format_score_change(score) {
    return score > 0 ? `+${format_score(score)}` : format_score(score);
}

export function ResultScreen({
    art_player,
    on_art_ready,
    title,
    eyebrow,
    context,
    hero_detail,
    children,
    footer,
    kind = "round"
}) {
    const title_id = useId();
    const panel_ref = useRef(null);

    useEffect(() => {
        const previously_focused = document.activeElement;
        const panel = panel_ref.current;
        panel?.focus({ preventScroll: true });

        return () => {
            if (panel?.contains(document.activeElement) && previously_focused?.isConnected) {
                previously_focused.focus({ preventScroll: true });
            }
        };
    }, []);

    function keep_focus(event) {
        if (event.key !== "Tab") return;
        const interactive = Array.from(event.currentTarget.querySelectorAll(
            'button:not(:disabled), a[href], [tabindex="0"]'
        )).filter((element) => element.getClientRects().length > 0);
        const first = interactive[0];
        const last = interactive.at(-1);
        if (!first) {
            event.preventDefault();
            return;
        }
        const active = document.activeElement;
        if (event.shiftKey && (active === first || active === panel_ref.current)) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && active === last) {
            event.preventDefault();
            first.focus();
        }
    }

    return (
        <div className="nova_result" data-result={kind}>
            <section
                className="nova_result_frame"
                ref={panel_ref}
                role="dialog"
                aria-modal="true"
                aria-labelledby={title_id}
                tabIndex={-1}
                onKeyDown={keep_focus}
            >
                <header className="nova_result_hero" data-art={Boolean(art_player)}>
                    <div className="nova_result_title">
                        <p>{eyebrow}</p>
                        <h2 id={title_id}>{title}</h2>
                        {context && <span>{context}</span>}
                    </div>
                    {art_player ? (
                        <WinnerArt player={art_player} presentation="result" on_character_ready={on_art_ready} />
                    ) : (
                        <span className="nova_result_star" aria-hidden="true">✦</span>
                    )}
                    {hero_detail && <div className="nova_result_caption">{hero_detail}</div>}
                </header>
                <div className="nova_result_ledger">
                    <div className="nova_result_scroll" tabIndex={0} aria-label="결과 상세">{children}</div>
                    <footer className="nova_result_footer">{footer}</footer>
                </div>
            </section>
        </div>
    );
}

function use_result_voice(result_key, character_id, visible) {
    const url = character_id && voice_files[`../assets/images/skin/default/${character_id}/voice_${character_id}.mp3`];
    const [blocked, set_blocked] = useState(false);
    const manual_ref = useRef(null);

    useEffect(() => {
        set_blocked(false);
        if (!visible || !result_key || !url || heard_results.has(result_key)) return;

        const initial = get_settings();
        if (!initial.sfx_enabled || initial.sfx_volume <= 0) return;

        const audio = new Audio(url);
        audio.preload = "auto";
        let cancelled = false;
        let pending = false;
        let foreground = !document.hidden && document.hasFocus();

        function sync_volume() {
            const settings = get_settings();
            audio.volume = settings.sfx_enabled ? settings.sfx_volume / 100 : 0;
            if (audio.volume === 0) {
                audio.pause();
                set_blocked(false);
                return false;
            }
            return true;
        }

        function play_voice() {
            if (cancelled || !foreground || document.hidden || !document.hasFocus() || pending || heard_results.has(result_key) || !sync_volume()) return;
            pending = true;
            audio.play().then(() => {
                if (cancelled || !foreground || document.hidden || !document.hasFocus()) {
                    audio.pause();
                    return;
                }
                heard_results.add(result_key);
                if (heard_results.size > 60) heard_results.delete(heard_results.values().next().value);
                set_blocked(false);
            }).catch((error) => {
                if (!cancelled && error?.name === "NotAllowedError") set_blocked(true);
            }).finally(() => {
                pending = false;
            });
        }

        function pause_for_background() {
            foreground = false;
            audio.pause();
        }

        function sync_foreground() {
            if (document.hidden || !document.hasFocus()) {
                pause_for_background();
            } else {
                foreground = true;
            }
        }

        document.addEventListener("visibilitychange", sync_foreground);
        window.addEventListener("focus", sync_foreground);
        window.addEventListener("blur", pause_for_background);
        window.addEventListener("pagehide", pause_for_background);
        window.addEventListener("pageshow", sync_foreground);

        manual_ref.current = play_voice;
        const timer = window.setTimeout(play_voice, 0);
        window.addEventListener("mahjong_settings_changed", sync_volume);

        return () => {
            cancelled = true;
            window.clearTimeout(timer);
            audio.pause();
            manual_ref.current = null;
            window.removeEventListener("mahjong_settings_changed", sync_volume);
            document.removeEventListener("visibilitychange", sync_foreground);
            window.removeEventListener("focus", sync_foreground);
            window.removeEventListener("blur", pause_for_background);
            window.removeEventListener("pagehide", pause_for_background);
            window.removeEventListener("pageshow", sync_foreground);
        };
    }, [result_key, url, visible]);

    return { blocked, play: () => manual_ref.current?.() };
}

export default function MatchResult({
    game,
    on_close,
    reward_status = null,
    close_disabled = false,
    error = ""
}) {
    const navigate = useNavigate();
    const result = game.match_result;
    const is_visible = game.status === "match_end" && Boolean(result);
    const rankings = result?.rankings ?? [];
    const winner = rankings.find((item) => item.rank === 1);
    const art_player = winner ? {
        ...winner,
        ...game.players?.find((player) => player.id === winner.player_id)
    } : null;
    // The no-room result shown by the lobby DEV menu remains silent.
    const result_key = game.match_id || game.room_id
        ? `${game.match_id ?? game.room_id}:${winner?.player_id ?? "winner"}`
        : null;
    const [loaded_art, set_loaded_art] = useState(null);
    const voice = use_result_voice(result_key, loaded_art?.key === result_key ? loaded_art?.character : null, is_visible);

    if (!is_visible) return null;

    const mode_name = result.game_mode === "tonpuu" ? "동풍전" : "반장전";
    const local_player = rankings.find((player) => player.is_local);
    const rules = get_round_rules(game);

    function return_to_lobby() {
        if (on_close) {
            on_close();
            return;
        }
        navigate("/lobby", { replace: true });
    }

    return (
        <ResultScreen
            key={result_key ?? "preview"}
            kind="match"
            art_player={art_player}
            on_art_ready={result_key ? (character) => set_loaded_art({ key: result_key, character }) : undefined}
            title="대국 종료"
            eyebrow="FINAL RESULT"
            context={`${mode_name} · ${get_match_end_name(result.reason)}`}
            hero_detail={winner && <><span>우승</span><strong>{winner.nickname}</strong></>}
            footer={
                <>
                    <small>{local_player ? `나의 최종 순위 · ${local_player.rank}위` : mode_name}</small>
                    <div>
                        {voice.blocked && (
                            <UiButton ui_kind="compact" onClick={(event) => {
                                event.currentTarget.nextElementSibling?.focus();
                                voice.play();
                            }}>캐릭터 보이스 듣기</UiButton>
                        )}
                        <UiButton ui_kind="primary" disabled={close_disabled} onClick={return_to_lobby}>
                            {close_disabled ? "보상 확인 중..." : "로비로 돌아가기"}
                        </UiButton>
                    </div>
                </>
            }
        >
            <div className="nova_result_heading">
                <h3>최종 순위</h3>
                <span>시작 점수 대비</span>
            </div>
            <ol className="nova_result_rankings">
                {rankings.map((player) => {
                    const player_record = game.players?.find((item) => item.id === player.player_id);
                    const skin_id = player.profile_skin_id || player_record?.profile_skin_id;
                    const profile_skin = !player.is_bot && !player.is_ai
                        ? skin_catalog.find((skin) => skin.category === "profile" && skin.id === skin_id) || (player.is_local ? get_equipped_skins().profile : null)
                        : null;
                    const score_change = player.score - rules.starting_score;
                    return (
                        <li key={player.player_id} data-winner={player.rank === 1}>
                            <strong className="nova_result_rank">{player.rank}<small>위</small></strong>
                            <span className="nova_result_avatar" style={profile_skin ? { background: profile_skin.color } : undefined} aria-hidden="true">
                                {profile_skin?.image
                                    ? <ProfilePortrait skin={profile_skin} />
                                    : profile_skin?.symbol || (player.is_bot || player.is_ai ? "AI" : player.nickname?.slice(0, 1) || "✦")}
                            </span>
                            <span className="nova_result_name">
                                <strong>{player.oshi_mark ? `${player.oshi_mark} ` : ""}{player.nickname}</strong>
                                {player.is_local && <small>나</small>}
                            </span>
                            <strong className="nova_result_number">{format_score(player.score)}</strong>
                            <span className="nova_result_change" data-direction={Math.sign(score_change)}>{format_score_change(score_change)}</span>
                        </li>
                    );
                })}
            </ol>
            {reward_status && (
                <p className="nova_result_note" role="status"><strong>대국 완료 보상</strong><span>{reward_status}</span></p>
            )}
            {result.riichi_bonus > 0 && (
                <p className="nova_result_note">잔여 공탁금 {format_score(result.riichi_bonus)}점이 최종 1위에게 지급되었습니다.</p>
            )}
            {error && <p className="nova_result_note" role="alert">{error}</p>}
        </ResultScreen>
    );
}
