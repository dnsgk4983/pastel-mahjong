import {
    useEffect
} from "react";

const auto_discard_delay = 800;

export default function use_riichi_auto_discard({
    game,
    actions,
    discard_tile,
    selected_action,
    is_riichi_selecting
}) {
    useEffect(
        () => {
            const player = game.players[0];

            if (
                game.status !== "playing" ||
                game.turn_phase !== "discard" ||
                game.current_player_index !== 0 ||
                !player?.is_riichi ||
                !player.drawn_tile ||
                selected_action ||
                is_riichi_selecting
            ) {
                return;
            }

            const can_tsumo =
                (actions.tsumo || []).length > 0;

            const can_ankan =
                (actions.ankan || []).length > 0;

            if (
                can_tsumo ||
                can_ankan
            ) {
                return;
            }

            const tile_id =
                player.drawn_tile.id;

            const timer = window.setTimeout(
                () => {
                    discard_tile(tile_id);
                },
                auto_discard_delay
            );

            return () => {
                window.clearTimeout(timer);
            };
        },
        [
            game,
            actions,
            discard_tile,
            selected_action,
            is_riichi_selecting
        ]
    );
}