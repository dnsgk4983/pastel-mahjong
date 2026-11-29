import { useEffect, useRef } from "react";

export default function use_ai_turn({
    enabled = true,
    is_ai_turn,
    turn_id,
    round_id,
    phase,
    on_draw,
    on_discard,
    on_reaction,
    on_error
}) {
    const actions_ref = useRef({});
    const executed_ref = useRef(null);

    useEffect(() => {
        actions_ref.current = {
            on_draw,
            on_discard,
            on_reaction,
            on_error
        };
    }, [
        on_draw,
        on_discard,
        on_reaction,
        on_error
    ]);

    useEffect(() => {
        if (!enabled || !is_ai_turn) {
            return;
        }

        const action_map = {
            draw: {
                delay: 250,
                callback: "on_draw"
            },
            discard: {
                delay: 450,
                callback: "on_discard"
            },
            reaction: {
                delay: 300,
                callback: "on_reaction"
            }
        };

        const action = action_map[phase];

        if (!action) {
            return;
        }

        const action_key = JSON.stringify([
            round_id,
            turn_id,
            phase
        ]);

        if (executed_ref.current === action_key) {
            return;
        }

        const controller = new AbortController();

        const execute_action = async () => {
            if (controller.signal.aborted) {
                return;
            }

            if (executed_ref.current === action_key) {
                return;
            }

            const callback =
                actions_ref.current[action.callback];

            if (typeof callback !== "function") {
                return;
            }

            executed_ref.current = action_key;

            try {
                await callback({
                    round_id,
                    turn_id,
                    phase,
                    signal: controller.signal
                });
            } catch (error) {
                if (!controller.signal.aborted) {
                    actions_ref.current.on_error?.(error);
                }
            }
        };

        const timer = setTimeout(
            execute_action,
            action.delay
        );

        return () => {
            clearTimeout(timer);

            controller.abort();
        };
    }, [
        enabled,
        is_ai_turn,
        turn_id,
        round_id,
        phase
    ]);
}