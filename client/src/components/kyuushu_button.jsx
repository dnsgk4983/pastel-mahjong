import { useRef } from "react";
import { UiButton } from "./ui_controls";
import { dialog_backdrop } from "../services/dialog_backdrop";
import "../styles/components/_kyuushu_button.scss";

export default function KyuushuButton({ actions, on_select }) {
    const dialog_ref = useRef(null);
    const trigger_ref = useRef(null);
    const heading_ref = useRef(null);
    const candidates = actions.kyuushu_kyuuhai || [];

    if (!candidates.length) {
        return null;
    }

    return (
        <>
            <UiButton
                ui_kind="surface"
                ref={trigger_ref}
                className="game_action_button kyuushu_button"
                onClick={() => {
                    dialog_ref.current.showModal();
                    heading_ref.current?.focus({ preventScroll: true });
                }}
            >
                구종구패
            </UiButton>
            <dialog
                className="game_dialog"
                ref={dialog_ref}
                aria-label="구종구패 확인"
                onClose={() => trigger_ref.current?.focus({ preventScroll: true })}
                onClick={dialog_backdrop()}
            >
                <h2 ref={heading_ref} tabIndex={-1}>구종구패</h2>
                <p>구종구패로 이번 국을 유국 처리하시겠습니까?</p>
                <div className="game_dialog_actions">
                    <UiButton onClick={() => dialog_ref.current.close()}>취소</UiButton>
                    <UiButton className="danger_action" onClick={() => {
                        dialog_ref.current.close();
                        on_select("kyuushu_kyuuhai");
                    }}>유국 처리</UiButton>
                </div>
            </dialog>
        </>
    );
}
