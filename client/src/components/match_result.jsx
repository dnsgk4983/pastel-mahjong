import { UiButton } from "./ui_controls";
import WinnerArt from "./winner_art";
import { get_equipped_skins, skin_catalog } from "../services/skins";
import {
    useLayoutEffect,
    useRef
} from "react";

import {
    useNavigate
} from "react-router-dom";

import gsap from "gsap";

import { get_settings } from "../services/settings";

import {
    get_match_end_name,
    get_round_rules
} from "../services/game_round";

import "../styles/components/_match_result.scss";

function format_score(score) {
    return Number(score).toLocaleString("ko-KR");
}

function format_score_change(score) {
    if (score > 0) {
        return `+${format_score(score)}`;
    }

    return format_score(score);
}

export default function MatchResult({
    game,
    on_close,
    reward_status = null,
    close_disabled = false,
    error = ""
}) {
    const navigate = useNavigate();

    const panel_ref = useRef(null);

    const result = game.match_result;

    const is_visible =
        game.status === "match_end" &&
        Boolean(result);

    const rules = get_round_rules(game);

    useLayoutEffect(
        () => {
            if (!is_visible || !panel_ref.current || !get_settings().motion ||
                window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
                return;
            }

            const context = gsap.context(
                () => {
                    const timeline = gsap.timeline();

                    timeline.from(
                        panel_ref.current,
                        {
                            opacity: 0,
                            y: 24,
                            duration: 0.45,
                            ease: "power2.out"
                        }
                    );

                    timeline.from(
                        ".match_result_player",
                        {
                            opacity: 0,
                            y: 12,
                            duration: 0.3,
                            stagger: 0.1,
                            ease: "power2.out"
                        },
                        "-=0.15"
                    );
                },
                panel_ref
            );

            return () => {
                context.revert();
            };
        },
        [is_visible]
    );

    if (!is_visible) {
        return null;
    }

    const mode_name =
        result.game_mode === "tonpuu"
            ? "동풍전"
            : "반장전";

    const local_player = result.rankings.find(
        (player) => player.is_local
    );

    function return_to_lobby() {
        if (on_close) {
            on_close();
            return;
        }

        navigate("/lobby", {
            replace: true
        });
    }

    return (
        <div className="match_result has_winner">
            <WinnerArt player={{ ...result.rankings.find((item) => item.rank === 1), ...game.players?.find((player) => player.id === result.rankings.find((item) => item.rank === 1)?.player_id) }} />
            <div
                className="match_result_panel"
                ref={panel_ref}
                role="dialog"
                aria-modal="true"
                aria-labelledby="match_result_title"
            >
                <header className="match_result_header">
                    <span>MATCH RESULT</span>

                    <h2 id="match_result_title">
                        대국 종료
                    </h2>

                    <p>
                        {mode_name}
                        {" · "}
                        {get_match_end_name(result.reason)}
                    </p>
                </header>

                <div className="match_result_overview">
                {local_player && (
                    <div className="match_result_summary">
                        <span>나의 최종 순위</span>

                        <strong>
                            {local_player.rank}위
                        </strong>
                    </div>
                )}

                {reward_status && <div className="match_result_reward" role="status"><small>대국 완료 보상</small><strong>{reward_status}</strong></div>}
                </div>

                <div className="match_result_rankings">
                    {result.rankings.map(
                        (player) => {
                            const profile_skin = !player.is_bot && !player.is_ai
                                ? skin_catalog.find((skin) => skin.category === "profile" && skin.id === (player.profile_skin_id || game.players?.find((item) => item.id === player.player_id)?.profile_skin_id)) || (player.is_local ? get_equipped_skins().profile : null)
                                : null;
                            const score_change =
                                player.score -
                                rules.starting_score;

                            const player_classes = [
                                "match_result_player",
                                `rank_${player.rank}`,
                                player.is_local
                                    ? "is_local"
                                    : ""
                            ].filter(Boolean).join(" ");

                            const score_class =
                                score_change > 0
                                    ? "is_positive"
                                    : score_change < 0
                                        ? "is_negative"
                                        : "is_neutral";

                            return (
                                <div
                                    className={player_classes}
                                    key={player.player_id}
                                >
                                    <div className="match_result_rank">
                                        <strong>
                                            {player.rank}
                                        </strong>

                                        <span>위</span>
                                    </div>

                                    <div className="match_result_avatar" style={profile_skin ? { background: profile_skin.color, color: "#26395f" } : undefined}>
                                        {profile_skin?.image ? <img src={profile_skin.image} alt="" draggable={false} /> : profile_skin ? profile_skin.symbol : player.is_bot || player.is_ai
                                            ? "AI"
                                            : player.nickname.slice(0, 1)}
                                    </div>

                                    <div className="match_result_information">
                                        <strong>
                                            <span className="player_display_name">{player.oshi_mark && <span className="player_display_oshi">{player.oshi_mark}</span>}<span>{player.nickname}</span></span>
                                        </strong>

                                        <div className="match_result_labels">
                                            {player.is_local && (
                                                <span>YOU</span>
                                            )}

                                            {player.rank === 1 && (
                                                <span>WINNER</span>
                                            )}
                                        </div>
                                    </div>

                                    <div className="match_result_score">
                                        <strong>
                                            {format_score(player.score)}
                                        </strong>

                                        <span className={score_class}>
                                            시작 점수 대비 {format_score_change(
                                                score_change
                                            )}
                                        </span>
                                    </div>
                                </div>
                            );
                        }
                    )}
                </div>

                {result.riichi_bonus > 0 && (
                    <p className="match_result_bonus">
                        잔여 공탁금{" "}
                        {format_score(result.riichi_bonus)}
                        점이 최종 1위에게 지급되었습니다.
                    </p>
                )}

                {error && <p role="alert">{error}</p>}
                <footer className="match_result_footer">
                    <UiButton ui_kind="action"
                        type="button"
                        disabled={close_disabled}
                        onClick={return_to_lobby}
                    >
                        {close_disabled ? "보상 확인 중..." : "로비로 돌아가기"}
                    </UiButton>
                </footer>
            </div>
        </div>
    );
}