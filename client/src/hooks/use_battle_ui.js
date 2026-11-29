import { useCallback, useState } from "react";

import use_turn_timer from "./use_turn_timer";
import use_ai_turn from "./use_ai_turn";

export default function use_battle_ui({
    players = [],
    my_player_id,
    current_player_id,
    round_id,
    turn_id,
    phase,
    is_practice = false,
    is_finished = false,
    on_auto_discard,
    on_ai_draw,
    on_ai_discard,
    on_ai_reaction,
    on_error
}) {
    const [
        selected_player_id,
        set_selected_player_id
    ] = useState(null);

    const current_player = players.find(
        (player) => player.id === current_player_id
    );

    const selected_player = players.find(
        (player) => player.id === selected_player_id
    ) ?? null;

    const is_my_turn =
        !is_finished &&
        current_player_id === my_player_id;

    const is_ai_turn =
        !is_finished &&
        Boolean(current_player?.is_ai);

    const can_discard =
        is_my_turn &&
        phase === "discard";

    const open_profile = useCallback((player_id) => {
        set_selected_player_id(player_id);
    }, []);

    const close_profile = useCallback(() => {
        set_selected_player_id(null);
    }, []);

    const handle_timeout = useCallback(() => {
        if (!can_discard) {
            return;
        }

        on_auto_discard?.({
            round_id,
            turn_id
        });
    }, [
        can_discard,
        round_id,
        turn_id,
        on_auto_discard
    ]);

    const timer = use_turn_timer({
        is_my_turn: is_practice && can_discard,
        round_id,
        turn_id,
        on_timeout: handle_timeout
    });

    use_ai_turn({
        enabled: is_practice && !is_finished,
        is_ai_turn,
        round_id,
        turn_id,
        phase,
        on_draw: on_ai_draw,
        on_discard: on_ai_discard,
        on_reaction: on_ai_reaction,
        on_error
    });

    const get_player_class = (player_id) => {
        const class_names = [
            "battle_player"
        ];

        if (
            !is_finished &&
            player_id === current_player_id
        ) {
            class_names.push("is_active");
        } else {
            class_names.push("is_waiting");
        }

        if (player_id === my_player_id) {
            class_names.push("is_self");
        }

        return class_names.join(" ");
    };

    return {
        timer,
        current_player,
        selected_player,
        is_my_turn,
        is_ai_turn,
        can_discard,
        open_profile,
        close_profile,
        get_player_class
    };
}