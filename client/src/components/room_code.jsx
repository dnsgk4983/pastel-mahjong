import { UiButton } from "./ui_controls";
import { show_toast } from "../components/toast_host";
import { useState } from "react";

import "../styles/components/_room_code.scss";

export default function RoomCode({ room_id }) {
    const [is_visible, set_is_visible] = useState(false);

    function toggle_visibility() {
        set_is_visible((previous) => !previous);
    }

    async function copy_room_code() {
        if (!room_id) return;
        try {
            await navigator.clipboard.writeText(room_id);

            show_toast("방 코드 복사 완료");
        } catch {
            show_toast("방 코드 복사 실패", "error");
        }
    }

    return (
        <div className="room_code_display">
            <span className="room_code_display_label">
                방 코드
            </span>

            <strong className="room_code_display_value">
                {is_visible ? (room_id || "확인 중") : "●●●●●●"}
            </strong>

            <UiButton ui_kind="icon"
                type="button"
                className="room_code_display_toggle"
                onClick={toggle_visibility}
                aria-label={
                    is_visible
                        ? "방 코드 숨기기"
                        : "방 코드 표시"
                }
                aria-pressed={is_visible}
            >
                <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                >
                    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />

                    <circle
                        cx="12"
                        cy="12"
                        r="3"
                    />

                    {!is_visible && (
                        <path d="M3 3l18 18" />
                    )}
                </svg>
            </UiButton>

            <UiButton ui_kind="compact"
                type="button"
                className="room_code_display_copy"
                onClick={copy_room_code}
                disabled={!room_id}
                aria-live="polite"
            >
                복사
            </UiButton>
        </div>
    );
}