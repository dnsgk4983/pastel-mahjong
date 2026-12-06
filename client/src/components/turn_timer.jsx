import React from "react";
import "../styles/components/_turn_timer.scss";

export default function Turn_timer({
    basic_time,
    extra_time,
    is_my_turn
}) {
    const is_extra_time = basic_time === 0;

    const is_warning =
        is_extra_time && extra_time <= 3;

    const class_name = [
        "turn_timer",
        is_my_turn ? "is_active" : "is_waiting",
        is_extra_time ? "is_extra" : "",
        is_warning ? "is_warning" : ""
    ].filter(Boolean).join(" ");

    return (
        <div className={class_name}>
            <span className="turn_timer_label">
                {is_my_turn ? "내 차례" : "대기 중"}
            </span>

            <div className="turn_timer_values">
                <strong className="turn_timer_basic">
                    {basic_time}
                </strong>

                <span className="turn_timer_separator">
                    +
                </span>

                <span className="turn_timer_extra">
                    {extra_time}
                </span>
            </div>
        </div>
    );
}