import "../styles/components/_kyuushu_button.scss";

export default function KyuushuButton({
    actions,
    on_select
}) {
    const candidates =
        actions.kyuushu_kyuuhai || [];

    if (candidates.length === 0) {
        return null;
    }

    return (
        <button
            type="button"
            className="game_action_button kyuushu_button"
            onClick={() => on_select("kyuushu_kyuuhai")}
        >
            구종구패
        </button>
    );
}