import { useEffect, useRef, useState } from "react";

export default function use_turn_timer({
    is_my_turn,
    turn_id,
    round_id,
    on_timeout
}) {
    const [basic_time, set_basic_time] = useState(5);
    const [extra_time, set_extra_time] = useState(15);

    const extra_time_ref = useRef(15000);
    const timeout_ref = useRef(on_timeout);

    useEffect(() => {
        timeout_ref.current = on_timeout;
    }, [on_timeout]);

    useEffect(() => {
        extra_time_ref.current = 15000;

        set_basic_time(5);
        set_extra_time(15);
    }, [round_id]);

    useEffect(() => {
        if (!is_my_turn) {
            return;
        }

        const started_at = performance.now();
        const initial_extra_time = extra_time_ref.current;

        let expired = false;

        set_basic_time(5);

        const update_timer = () => {
            const elapsed = performance.now() - started_at;

            const remaining_basic = Math.max(
                0,
                5000 - elapsed
            );

            const used_extra = Math.max(
                0,
                elapsed - 5000
            );

            const remaining_extra = Math.max(
                0,
                initial_extra_time - used_extra
            );

            extra_time_ref.current = remaining_extra;

            set_basic_time(
                Math.ceil(remaining_basic / 1000)
            );

            set_extra_time(
                Math.ceil(remaining_extra / 1000)
            );

            if (
                remaining_basic === 0 &&
                remaining_extra === 0 &&
                !expired
            ) {
                expired = true;

                clearInterval(timer);

                timeout_ref.current?.();
            }
        };

        const timer = setInterval(update_timer, 100);

        return () => {
            clearInterval(timer);
        };
    }, [is_my_turn, turn_id, round_id]);

    return {
        basic_time,
        extra_time,
        is_extra_time: basic_time === 0,
        is_warning:
            basic_time === 0 &&
            extra_time <= 3
    };
}