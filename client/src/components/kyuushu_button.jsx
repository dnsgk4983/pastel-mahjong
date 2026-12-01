import { UiButton } from "./ui_controls";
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
        <UiButton ui_kind="surface"
            type="button"
            className="game_action_button kyuushu_button"
            onClick={() => {
                if (window.confirm("구종구패로 이번 국을 유국 처리하시겠습니까?")) {
                    on_select("kyuushu_kyuuhai");
                }
            }}
        >
            구종구패
        </UiButton>
    );
}