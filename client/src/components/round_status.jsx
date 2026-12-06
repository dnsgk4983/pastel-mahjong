import {
    get_game_mode,
    is_all_last,
    is_extension_round,
    is_extension_final_round
} from "../services/game_round";

import "../styles/components/_round_status.scss";

export default function RoundStatus({
    game
}) {
    const game_mode = get_game_mode(game);

    const is_extension = is_extension_round(game);

    const is_final = is_all_last(game);

    const is_extension_final =
        is_extension_final_round(game);

    const mode_name =
        game_mode === "tonpuu"
            ? "동풍전"
            : "반장전";

    let status_name = "정규 대국";

    let status_class = "is_normal";

    if (is_extension) {
        status_name =
            game_mode === "tonpuu"
                ? "남입"
                : "서입";

        status_class = "is_extension";

        if (is_extension_final) {
            status_name += " · 최종국";
        }
    } else if (is_final) {
        status_name = "오라스";

        status_class = "is_all_last";
    }

    return (
        <div className="round_status">
            {game.round_wind && <span className="arena_seat_wind round_status_wind" data-wind={game.round_wind}
                aria-label={({"east":"동장","south":"남장","west":"서장","north":"북장"})[game.round_wind]}>
                {({"east":"동","south":"남","west":"서","north":"북"})[game.round_wind]}
            </span>}
            <span className="round_status_mode">
                {mode_name}
            </span>

            <strong
                className={`round_status_label ${status_class}`}
            >
                {status_name}
            </strong>
        </div>
    );
}