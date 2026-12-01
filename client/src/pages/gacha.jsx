import { UiButton } from "../components/ui_controls";
import FallingStars from "../components/falling_stars";
import { UiTab, UiArrow } from "../components/ui_controls";
import { get_settings } from "../services/settings";
import { dialog_backdrop } from "../services/dialog_backdrop";
import { show_toast } from "../components/toast_host";
import { createPortal } from "react-dom";
import Entry from "./entry";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import PageHeader from "../components/page_header";
import { group_skins, skin_display_name } from "../config/skin_generations";
import SkinArt from "../components/skin_art";
import { get_player, request } from "../services/auth";
import { draw_skins, get_gacha_rates, get_rewards, skin_catalog, refresh_skins, skin_categories, use_skin_revision } from "../services/skins";

export default function Gacha() {
    const navigate = useNavigate();
    const key = `pastel_pending_draw_${get_player()?.id}`;
    const [pending, set_pending] = useState(() => {
        try {
            return JSON.parse(sessionStorage.getItem(key));
        } catch {
            return null;
        }
    });
    const [category, set_category] = useState(pending?.category || "profile");
    const [rates, set_rates] = useState(null);
    const [initial_loading, set_initial_loading] = useState(true);
    const [initial_error, set_initial_error] = useState("");
    const [load_attempt, set_load_attempt] = useState(0);
    const [index, set_index] = useState(0);
    const [slide_direction, set_slide_direction] = useState(1);
    const [busy, set_busy] = useState(false);
    const [notice, set_notice] = useState("");
    const [results, set_results] = useState([]);
    function summarize_results(drawn) {
        const grouped = new Map();
        for (const item of drawn) {
            const id = item.skin.skin_id ?? item.skin.id;
            const row = grouped.get(id) || { skin: item.skin, count: 0, fresh: 0, refund: 0 };
            row.count += 1;
            row.fresh += item.duplicate ? 0 : 1;
            row.refund += Number(item.refund || 0);
            grouped.set(id, row);
        }
        return [...grouped.values()];
    }
    const [history, set_history] = useState([]);
    const [history_status, set_history_status] = useState("");
    const history_dialog = useRef(null);
    const recovery_dialog = useRef(null);
    const lock = useRef(false);
    const swipe_start = useRef(null);
    const rate_dialog = useRef(null);
    const book_ref = useRef(null);
    const collection_dialog = useRef(null);
    const result_dialog = useRef(null);
    useEffect(() => {
        if (results.length && result_dialog.current && !result_dialog.current.open) {
            result_dialog.current.showModal();
        }
    }, [results]);
    use_skin_revision();
    const { balance: server_balance, owned, ready } = get_rewards();
    const local_dev = import.meta.env.DEV && ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);
    const [test_balance, set_test_balance] = useState(null);
    const test_mode = local_dev && test_balance !== null;
    const balance = test_mode ? test_balance : server_balance;
    const test_owned = useRef(new Set());
    const test_history = useRef([]);
    const items = rates?.category === category ? group_skins(rates.items).flatMap((group) => group.items) : [];
    const selected = items[index] || items[0];
    useEffect(() => {
        let active = true;
        set_index(0);
        if (book_ref.current) {
            book_ref.current.scrollTop = 0;
        }
        const first_load = initial_loading;
        const delay = first_load ? new Promise((resolve) => window.setTimeout(resolve, 900)) : Promise.resolve();
        Promise.all([
            get_gacha_rates(category),
            first_load ? refresh_skins() : Promise.resolve(),
            delay
        ]).then(([data]) => {
            if (!active) return;
            set_rates(data);
            set_initial_loading(false);
        }).catch((error) => {
            if (!active) return;
            if (first_load) {
                set_initial_error(error.message || "스킨 정보를 불러오지 못했습니다.");
            } else {
                show_toast(error.message, "error");
            }
        });
        return () => { active = false; };
    }, [category, load_attempt]);
    useEffect(() => {
        if (items.length < 2 || busy || pending) return;
        const timer = window.setInterval(() => {
            if (document.hidden || !get_settings().motion || document.querySelector("dialog[open]")) return;
            set_slide_direction(1);
            set_index((value) => (value + 1) % items.length);
        }, 5000);
        return () => window.clearInterval(timer);
    }, [category, items.length, busy, pending, index]);
    function move_preview(offset) {
        if (items.length < 2) return;
        set_slide_direction(offset < 0 ? -1 : 1);
        set_index((value) => (value + offset + items.length) % items.length);
    }
    async function open_history() {
        history_dialog.current?.showModal();
        set_history_status("불러오는 중...");
        set_history([]);
        if (test_mode) {
            set_history([...test_history.current]);
            set_history_status(test_history.current.length ? "" : "테스트 뽑기 내역이 없습니다.");
            return;
        }
        try {
            const data = await request("history", undefined, true, "gacha");
            set_history(data.history || []);
            set_history_status(data.history?.length ? "" : "뽑기 내역이 없습니다.");
        } catch (error) {
            set_history_status(error.message);
        }
    }
    async function cancel_pending_draw() {
        if (lock.current || !pending) return;
        if (!window.confirm("이전 뽑기 요청의 처리 결과를 확인하고 종료하시겠습니까?")) return;
        await draw(pending.count, true, true);
    }
    async function draw(count, recover = false, stop_after_batch = false) {
        if (lock.current || (!recover && ![1, 10].includes(count))) return;
        if (test_mode && !recover) {
            const amount = count;
            if (!items.length || amount < 1 || amount * 100 > balance) return;
            const drawn = [];
            let refund = 0;
            for (let i = 0; i < amount; i += 1) {
                const item = items[Math.floor(Math.random() * items.length)];
                const duplicate = test_owned.current.has(item.skin_id);
                test_owned.current.add(item.skin_id);
                refund += duplicate ? 20 : 0;
                drawn.push({ skin: item, duplicate, refund: duplicate ? 20 : 0 });
            }
            set_test_balance(balance - amount * 100 + refund);
            test_history.current.unshift({ id: crypto.randomUUID(), created_at: new Date().toISOString(), draw_count: amount, total_cost: amount * 100, total_refund: refund, gacha_results: drawn.map((item) => ({ skin_id: item.skin.skin_id, is_duplicate: item.duplicate, refund: item.refund })) });
            set_results(summarize_results(drawn));
            
            return;
        }
        lock.current = true;
        set_busy(true);
        set_notice("");
        try {
            let next = JSON.parse(sessionStorage.getItem(key) || "null") || pending || { count, category, id: crypto.randomUUID() };
            if (!next.total && pending && ![1, 10].includes(next.count)) {
                throw new Error("이전 요청의 처리 여부를 확인할 수 없습니다. 뽑기 내역을 확인해 주세요.");
            }
            if (!next.total) {
                next = { ...next, total: next.count || Math.floor(balance / 100), done: 0, summary: [] };
            }
            while (next.done < next.total) {
                if (stop_after_batch && !next.batch_count && next.done > 0) break;
                const amount = next.batch_count || Math.min(100, next.total - next.done);
                next = { ...next, batch_count: amount };
                sessionStorage.setItem(key, JSON.stringify(next));
                set_pending(next);
                const result = await draw_skins(amount, next.id, next.category);
                const grouped = new Map(next.summary.map((row) => [row.skin.skin_id ?? row.skin.id, row]));
                for (const row of summarize_results(result)) {
                    const id = row.skin.skin_id ?? row.skin.id;
                    const old = grouped.get(id);
                    grouped.set(id, old ? { ...old, count: old.count + row.count, fresh: old.fresh + row.fresh, refund: old.refund + row.refund } : row);
                }
                next = { ...next, done: next.done + amount, summary: [...grouped.values()], id: crypto.randomUUID(), batch_count: null };
                sessionStorage.setItem(key, JSON.stringify(next));
                set_pending(next);
                if (stop_after_batch) break;
            }
            sessionStorage.removeItem(key);
            set_pending(null);
            set_results(next.summary);
            recovery_dialog.current?.close();
            
        } catch (error) {
            const rejected_before_commit = [
                "보유 포인트가 부족합니다.",
                "올바르지 않은 뽑기 횟수입니다.",
                "올바르지 않은 스킨 카테고리입니다.",
                "올바르지 않은 요청입니다."
            ].includes(error.message) && error.status === 400 && !recover;
            if (rejected_before_commit) {
                sessionStorage.removeItem(key);
                set_pending(null);
                refresh_skins().catch(() => {});
            }
            set_notice(rejected_before_commit ? "이전 뽑기 요청을 종료했습니다. 뽑기 내역을 확인한 후 다시 시도해 주세요." : error.message);
            if (!recovery_dialog.current?.open) recovery_dialog.current?.showModal();
        } finally {
            lock.current = false;
            set_busy(false);
        }
    }
    if (initial_loading) {
        return createPortal(
            <div className="app room_loading_overlay" style={{ position: "fixed", inset: 0, zIndex: 2147483647, width: "100vw", height: "100dvh" }}>
                <Entry loading={!initial_error} error={initial_error} loading_message="별빛공방을 준비하고 있습니다..." />
                {initial_error && (
                    <div style={{ position: "absolute", bottom: "2rem", left: "2rem", zIndex: 2, display: "flex", gap: "1rem" }}>
                        <UiButton ui_kind="action" onClick={() => { set_initial_error(""); set_load_attempt((value) => value + 1); }}>다시 시도</UiButton>
                        <UiButton ui_kind="action" onClick={() => navigate("/lobby")}>로비로 돌아가기</UiButton>
                    </div>
                )}
            </div>,
            document.body
        );
    }
    return (
        <section className="gacha skin_workspace atelier_banner">
            <FallingStars />
            <PageHeader title="별빛공방" subtitle="STARLIGHT ATELIER" on_back={() => navigate("/lobby")}>
                <strong className="atelier_balance">{test_mode ? "TEST · " : ""}✦ {balance.toLocaleString()}</strong>
            </PageHeader>
            <div className="banner_toolbar">

                {(test_mode || (pending && !busy)) && <div className="banner_links">
                    {test_mode && <UiButton ui_kind="action" onClick={() => set_test_balance(null)}>테스트 종료</UiButton>}
                    {pending && !busy && <UiButton ui_kind="action" onClick={() => recovery_dialog.current?.showModal()}>이전 뽑기 확인</UiButton>}

                </div>}
            </div>
            <div className="starlight_body">
                <div className="starlight_stage">
                    <div className="starlight_carousel" onDragStart={(event) => event.preventDefault()} onPointerDown={(event) => {
                        if (event.target.closest("button") || busy || event.button !== 0) return;
                        swipe_start.current = event.clientX;
                        event.currentTarget.setPointerCapture(event.pointerId);
                    }} onPointerUp={(event) => {
                        if (swipe_start.current === null) return;
                        const distance = event.clientX - swipe_start.current;
                        swipe_start.current = null;
                        if (Math.abs(distance) > 35) move_preview(distance < 0 ? 1 : -1);
                    }} onLostPointerCapture={() => { swipe_start.current = null; }} onPointerCancel={() => { swipe_start.current = null; }}>
                        <div className="starlight_slide_window">
                            {items.map((item, item_index) => {
                                const distance = (item_index - index + items.length) % items.length;
                                const position = distance === 0 ? 0 : distance === 1 ? 1 : distance === items.length - 1 ? -1 : 2 * slide_direction;
                                return (
                                    <div className="starlight_slide starlight_track_item" key={item.skin_id} data-position={position} aria-hidden={position !== 0}>
                                        <SkinArt skin={item} />
                                    </div>
                                );
                            })}
                        </div>
                        <UiArrow direction="prev" aria-label="이전 스킨" disabled={busy || items.length < 2} onClick={() => move_preview(-1)} />
                        <UiArrow direction="next" aria-label="다음 스킨" disabled={busy || items.length < 2} onClick={() => move_preview(1)} />
                    </div>
                    <strong>{selected ? skin_display_name(selected) : "스킨을 불러오는 중..."}</strong>
                    <small>{items.length ? `${index + 1} / ${items.length}` : ""}</small>
                </div>
                <aside className="starlight_controls">
                    <nav className="ui_tab_group atelier_category_tabs" aria-label="스킨 종류">
                    {skin_categories.map((item) => (
                        <UiTab key={item.id} disabled={busy} aria-pressed={category === item.id} onClick={() => set_category(item.id)}>{item.name}</UiTab>
                    ))}
                </nav>
                    <div className="atelier_intro">
                        <span className="atelier_eyebrow">STARLIGHT ATELIER</span>
                        <h2>별빛 뽑기</h2>
                        <span className="atelier_constellation" aria-hidden="true">✧</span>
                    </div>
                    <div className="starlight_tools">
                    <UiButton ui_kind="action" onClick={() => collection_dialog.current?.showModal()}>수집 현황</UiButton>
                    <UiButton ui_kind="action" disabled={!items.length} onClick={() => rate_dialog.current?.showModal()}>확률 정보</UiButton>
                    <UiButton ui_kind="action" onClick={open_history}>뽑기 내역</UiButton>
                    </div>
                    <footer className="atelier_footer">

                        
                        { (
                            <div className="atelier_draws">
                                {[1, 10].map((count) => {
                                    const amount = count;
                                    return (
                                        <UiButton ui_kind="action" type="button" key={count} disabled={busy || (!test_mode && (!!pending || !ready)) || !items.length || amount < 1 || balance < amount * 100} onClick={() => draw(count)}>
                                            <span className="atelier_draw_symbol" aria-hidden="true">{count === 1 ? "✧" : "✦ ✧ ✦"}</span>
                                            <strong>{`${count}회 뽑기`}</strong>
                                            <span>✦ {(amount * 100).toLocaleString()}</span>
                                        </UiButton>
                                    );
                                })}
                            </div>
                        )}
                        <small className="atelier_refund_note">중복 획득 시 20 별빛 반환</small>
                    </footer>
                </aside>
            </div>
            <dialog className="atelier_modal starlight_collection_dialog" ref={collection_dialog} onClick={dialog_backdrop()}>
                <h2>수집 현황 · {items.filter((item) => owned?.includes(item.skin_id) || (test_mode && test_owned.current.has(item.skin_id))).length} / {items.length}</h2>
                <div className="atelier_modal_list">
                    <div className="atelier_heading"><h2>스킨 목록</h2><small>{items.length}종</small></div>
                    
                    <div className="atelier_book" ref={book_ref}>{group_skins(items).map((group) => <section className="atelier_generation" key={group.name}><header><h3>{group.name}</h3><small>{group.items.length}종</small></header><div className="atelier_grid">{group.items.map((item) => <UiButton ui_kind="surface" className={(owned?.includes(item.skin_id) || (test_mode && test_owned.current.has(item.skin_id))) ? "atelier_owned" : ""} key={item.skin_id} aria-pressed={item.skin_id === selected?.skin_id} onClick={() => { set_index(items.indexOf(item)); collection_dialog.current?.close(); }}><div className="atelier_card_art" style={{ position: "relative" }}>
                                    <SkinArt skin={item} />
                                    {(owned?.includes(item.skin_id) || (test_mode && test_owned.current.has(item.skin_id))) && (
                                        <span aria-label="획득 완료" title="획득 완료" style={{ position: "absolute", top: 0, right: 0, display: "grid", placeItems: "center", width: "1.35em", height: "1.35em", borderRadius: "50%", background: "#a9e6d3", color: "#174b3c", fontWeight: 800, boxShadow: "0 0 0 1px #174b3c", pointerEvents: "none" }}>✓</span>
                                    )}
                                </div><strong>{skin_display_name(item)}</strong></UiButton>)}</div></section>)}</div>
                </div>
                <UiButton ui_kind="action" onClick={() => collection_dialog.current?.close()}>닫기</UiButton>
            </dialog>

            <dialog className="atelier_modal banner_recovery_modal" ref={recovery_dialog} style={{ position: "fixed", inset: 0, margin: "auto", maxWidth: "calc(100vw - 32px)", maxHeight: "calc(100dvh - 32px)", overflowY: "auto" }}>
                <h2>{pending ? "이전 뽑기 확인" : "안내"}</h2>
                <p role="status">{notice || "이전 뽑기 결과를 확인해주세요."}</p>
                {pending && <UiButton ui_kind="action" disabled={busy || !ready} onClick={() => draw(pending.count, true)}>동일 요청 다시 확인</UiButton>}
                {pending && <UiButton ui_kind="action" type="button" disabled={busy} onClick={cancel_pending_draw}>처리 확인 후 종료</UiButton>}
                <UiButton ui_kind="action" type="button" disabled={busy} onClick={() => recovery_dialog.current?.close()}>닫기</UiButton>
            </dialog>
            <dialog className="atelier_modal" ref={history_dialog} onClick={dialog_backdrop()}>
                <h2>뽑기 내역</h2>
                <div className="atelier_modal_list banner_history">
                    <p role="status">{history_status}</p>
                    {history.map((entry) => {
                        const grouped = new Map();
                        for (const item of entry.gacha_results || []) {
                            const row = grouped.get(item.skin_id) || { id: item.skin_id, count: 0, fresh: 0, refund: 0 };
                            row.count += 1;
                            row.fresh += item.is_duplicate ? 0 : 1;
                            row.refund += Number(item.refund || 0);
                            grouped.set(item.skin_id, row);
                        }
                        return (
                            <article className="history_entry" key={entry.id}>
                                <header className="history_entry_header">
                                    <strong>{entry.draw_count}회 뽑기</strong>
                                    <time>{new Date(entry.created_at).toLocaleString("ko-KR")}</time>
                                </header>
                                <div className="history_totals">
                                    <span>사용 <strong>{Number(entry.total_cost).toLocaleString()}</strong></span>
                                    <span>반환 <strong>+{Number(entry.total_refund).toLocaleString()}</strong></span>
                                </div>
                                <div className="history_items">
                                    {[...grouped.values()].map((row) => {
                                        const skin = skin_catalog.find((candidate) => candidate.id === row.id);
                                        return (
                                            <div className="history_item" key={row.id}>
                                                <span>{skin ? skin_display_name(skin) : row.id}</span>
                                                {row.fresh > 0 && <small className="history_new">신규 {row.fresh}</small>}
                                                <strong>×{row.count}</strong>
                                                <small>+{row.refund.toLocaleString()}</small>
                                            </div>
                                        );
                                    })}
                                </div>
                            </article>
                        );
                    })}
                </div>
                <UiButton ui_kind="action" onClick={() => history_dialog.current?.close()}>닫기</UiButton>
            </dialog>
            <dialog className="atelier_modal atelier_probability_modal" ref={rate_dialog} onClick={dialog_backdrop()}><h2>획득 확률</h2><div className="atelier_modal_list">{items.map((item) => <div className="atelier_rate" key={item.skin_id}><SkinArt skin={item} /><strong>{skin_display_name(item)}</strong><span>{Number(item.probability).toFixed(2)}%</span></div>)}</div><UiButton ui_kind="action" onClick={() => rate_dialog.current?.close()}>닫기</UiButton></dialog>
            <dialog className="atelier_modal atelier_result_modal" ref={result_dialog}>
                <h2>{test_mode ? "테스트 획득 결과" : "획득 결과"}</h2>
                <div className="atelier_modal_list atelier_grid">
                    {results.map((item, i) => (
                        <div className="atelier_reward" key={i} style={{ "--delay": `${Math.min(i, 15) * 45}ms` }}>
                            <SkinArt skin={item.skin} />
                            <strong>{skin_display_name(item.skin)}</strong>
                            <small>×{item.count}{item.fresh > 0 && <strong style={{ color: "#16836d", background: "#d5f7e9", borderRadius: "0.35em", padding: "0.15em 0.4em", marginInlineStart: "0.5em" }}>NEW</strong>}</small>
                        </div>
                    ))}
                </div>
                {results.some((item) => item.refund > 0) && (
                    <p style={{ textAlign: "center", marginBlock: "0.8em", fontWeight: 600 }}>
                        중복 획득 반환 ✦ {results.reduce((total, item) => total + item.refund, 0).toLocaleString()}
                    </p>
                )}
                <UiButton ui_kind="action" onClick={() => result_dialog.current?.close()}>확인</UiButton>
            </dialog>
        </section>
    );
}
