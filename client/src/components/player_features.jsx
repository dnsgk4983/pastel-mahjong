import { createPortal } from "react-dom";
import { useEffect, useId, useRef, useState } from "react";
import { UiButton } from "./ui_controls";
import { dialog_backdrop } from "../services/dialog_backdrop";
import { show_toast } from "./toast_host";
import { get_token, request, restore_auth } from "../services/auth";
import { get_skin_image, refresh_skins } from "../services/skins";
import "../styles/components/_player_features.scss";

const shown_sessions = new Set();
const palettes = { yuni: "#aaa6df", huya: "#9564b7", hina: "#a75d70", mashiro: "#858b9c", lize: "#ad4c60", tabi: "#79b1d6", shibuki: "#ad88cf", rin: "#7299dc", nana: "#c76e91", riko: "#83bda4", toa: "#a477e8", rang: "#c6a36a", hiyori: "#d99ab9", mary: "#c9a78c" };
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
    return <><div className="attendance_month"><h3>{year}. {String(month).padStart(2, "0")}</h3><span>누적 출석 {data.attendance_total}일</span></div><div className="feature_calendar">
        {"일월화수목금토".split("").map(day => <small key={day}>{day}</small>)}
        {Array.from({ length: offset }, (_, i) => <span key={`empty_${i}`} />)}
        {Array.from({ length: count }, (_, i) => {
            const day = i + 1;
            const date = `${data.today.slice(0, 7)}-${String(day).padStart(2, "0")}`;
            const done = dates.has(date) || data.attendance_day === date;
            const missed = !done && date < data.today;
            return <div key={date} className={`feature_day ${done ? "is_done" : ""} ${date === data.today ? "is_today" : ""} ${missed ? "is_missed" : ""}`}>
                <small>{day}{date === data.today && <span className="attendance_today_label"> 오늘</span>}</small>
                <strong aria-hidden="true">{done ? "✓" : missed ? "−" : "✦"}</strong>
                <small>{done ? "완료" : missed ? "미출석" : "200"}</small>
            </div>;
        })}
    </div></>;
}
export default function PlayerFeatures({ mode = "profile", automatic = false, status_open = false, lobby = false, on_status_close }) {
    const dialog = useRef(null);
    const status_dialog = useRef(null);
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
            if (path === "features" && body && Object.hasOwn(body, "equipped_title")) window.dispatchEvent(new Event("pastel_title_changed"));
            set_message(result.features.status_message);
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
        } finally {
            set_busy(false);
        }
    }
    useEffect(() => {
        if (mode === "profile") run("features");
    }, [mode]);
    useEffect(() => {
        if (!automatic || !dialog.current || shown_sessions.has(get_token())) return;
        let active = true;
        request("features").then(result => {
            if (!active) return;
            set_data(result.features);
            if (result.features.attendance_day !== result.features.today && !dialog.current.open) {
                shown_sessions.add(get_token());
                dialog.current.showModal();
            }
        }).catch(console.error);
        return () => { active = false; };
    }, [automatic]);
    useEffect(() => {
        if (mode === "profile" && status_open && !status_dialog.current.open) {
            status_dialog.current.showModal();
            run("features");
        }
    }, [status_open, mode]);
    const title = data?.titles.find(item => item.id === data.equipped_title)?.name;
    const visible_titles = data?.titles.filter(item => tab === "all" || (tab === "member" ? item.member : !item.member)) || [];
    const selected = visible_titles.find(item => item.id === selected_id) || visible_titles.find(item => item.id === data?.equipped_title) || visible_titles[0];
    return (
        <>
            {mode === "profile" && <div className="player_features_summary"><small>상태 메시지</small><span>{data?.status_message || "상태 메시지 없음"}</span></div>}
            {(!automatic || lobby) && <UiButton type="button" ui_kind={lobby ? "surface" : "action"} className={lobby ? "lobby_news_button attendance_header_trigger" : "mypage_profile_action"} onClick={() => { dialog.current.showModal(); run("features"); }}>{lobby && <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><rect x="3.5" y="5.5" width="17" height="15" rx="2.5"/><path strokeLinecap="round" strokeLinejoin="round" d="M8 3v5M16 3v5M4 10h16M8.5 15l2.5 2.5 4.5-5"/></svg>}{mode === "attendance" ? "출석 체크" : "칭호 변경"}{!lobby && <span aria-hidden="true">›</span>}</UiButton>}
            {createPortal(<dialog ref={dialog} className={`player_features_dialog ${mode === "profile" ? "medal_collection_dialog" : "attendance_reward_dialog"}`} aria-label={mode === "attendance" ? "출석 체크" : "칭호 변경"}>
                {mode === "attendance" ? <header className="attendance_header">
                    <div><small>MONTHLY REWARDS</small><h2>별빛 출석부</h2></div>
                    <button type="button" className="feature_dismiss" aria-label="닫기" onClick={() => dialog.current.close()}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6L18 18M18 6L6 18" /></svg></button>
                </header> : <header className="medal_header"><div><small>MEDAL COLLECTION</small><h2>칭호 변경</h2></div><button type="button" className="feature_dismiss" aria-label="닫기" onClick={() => dialog.current.close()}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6L18 18M18 6L6 18"/></svg></button></header>}
                {data && (mode === "attendance" ? <>
                    <div className="attendance_bonus">
                        <div className="attendance_bonus_icon" aria-hidden="true">✦</div>
                        <div><small>7일 연속 출석 특별 보상</small><strong>+500 별빛</strong></div>
                        <b>{Number(data.attendance_streak || 0) % 7 || (Number(data.attendance_streak || 0) > 0 ? 7 : 0)} / 7</b>
                        <progress max={7} value={Number(data.attendance_streak || 0) % 7 || (Number(data.attendance_streak || 0) > 0 ? 7 : 0)} aria-label="연속 출석 진행도" />
                    </div>
                    <Calendar data={data} />
                    <button type="button" className="attendance_claim" disabled={busy || data.attendance_day === data.today} onClick={() => run("attendance", {})}>{data.attendance_day === data.today ? "✓ 오늘 출석 완료" : "✦ 오늘의 별빛 200 받기"}</button>
                    <small className="attendance_reset">매일 00:00 (KST) 출석 초기화</small>
                </> : <>
                    <div className="medal_collection_layout">
                        <aside className="medal_preview" style={{ "--medal_color": palettes[selected?.member] || "#b5a16b" }}>
                            <small>SELECTED MEDAL</small>
                            {selected?.image_path ? <img className={selected.unlocked ? "" : "is_locked"} src={get_skin_image(selected.image_path)} alt="" /> : <div className="medal_preview_symbol"><AchievementMedal item={selected} /></div>}
                            <h3>{selected?.name || "칭호 없음"}</h3>
                            <p>{selected?.member ? "멤버 프로필 획득" : selected ? `누적 출석 ${selected.days}일` : ""}</p>
                            <span className="medal_preview_state">{selected?.unlocked ? (data.equipped_title === selected.id ? "장착 중" : "보유") : "미획득"}</span>
                            <div className="medal_actions"><button type="button" className="medal_equip" disabled={busy || !selected?.unlocked || data.equipped_title === selected?.id} onClick={() => run("features", { equipped_title: selected.id })}>{data.equipped_title === selected?.id ? "장착 중" : "장착하기"}</button>
                            <button type="button" className="medal_unequip" disabled={busy || !data.equipped_title} onClick={() => run("features", { equipped_title: null })}>칭호 해제</button></div>
                        </aside>
                        <section className="medal_catalog">
                            <nav className="feature_tabs">{[["all", "전체"], ["member", "멤버"], ["achievement", "업적"]].map(([id, label]) => <button key={id} type="button" aria-pressed={tab === id} onClick={() => { set_tab(id); set_selected_id(null); }}>{label}</button>)}</nav>
                            <small className="medal_count">{visible_titles.filter(item => item.unlocked).length} / {visible_titles.length} 보유</small>
                            <div className="feature_medals">{visible_titles.map(item => <button type="button" key={item.id} className={`feature_medal ${item.unlocked ? "" : "is_locked"}`} style={{ "--medal_color": palettes[item.member] || "#b5a16b" }} aria-pressed={selected?.id === item.id} onClick={() => set_selected_id(item.id)}>
                                {item.image_path ? <img src={get_skin_image(item.image_path)} alt="" /> : <strong className="feature_medal_symbol" style={{ width: 58, height: 58, display: "grid", placeItems: "center" }}><AchievementMedal item={item} /></strong>}
                                <strong>{item.name}</strong>{data.equipped_title === item.id && <span className="medal_equipped_mark" aria-hidden="true">✓</span>}
                                <small>{item.unlocked ? (data.equipped_title === item.id ? "장착 중" : "보유") : "미획득"}</small>
                            </button>)}</div>
                        </section>
                    </div>
                </>)}
                {notice && !(mode === "attendance" && data?.attendance_day === data?.today && data?.today) && <p role="status">{notice}</p>}
            </dialog>, document.body)}
            {mode === "profile" && <dialog ref={status_dialog} className="game_dialog battle_popup profile_status_dialog" aria-labelledby="profile_status_title" onClose={on_status_close} onClick={dialog_backdrop()}>
                <h2 id="profile_status_title">상태 메시지 수정</h2>
                <p><label htmlFor="profile_status_message">상태 메시지 (40자)</label></p>
                <input id="profile_status_message" maxLength={40} value={message} onChange={event => set_message(event.target.value)} style={{ width: "100%", boxSizing: "border-box", minHeight: 44, padding: "10px 12px", border: "1px solid var(--ui_border)", borderRadius: 8, background: "var(--ui_field)", color: "var(--ui_text)" }} />
                {notice && <p role="status">{notice}</p>}
                <div className="game_dialog_actions">
                    <UiButton ui_kind="action" type="button" onClick={() => status_dialog.current.close()}>닫기</UiButton>
                    <UiButton ui_kind="action" type="button" className="ui_primary_action" disabled={busy || !data} onClick={() => run("features", { status_message: message })}>저장</UiButton>
                </div>
            </dialog>}
        </>
    );
}
