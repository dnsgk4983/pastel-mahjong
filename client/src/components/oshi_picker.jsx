import { UiButton, UiClose } from "./ui_controls";

import { ProfileFrame, profile_frame_attributes } from "./profile_frame";
import HallSelect from "./hall_select";
import { get_member_profile, resolve_profile_member } from "../services/skins";
import { dismiss_popup } from "../services/popup_motion";
import { dialog_backdrop } from "../services/dialog_backdrop";
import { show_toast } from "../components/toast_host";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "../styles/components/_identity_hall.scss";
import { get_oshi_members, select_oshi, get_player } from "../services/auth";

function display_member_name(member) {
    return member ? resolve_profile_member(member.id, member.name)?.name ?? member.name : undefined;
}

export default function OshiPicker({ on_close, allow_cancel = false }) {
    const dialog_ref = useRef(null);
    const confirm_ref = useRef(null);
    const saving_ref = useRef(false);
    const [policy, set_policy] = useState(null);
    const [confirmation, set_confirmation] = useState(null);
    const [confirm_error, set_confirm_error] = useState("");
    const can_cancel = allow_cancel || get_player()?.oshi_selected_at != null;
    const [members, set_members] = useState([]);
    const [saved_selection] = useState(get_player()?.oshi_id ?? null);
    const [selected, set_selected] = useState(saved_selection);
    const [group_index, set_group_index] = useState(null);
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
            const { members: result, oshi_policy } = await get_oshi_members();
            if (request_id !== request_ref.current) {
                return;
            }
            if (!Array.isArray(result) || !result.length) {
                throw new Error("선택 가능한 멤버가 없습니다.");
            }
            set_members(result);
            set_policy(oshi_policy ?? null);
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

    async function close_picker() {
        if (await dismiss_popup(dialog_ref.current)) on_close();
    }

    useEffect(() => {
        if (confirmation && !confirm_ref.current.open) confirm_ref.current.showModal();
    }, [confirmation]);

    function request_change(target) {
        if (!ready || saving_ref.current || confirmation) return;
        if (target === saved_selection && get_player()?.oshi_selected_at) {
            if (!allow_cancel) return;
            if (target === selected) close_picker();
            return;
        }
        set_selected(target);
        set_confirm_error("");
        set_confirmation({ target });
    }

    async function close_confirmation() {
        if (await dismiss_popup(confirm_ref.current)) set_confirmation(null);
    }

    const locked_until = Date.parse(policy?.available_at);
    const is_locked = locked_until > Date.now();
    const confirmed_member = confirmation && members.find((member) => member.id === confirmation.target);

    async function save_selection() {
        if (!confirmation || saving_ref.current || is_locked || !policy?.cooldown_hours) return;
        saving_ref.current = true;
        set_busy(true);
        set_confirm_error("");
        try {
            await select_oshi(confirmation.target, confirmed_member);
            await close_confirmation();
            await close_picker();
            const name = display_member_name(confirmed_member);
            show_toast(name ? `오시 변경 · ${name}` : "오시 선택 해제");
        } catch (error) {
            if (error.oshi_policy) set_policy(error.oshi_policy);
            set_confirm_error(error.message);
        } finally {
            saving_ref.current = false;
            set_busy(false);
        }
    }

    const group_options = Array.from(
        new Map(members.filter((member) => member.generation != null).map((member) => [
            Number(member.generation),
            member.group_name || `${member.generation}기`
        ])).entries()
    ).sort(([left], [right]) => left - right);
    const saved_member = members.find((member) => member.id === saved_selection);
    const candidate = members.find((member) => member.id === selected);
    const viewed_group = group_index ?? (saved_member ? Number(saved_member.generation) : group_options[0]?.[0]);
    const visible_members = members.filter((member) => Number(member.generation) === viewed_group);
    const changed = selected !== saved_selection;
    const viewed_group_name = group_options.find(([group]) => group === viewed_group)?.[1];

    return createPortal(
        <>
        <dialog className="oshi_picker hall_archive_dialog hall_identity_dialog hall_oshi_stage" ref={dialog_ref} onClick={dialog_backdrop(() => { if (can_cancel && !busy) close_picker(); })} onCancel={(event) => {
            event.preventDefault();
            if (can_cancel && !busy) close_picker();
        }} aria-labelledby="oshi_title">
            <header className="identity_hall_header">
                <div className="identity_hall_heading">
                    <h2 id="oshi_title" tabIndex={-1} autoFocus>오시 선택</h2>
                    <p>오시 마크는 닉네임에 표시돼요. 장착한 프로필 스킨은 그대로 유지돼요.</p>
                </div>
                {ready && (
                    <HallSelect className="identity_hall_select" label="멤버 기수" options={group_options} value={viewed_group} disabled={busy} on_change={set_group_index} />
                )}
                {can_cancel && <UiClose className="identity_hall_close" disabled={busy} onClick={close_picker} />}
            </header>

            <section key={viewed_group} className="identity_oshi_repertory" aria-label={viewed_group_name || "멤버 무대"}>
                {loading && <p role="status">멤버 목록을 불러오는 중입니다.</p>}
                {!loading && !ready && (
                    <div className="identity_oshi_empty">
                        <p role="status">{notice || "멤버 목록을 불러오지 못했습니다."}</p>
                        <UiButton ui_kind="action" onClick={load_members}>다시 불러오기</UiButton>
                    </div>
                )}
                {ready && visible_members.length > 0 && (
                    <ul className="identity_oshi_roster">
                        {visible_members.map((member) => {
                            const portrait = get_member_profile(resolve_profile_member(member.id, member.name));
                            const portrait_frame = profile_frame_attributes(portrait);
                            const name = display_member_name(member);
                            return (
                                <li key={member.id}>
                                    <button className="identity_hall_choice identity_oshi_member" type="button" aria-pressed={selected === member.id} disabled={busy} onClick={() => set_selected(member.id)} onDoubleClick={() => request_change(member.id)}>
                                        <span className="identity_oshi_emblem" {...portrait_frame} aria-hidden="true">
                                            {portrait?.image ? <img src={portrait.image} alt="" draggable={false} /> : member.oshi_mark}
                                            <ProfileFrame kind={portrait_frame["data-profile-frame"]} member={portrait_frame["data-profile-member"]} />
                                        </span>
                                        <strong title={name}>{name}</strong>
                                        <span className="identity_oshi_mark" aria-hidden="true">선택됨</span>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </section>

            {ready && notice && <p className="identity_hall_notice" role="alert">{notice}</p>}
            <footer className="identity_oshi_footer">
                <dl className="identity_oshi_summary" aria-live="polite">
                    <div>
                        <dt>현재 선택</dt>
                        <dd title={display_member_name(saved_member)}>{display_member_name(saved_member) || "선택 없음"}</dd>
                    </div>
                    {changed && (
                        <div>
                            <dt>변경할 오시</dt>
                            <dd title={display_member_name(candidate)}>{display_member_name(candidate) || "선택 안 함"}</dd>
                        </div>
                    )}
                </dl>
                <div className="identity_hall_actions">
                    {ready && <UiButton ui_kind="action" data-action="clear" disabled={busy} onClick={() => set_selected(null)}>선택 안 함</UiButton>}
                    {can_cancel && <UiButton className="identity_oshi_cancel" disabled={busy} onClick={close_picker}>취소</UiButton>}
                    <UiButton ui_kind="primary" disabled={!ready || busy} onClick={() => request_change(selected)}>선택 완료</UiButton>
                </div>
            </footer>
        </dialog>
        <dialog ref={confirm_ref} className="oshi_change_confirm" aria-labelledby="oshi_change_title" aria-describedby="oshi_change_desc"
            onClick={dialog_backdrop(() => { if (!busy) close_confirmation(); })}
            onCancel={(event) => {
                event.preventDefault();
                if (!busy) close_confirmation();
            }}>
            {confirmation && <>
                <h2 id="oshi_change_title">{is_locked ? "아직 오시를 변경할 수 없어요" : "오시를 변경할까요?"}</h2>
                <p id="oshi_change_desc">
                    {is_locked ? <>
                        <strong>{new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", dateStyle: "medium", timeStyle: "short" }).format(locked_until)}</strong>
                        {" (한국 시간)부터 다시 변경할 수 있어요."}
                    </> : !policy?.cooldown_hours ? "변경 제한 정보를 불러오지 못했어요. 창을 닫고 다시 시도해 주세요." : <>
                        {confirmed_member ? <strong>{display_member_name(confirmed_member)}(으)로 변경해요.</strong> : <strong>오시를 선택하지 않은 상태로 저장해요.</strong>}
                        <span>저장 후 {policy.cooldown_hours}시간 동안 다시 변경할 수 없어요.</span>
                    </>}
                </p>
                {confirm_error && <p role="alert">{confirm_error}</p>}
                <div className="oshi_change_actions">
                    <UiButton autoFocus disabled={busy} onClick={close_confirmation}>{is_locked || !policy?.cooldown_hours ? "확인" : "취소"}</UiButton>
                    {!is_locked && !!policy?.cooldown_hours && <UiButton ui_kind="primary" disabled={busy} onClick={save_selection}>{busy ? "저장 중…" : "변경하기"}</UiButton>}
                </div>
            </>}
        </dialog>
        </>, document.body
    );
}
