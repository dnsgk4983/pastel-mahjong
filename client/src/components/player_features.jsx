import StarGauge from "./star_gauge";

import HallSelect from "./hall_select";
import "../styles/components/_identity_hall.scss";
import "../styles/components/_title_archive.scss";
import "../styles/components/_title_palette.scss";
import { createPortal } from "react-dom";
import { useEffect, useId, useRef, useState } from "react";
import { UiButton, UiClose } from "./ui_controls";
import { dismiss_popup } from "../services/popup_motion";
import { dialog_backdrop } from "../services/dialog_backdrop";
import { show_toast } from "./toast_host";
import { get_player, request, restore_auth } from "../services/auth";
import { get_settings } from "../services/settings";
import { get_skin_image, refresh_skins } from "../services/skins";
import "../styles/components/_player_features.scss";
import { lobby_characters } from "../config/lobby_characters";
import { ProfileFrame, profile_frame_attributes } from "./profile_frame";
import PlayerTitle, { title_identity } from "./player_title";

const shown_attendance = new Map();

function record_attendance_open(today) {
    const player = get_player();
    const account = player?.id ?? player?.player_id ?? player?.account_id ?? player?.nickname ?? "current";
    const key = `pastel_attendance_seen:${account}`;
    try {
        if (sessionStorage.getItem(key) === today) return false;
    } catch {
        // The in-memory guard still applies if storage is unavailable.
    }
    if (shown_attendance.get(key) === today) return false;
    shown_attendance.set(key, today);
    try {
        sessionStorage.setItem(key, today);
    } catch {
        // Keep the in-memory guard across page transitions.
    }
    return true;
}
function TitlePortrait({ item, class_name, decorative = false }) {
    const portrait = get_skin_image(item?.image_path);
    const frame = portrait ? profile_frame_attributes({ ...item, image: portrait }) : undefined;
    return (
        <span className={class_name} aria-hidden={decorative || undefined} {...frame}>
            {portrait ? <>
                <img src={portrait} alt="" draggable={false} />
                <ProfileFrame kind={frame["data-profile-frame"]} member={frame["data-profile-member"]} />
            </> : <AchievementMedal item={item} />}
        </span>
    );
}

function title_member_name(item) {
    if (!item?.member) return "";
    if (item.member === "huya") return "사키하네 후야";
    return lobby_characters.find((member) => member.id === item.member)?.name || "";
}

function MedalTitle({ item }) {
    if (!item) return "칭호 없음";
    return <PlayerTitle title={item} archive />;
}

function title_condition(item) {
    if (!item) return "—";
    return item.member ? `${title_member_name(item) || item.name} 프로필 보유` : `누적 출석 ${item.days}일`;
}

function AchievementMedal({ item }) {
    const tier = item?.name === "별빛의 동반자" ? 3 : item?.name === "일곱 번의 별빛" ? 2 : 1;
    const uid = useId().replace(/:/g, "");
    const gold = `${uid}_gold`;
    const edge = `${uid}_edge`;
    return (
        <svg className="achievement_medal_art" viewBox="0 0 120 120" width="100%" height="100%" aria-hidden="true" style={{ display: "block", maxWidth: "100%", maxHeight: "100%", opacity: item?.unlocked ? 1 : 0.48 }}>
            <defs>
                <linearGradient id={gold} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#fff9df" />
                    <stop offset=".42" stopColor={tier === 3 ? "#e7efff" : "#ffe09a"} />
                    <stop offset=".68" stopColor={tier === 3 ? "#a5b8df" : "#d49a38"} />
                    <stop offset="1" stopColor="#fff0b6" />
                </linearGradient>
                <linearGradient id={edge} x2="0" y2="1">
                    <stop stopColor="#fff3cb" />
                    <stop offset="1" stopColor="#946027" />
                </linearGradient>
            </defs>
            {tier > 1 && <circle cx="60" cy="60" r="43" fill="none" stroke={`url(#${edge})`} strokeWidth="2" strokeDasharray={tier === 3 ? "3 3" : "none"} />}
            {tier === 3 && <path d="M60 5L115 60L60 115L5 60Z" fill="none" stroke={`url(#${gold})`} strokeWidth="2" />}
            <path d="M60 18Q69 49 102 60Q69 70 60 102Q50 70 18 60Q50 49 60 18Z" fill={`url(#${gold})`} stroke={`url(#${edge})`} strokeWidth="1.5" />
            <path d="M60 18L60 60L18 60Q50 49 60 18Z" fill="#fff" opacity=".42" />
            <path d="M60 102L60 60L102 60Q69 70 60 102Z" fill="#80501f" opacity=".22" />
            <path d="M60 31L60 60L89 60M60 60L60 89M31 60H60" fill="none" stroke="#fff7df" strokeWidth="1" opacity=".8" />
            {tier > 1 && <g fill={`url(#${gold})`}><path d="M23 14L26 23L35 26L26 29L23 38L20 29L11 26L20 23Z" /><path d="M97 82L100 91L109 94L100 97L97 106L94 97L85 94L94 91Z" /></g>}
            {tier === 3 && <g fill="#fff1c2"><circle cx="94" cy="26" r="4" /><circle cx="26" cy="94" r="4" /><circle cx="60" cy="9" r="3" /><circle cx="60" cy="111" r="3" /></g>}
        </svg>
    );
}

function Calendar({ data }) {
    const [year, month] = data.today.split("-").map(Number);
    const offset = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
    const count = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const dates = new Set(data.attendance_dates || []);
    return <><div className="attendance_month"><h3><b>{String(month).padStart(2, "0")}<small>월</small></b><span>{year}</span></h3><span className="attendance_month_total">누적 출석 <strong>{data.attendance_total}일</strong></span></div>
    <div className="attendance_legend" aria-label="출석 표시"><span><b aria-hidden="true">✦</b> 오늘</span><span><b aria-hidden="true">✓</b> 출석 완료</span></div>
    <div className="feature_calendar">
        {"일월화수목금토".split("").map(day => <small key={day}>{day}</small>)}
        {Array.from({ length: offset }, (_, i) => <span key={`empty_${i}`} />)}
        {Array.from({ length: count }, (_, i) => {
            const day = i + 1;
            const date = `${data.today.slice(0, 7)}-${String(day).padStart(2, "0")}`;
            const done = dates.has(date) || data.attendance_day === date;
            const missed = !done && date < data.today;
            return <div key={date} aria-label={day + "일" + (date === data.today ? " 오늘" : "") + (done ? " 출석 완료" : missed ? " 미출석" : "")} className={`feature_day ${done ? "is_done" : ""} ${date === data.today ? "is_today" : ""} ${missed ? "is_missed" : ""}`}>
                <span className="attendance_day_number">{day}</span>
                {(done || date === data.today) && <svg className="attendance_stamp_seal" viewBox="0 0 32 32" aria-hidden="true">
                    <circle cx="16" cy="16" r="13" />
                    {done ? <path d="m11 16 3.3 3.3L21 12.5" /> : <path d="M16 10c1 3 2.5 4.5 6 6-3.5 1.1-5 2.7-6 6-1-3.3-2.5-4.9-6-6 3.5-1.5 5-3 6-6Z" />}
                </svg>}
                
            </div>;
        })}
    </div></>;
}
export default function PlayerFeatures({ mode = "profile", automatic = false, status_open = false, lobby = false, on_status_close, on_status_message, trigger_icon }) {
    const dialog = useRef(null);
    const medal_scroll = useRef(null);
    const status_dialog = useRef(null);
    const title_request = useRef(false);
    const [data, set_data] = useState(null);
    const [message, set_message] = useState("");
    const [busy, set_busy] = useState(false);
    const [tab, set_tab] = useState("all");
    const [selected_id, set_selected_id] = useState(null);
    const [notice, set_notice] = useState("");

    async function run(path, body) {
        set_busy(true);
        set_notice("");
        try {
            const result = await request(path, body);
            set_data(result.features);
            set_message(result.features.status_message || "");
            on_status_message?.(result.features.status_message || "");
            if (path === "features" && body && Object.hasOwn(body, "equipped_title") && (result.features.equipped_title ?? null) === (body.equipped_title ?? null)) {
                window.dispatchEvent(new Event("pastel_title_changed"));
            }
            if (path === "attendance") {
                if (result.claimed) {
                    const streak = Number(result.features.attendance_streak || 0);
                    const reward = streak > 0 && streak % 7 === 0 ? 700 : 200;
                    dialog.current?.close();
                    show_toast(`별빛 ${reward.toLocaleString("ko-KR")} 포인트를 획득했습니다.`);
                }
                await Promise.allSettled([restore_auth(), refresh_skins()]);
            }
        } catch (error) {
            set_notice(error.message);
            if (body && Object.hasOwn(body, "status_message")) {
                show_toast(error.message);
            }
        } finally {
            set_busy(false);
        }
    }
    async function change_title(id) {
        if (busy || title_request.current || id === (data?.equipped_title ?? null)) return;
        title_request.current = true;
        try {
            await run("features", { equipped_title: id });
        } finally {
            title_request.current = false;
        }
    }
    useEffect(() => {
        if (mode === "profile") run("features");
    }, [mode]);
    useEffect(() => {
        if (!automatic || !dialog.current) return;
        let active = true;
        request("features").then(result => {
            if (!active) return;
            set_data(result.features);
            if (result.features.attendance_day !== result.features.today &&
                !dialog.current.open && record_attendance_open(result.features.today)) {
                dialog.current.showModal();
                dialog.current.querySelector(".attendance_header h2")?.focus({ preventScroll: true });
            }
        }).catch(console.error);
        return () => { active = false; };
    }, [automatic]);
    useEffect(() => {
        if (mode === "profile" && status_open && !status_dialog.current.open) {
            status_dialog.current.showModal();
            status_dialog.current.querySelector("h2")?.focus({ preventScroll: true });
            run("features");
        }
    }, [status_open, mode]);
    const streak = Number(data?.attendance_streak || 0);
    const attendance_progress = streak > 0 ? (streak % 7 || 7) : 0;
    const attended_today = !!data?.today && data.attendance_day === data.today;
    const visible_titles = data?.titles?.filter(item => tab === "all" || (tab === "member" ? item.member : !item.member)) || [];
    const selected = visible_titles.find(item => item.id === selected_id) || visible_titles.find(item => item.id === data?.equipped_title) || visible_titles[0];
    const owned_title_count = visible_titles.filter((item) => item.unlocked).length;
    const selected_is_equipped = selected != null && selected.id === data?.equipped_title;
    return (
        <>
            {mode === "profile" && !on_status_message && <div className="player_features_summary"><span>{data?.status_message || "상태 메시지 없음"}</span></div>}
            {(!automatic || lobby) && <UiButton type="button" ui_kind={lobby || trigger_icon ? "compact" : "action"} className={lobby ? "lobby_news_button attendance_header_trigger" : "mypage_profile_action"} onClick={() => { dialog.current.showModal(); dialog.current.querySelector("h2")?.focus({ preventScroll: true }); run("features"); }}>{lobby && <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><rect x="3.5" y="5.5" width="17" height="15" rx="2.5"/><path strokeLinecap="round" strokeLinejoin="round" d="M8 3v5M16 3v5M4 10h16M8.5 15l2.5 2.5 4.5-5"/></svg>}{!lobby && trigger_icon}{mode === "attendance" ? "출석 체크" : "칭호 변경"}{!lobby && !trigger_icon && <span aria-hidden="true">›</span>}</UiButton>}
            {createPortal(<dialog ref={dialog} className={mode === "profile" ? "title_archive" : `player_features_dialog hall_archive_dialog attendance_reward_dialog ui_stage_popup ${get_settings().motion ? "" : "is_motion_disabled"}`} aria-label={mode === "attendance" ? "출석 체크" : "칭호 변경"} onClick={mode === "profile" ? dialog_backdrop(() => dismiss_popup(dialog.current)) : undefined} onCancel={(event) => {
                event.preventDefault();
                dismiss_popup(dialog.current);
            }}>
                {mode === "attendance" ? (
                    <>
                        <header className="hall_archive_head">
                            <h2 tabIndex={-1}>별빛 출석부</h2>
                            <UiClose onClick={() => dismiss_popup(dialog.current)} />
                        </header>
                        {data ? (
                            <div className="hall_attendance_layout">
                                <aside className="hall_attendance_reward" aria-label="출석 보상">
                                    <div className="hall_attendance_today">
                                        <strong>오늘의 출석 보상</strong>
                                    </div>
                                    <div className="hall_attendance_claim">
                                        {attended_today ? (
                                            <div className="hall_attendance_complete" role="status">
                                                <span aria-hidden="true">✓</span> 오늘 출석 완료
                                            </div>
                                        ) : (
                                            <UiButton ui_kind="primary" disabled={busy} onClick={() => run("attendance", {})}>
                                                +200 별빛 받기
                                            </UiButton>
                                        )}
                                        <small>매일 00:00 (KST) 초기화</small>
                                    </div>
                                    <div className="hall_attendance_streak">
                                        <div className="hall_reward_summary">
                                            <span className="hall_reward_caption">7일 연속 출석</span>
                                            <strong>+500 별빛</strong>
                                        </div>
                                        <ol className="attendance_checkpoints" aria-label={`연속 출석 ${attendance_progress} / 7일`}>
                                            {Array.from({ length: 7 }, (_, index) => {
                                                const step = index + 1;
                                                const done = step <= attendance_progress;
                                                const next = !attended_today && (attendance_progress % 7) + 1 === step;
                                                return (
                                                    <li key={step} data-step={done ? "done" : next ? "next" : "pending"} aria-label={step + "일차" + (done ? " 완료" : next ? " 다음 출석" : "")}>
                                                        {done ? "✓" : step}
                                                    </li>
                                                );
                                            })}
                                        </ol>
                                    </div>
                                </aside>
                                <section className="hall_calendar" aria-label="이번 달 출석 달력">
                                    <Calendar data={data} />
                                </section>
                            </div>
                        ) : (
                            <div className="hall_attendance_wait" role="status">
                                <span>{busy ? "출석 정보를 불러오는 중…" : "출석 정보를 불러오지 못했어요."}</span>
                                {busy ? <StarGauge label="출석 정보 로딩" /> : <UiButton ui_kind="action" onClick={() => run("features")}>다시 불러오기</UiButton>}
                            </div>
                        )}
                    </>
                ) : (
                    <>
                        <header className="title_archive_head">
                            <div>
                                <span>플레이어 프로필</span>
                                <h2 tabIndex={-1}>칭호 변경</h2>
                            </div>
                            <UiClose className="title_archive_close" onClick={() => dismiss_popup(dialog.current)} />
                        </header>
                        {data ? <>
                            <section className="title_archive_showcase" aria-label="선택한 칭호">
                                {selected ? <>
                                    <TitlePortrait item={selected} class_name="title_archive_art" />
                                    <div className="title_archive_details" aria-live="polite">
                                        <span className="title_archive_state" data-state={selected_is_equipped ? "equipped" : selected.unlocked ? "owned" : "locked"}>
                                            {selected_is_equipped ? "✓ 장착 중" : selected.unlocked ? "보유" : "미획득"}
                                        </span>
                                        <h3><MedalTitle item={selected} /></h3>
                                        <p>{title_condition(selected)}</p>
                                    </div>
                                    <div className="title_archive_actions">
                                        {selected_is_equipped ? <UiButton ui_kind="action" data-action="remove" disabled={busy} onClick={() => change_title(null)}>칭호 해제</UiButton>
                                            : selected.unlocked && <UiButton ui_kind="primary" data-action="equip" disabled={busy} onClick={() => change_title(selected.id)}>장착하기</UiButton>}
                                    </div>
                                </> : <p role="status">표시할 칭호가 없습니다.</p>}
                                {notice && <p className="title_archive_notice" role="alert">{notice}</p>}
                            </section>
                            <section className="title_archive_catalog" aria-label="칭호 목록">
                                <header className="title_archive_tools">
                                    <h3>칭호 보관함 <small>{owned_title_count} / {visible_titles.length} 보유</small></h3>
                                    <HallSelect className="title_archive_select" label="칭호 종류" options={[["all", "전체"], ["member", "멤버"], ["achievement", "업적"]]} value={tab} on_change={(next) => {
                                        set_tab(next);
                                        set_selected_id(null);
                                        if (medal_scroll.current) medal_scroll.current.scrollTop = 0;
                                    }} />
                                </header>
                                <div className="title_archive_grid" ref={medal_scroll} tabIndex={0} role="region" aria-label="칭호 카드">
                                    {visible_titles.map((item) => {
                                        const is_equipped = item.id === data.equipped_title;
                                        const identity = title_identity(item);
                                        return (
                                            <button type="button" className="title_archive_item" key={item.id} data-title-member={identity.member} style={identity.style} aria-pressed={selected?.id === item.id} onClick={() => set_selected_id(item.id)} onDoubleClick={(event) => {
                                                if (!item.unlocked || is_equipped) return;
                                                event.preventDefault();
                                                change_title(item.id);
                                            }}>
                                                <TitlePortrait item={item} class_name="title_archive_icon" decorative />
                                                <span className="title_archive_item_copy">
                                                    <strong title={title_member_name(item) || item.name}>{title_member_name(item) || item.name}</strong>
                                                    <span data-state={is_equipped ? "equipped" : item.unlocked ? "owned" : "locked"}>{is_equipped ? "✓ 장착 중" : item.unlocked ? "보유" : "미획득"}</span>
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </section>
                        </> : <div className="title_archive_loading" role="status">
                            {busy ? "칭호를 불러오는 중…" : "칭호를 불러오지 못했어요."}
                            {!busy && <UiButton ui_kind="action" onClick={() => run("features")}>다시 불러오기</UiButton>}
                        </div>}
                    </>
                )}
                {notice && (mode === "attendance" ? !(data?.attendance_day === data?.today && data?.today) : !data) && <p role="status">{notice}</p>}
            </dialog>, document.body)}
            {mode === "profile" && <dialog ref={status_dialog} className="hall_archive_dialog hall_status_editor" aria-labelledby="profile_status_title" onClose={on_status_close} onClick={dialog_backdrop()}>
                <header className="profile_status_head">
                    <h2 id="profile_status_title" tabIndex={-1}>상태 메시지 수정</h2>
                    <UiClose onClick={() => status_dialog.current.close()} />
                </header>
                <form className="profile_status_form" onSubmit={(event) => {
                    event.preventDefault();
                    if (!busy && data && message !== (data.status_message || "")) run("features", { status_message: message });
                }}>
                    <div className="profile_status_field">
                        <label htmlFor="profile_status_message">상태 메시지</label>
                        <output htmlFor="profile_status_message">{message.length} / 40</output>
                    </div>
                    <input id="profile_status_message" maxLength={40} value={message} onChange={(event) => set_message(event.target.value)} className="profile_status_input" />
                    {notice && <p role="status">{notice}</p>}
                    <footer>
                        <UiButton ui_kind="primary" type="submit" disabled={busy || !data || message === (data.status_message || "")}>저장</UiButton>
                    </footer>
                </form>
            </dialog>}
        </>
    );
}
