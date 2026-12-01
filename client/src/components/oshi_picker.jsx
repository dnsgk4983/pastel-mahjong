import { UiButton } from "./ui_controls";
import { dialog_backdrop } from "../services/dialog_backdrop";
import { show_toast } from "../components/toast_host";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "../styles/components/_oshi_picker.scss";
import { get_oshi_members, select_oshi, get_player } from "../services/auth";

export default function OshiPicker({ on_close, allow_cancel = false }) {
    const dialog_ref = useRef(null);
    const can_cancel = allow_cancel || get_player()?.oshi_selected_at != null;
    const [members, set_members] = useState([]);
    const [selected, set_selected] = useState(get_player()?.oshi_id ?? null);
    const [ready, set_ready] = useState(false);
    const [loading, set_loading] = useState(true);
    const request_ref = useRef(0);
    const [busy, set_busy] = useState(false);
    const [notice, set_notice] = useState("");

    async function load_members() {
        const request_id = ++request_ref.current;
        set_loading(true);
        set_ready(false);
        set_notice("");
        try {
            const result = await get_oshi_members();
            if (request_id !== request_ref.current) {
                return;
            }
            if (!Array.isArray(result) || !result.length) {
                throw new Error("선택 가능한 멤버가 없습니다.");
            }
            set_members(result);
            set_ready(true);
        } catch (error) {
            if (request_id === request_ref.current) {
                set_notice(error.message || "멤버 목록을 불러오지 못했습니다.");
            }
        } finally {
            if (request_id === request_ref.current) {
                set_loading(false);
            }
        }
    }

    useEffect(() => {
        const dialog = dialog_ref.current;
        dialog.showModal();
        load_members();
        return () => {
            request_ref.current++;
            dialog.close();
        };
    }, []);

    async function save_selection() {
        set_busy(true);
        set_notice("");
        try {
            await select_oshi(selected, members.find((member) => member.id === selected));
            on_close();
            show_toast("오시 선택 완료");
        } catch (error) {
            set_notice(error.message);
        } finally {
            set_busy(false);
        }
    }

    return createPortal(
        <dialog className="oshi_v41_picker" data-ui-version="41" ref={dialog_ref} onClick={dialog_backdrop(() => { if (can_cancel && !busy) on_close(); })} onCancel={(event) => {
            event.preventDefault();
            if (can_cancel && !busy) on_close();
        }} aria-labelledby="oshi_title">
            <header className="oshi_v41_header">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <h2 id="oshi_title">당신의 오시를 선택해주세요!</h2>
                    {can_cancel && (
                        <UiButton ui_kind="icon" type="button" disabled={busy} onClick={on_close} aria-label="닫기">×</UiButton>
                    )}
                </div>
            <p>닉네임 위에 오시마크가 표시됩니다.</p>
            </header>
            <div className="oshi_v41_scroll">
            {loading && <div className="oshi_v41_load_state" role="status">멤버 목록을 불러오는 중입니다.</div>}
            {!loading && !ready && (
                <div className="oshi_v41_load_state">
                    <p>{notice || "멤버 목록을 불러오지 못했습니다."}</p>
                    <UiButton ui_kind="action" type="button" onClick={load_members}>다시 불러오기</UiButton>
                </div>
            )}
            {ready && !loading && [1, 2, 3, 4].map((generation) => {
                const group = members.filter((member) => member.generation === generation);
                if (!group.length) {
                    return null;
                }
                return (
                    <section key={generation}>
                        <h3>{generation}기 {group[0].group_name}</h3>
                        <div className="oshi_v41_grid">
                            {group.map((member) => (
                                <div className="oshi_v41_member" key={member.id}>
                                    <UiButton ui_kind="selection" type="button" disabled={busy} aria-pressed={selected === member.id} onClick={() => set_selected(member.id)}>
                                        <span className="oshi_v41_mark">{member.oshi_mark}</span>
                                        <span>{member.name}</span>
                                    </UiButton>
                                </div>
                            ))}
                        </div>
                    </section>
                );
            })}
            {ready && !loading && <UiButton ui_kind="selection" className="oshi_v41_none" type="button" disabled={busy || !ready} aria-pressed={selected === null} onClick={() => set_selected(null)}>선택하지 않기</UiButton>}
            </div>
            <p className="oshi_v41_notice" role="status">{ready ? notice : ""}</p>
            <div className="oshi_v41_actions">
                {can_cancel && <UiButton ui_kind="action" type="button" disabled={busy} onClick={on_close}>취소</UiButton>}
                <UiButton ui_kind="action" className="ui_primary_action" type="button" disabled={!ready || busy} onClick={save_selection}>{busy ? "저장 중..." : "선택 완료"}</UiButton>
            </div>
        </dialog>,
        document.body
    );
}
