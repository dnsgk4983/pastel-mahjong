import { UiButton } from "./ui_controls";
import { useEffect } from "react";
import "./profile_modal.scss";

export default function Profile_modal({
    player,
    on_close
}) {
    useEffect(() => {
        if (!player) {
            return;
        }

        const handle_key_down = (event) => {
            if (event.key === "Escape") {
                on_close();
            }
        };

        window.addEventListener("keydown", handle_key_down);

        return () => {
            window.removeEventListener(
                "keydown",
                handle_key_down
            );
        };
    }, [player, on_close]);

    if (!player) {
        return null;
    }

    const stats = player.stats ?? {};

    const stat_items = [
        ["전체 대국", stats.total_games],
        ["평균 순위", stats.average_rank],
        ["1위 비율", stats.first_rate],
        ["2위 비율", stats.second_rate],
        ["3위 비율", stats.third_rate],
        ["4위 비율", stats.fourth_rate],
        ["화료율", stats.win_rate],
        ["방총률", stats.deal_in_rate]
    ];

    return (
        <div
            className="profile_modal_overlay"
            onClick={on_close}
        >
            <section
                className="profile_modal"
                role="dialog"
                aria-modal="true"
                aria-label="상세 프로필"
                onClick={(event) => event.stopPropagation()}
            >
                <UiButton ui_kind="icon"
                    type="button"
                    className="profile_modal_close"
                    aria-label="닫기"
                    onClick={on_close}
                >
                    ×
                </UiButton>

                <div className="profile_modal_header">
                    <div className="profile_modal_avatar">
                        {player.avatar ? (
                            <img
                                src={player.avatar}
                                alt={player.nickname ?? "프로필"}
                            />
                        ) : (
                            <span>
                                {player.nickname?.charAt(0) ?? "?"}
                            </span>
                        )}
                    </div>

                    <div className="profile_modal_identity">
                        <span className="profile_modal_caption">
                            PLAYER PROFILE
                        </span>

                        <h2>
                            {player.nickname ?? "플레이어"}
                        </h2>

                        <span className="profile_modal_rank">
                            {player.rank ?? "미배정"}
                        </span>
                    </div>
                </div>

                <div className="profile_modal_points">
                    <span>보유 포인트</span>

                    <strong>
                        {player.points?.toLocaleString() ?? "0"}
                        {" P"}
                    </strong>
                </div>

                <div className="profile_modal_section">
                    <h3>대국 기록</h3>

                    {player.is_ai ? (
                        <div className="profile_modal_empty">
                            AI 연습 대국 플레이어입니다.
                        </div>
                    ) : (
                        <div className="profile_modal_stats">
                            {stat_items.map(([label, value]) => (
                                <div
                                    className="profile_modal_stat"
                                    key={label}
                                >
                                    <span>{label}</span>

                                    <strong>
                                        {value ?? "0"}
                                    </strong>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </section>
        </div>
    );
}