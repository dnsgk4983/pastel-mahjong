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
    const [index, set_index] = useState(0);
    const [busy, set_busy] = useState(false);
    const [notice, set_notice] = useState("");
    const [results, set_results] = useState([]);
    const [draw_progress, set_draw_progress] = useState(null);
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
    const rate_dialog = useRef(null);
    const book_ref = useRef(null);
    const result_dialog = useRef(null);
    useEffect(() => {
        if (results.length && result_dialog.current && !result_dialog.current.open) {
            result_dialog.current.showModal();
        }
    }, [results]);
    use_skin_revision();
    const { balance: server_balance, ready } = get_rewards();
    const local_dev = import.meta.env.DEV && ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);
    const [test_balance, set_test_balance] = useState(null);
    const test_mode = local_dev && test_balance !== null;
    const balance = test_mode ? test_balance : server_balance;
    const test_owned = useRef(new Set());
    const test_history = useRef([]);
    const items = rates?.category === category ? group_skins(rates.items).flatMap((group) => group.items) : [];
    const selected = items[index] || items[0];
    useEffect(() => {
        refresh_skins().catch((error) => set_notice(error.message));
    }, []);
    useEffect(() => {
        let active = true;
        set_index(0);
        if (book_ref.current) {
            book_ref.current.scrollTop = 0;
        }
        get_gacha_rates(category).then((data) => {
            if (active) set_rates(data);
        }).catch((error) => {
            if (active) set_notice(error.message);
        });
        return () => { active = false; };
    }, [category]);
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
    async function draw(count, recover = false) {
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
            if (!next.total && pending) {
                throw new Error("기존 요청은 이전 버전에서 먼저 확인해주세요.");
            }
            if (!next.total) {
                next = { ...next, total: next.count || Math.floor(balance / 100), done: 0, summary: [] };
            }
            while (next.done < next.total) {
                const amount = next.batch_count || Math.min(100, next.total - next.done);
                next = { ...next, batch_count: amount };
                sessionStorage.setItem(key, JSON.stringify(next));
                set_pending(next);
                set_draw_progress({ done: next.done, total: next.total });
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
                set_draw_progress({ done: next.done, total: next.total });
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
            ].includes(error.message) && (error.status === 400 || error.message === "올바르지 않은 뽑기 횟수입니다.");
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
            set_draw_progress(null);
        }
    }
    return (
        <section className="gacha skin_workspace atelier_banner">
            <PageHeader title="별빛공방" subtitle="STARLIGHT ATELIER" on_back={() => navigate("/lobby")}>
                <strong className="atelier_balance">{test_mode ? "TEST · " : ""}✦ {balance.toLocaleString()}</strong>
            </PageHeader>
            <div className="banner_toolbar">
                <nav className="banner_tabs" aria-label="스킨 종류">
                    {skin_categories.map((item) => (
                        <button key={item.id} disabled={busy} aria-pressed={category === item.id} onClick={() => set_category(item.id)}>{item.name}</button>
                    ))}
                </nav>
                <div className="banner_links">
                    {local_dev && <button className="banner_dev" disabled={busy} onClick={() => set_test_balance((value) => (value ?? 0) + 10000)}>TEST +10,000</button>}
                    {test_mode && <button onClick={() => set_test_balance(null)}>테스트 종료</button>}
                    {pending && <button onClick={() => recovery_dialog.current?.showModal()}>이전 요청 확인</button>}
                    <button disabled={!items.length} onClick={() => rate_dialog.current?.showModal()}>확률 정보</button>
                    <button onClick={open_history}>뽑기 내역</button>
                </div>
            </div>
            <div className="atelier_body">
                <div className="atelier_showcase atelier_purchase_panel">
                    
                    <div className="atelier_feature">
                        <div className="atelier_meteor_field" aria-hidden="true">
                            {Array.from({ length: 9 }, (_, index) => (
                                <span key={index} style={{
                                    "--star_x": `${12 + (index * 29) % 88}%`,
                                    "--star_delay": `${-index * 2.1}s`,
                                    "--star_duration": `${8 + index % 4}s`
                                }}>✦</span>
                            ))}
                        </div>
                        {selected ? (
                            <div className="atelier_feature_content" key={`${category}_${selected.skin_id}`}>
                                <div className="atelier_feature_stage">
                                    <div className="atelier_hero"><SkinArt skin={selected} /></div>
                                </div>
                                <h2>{skin_display_name(selected)}</h2>
                                <p>{Number(selected.probability).toFixed(2)}% · 획득 확률</p>
                            </div>
                        ) : <p>스킨을 불러오는 중...</p>}
                    </div>
                    <footer className="atelier_footer">
                        <p>1회 100 · 중복 20 반환</p>
                        {draw_progress && <div role="status"><progress value={draw_progress.done} max={draw_progress.total} /><p>{draw_progress.done.toLocaleString()} / {draw_progress.total.toLocaleString()}회 처리 중</p></div>}
                        
                        { (
                            <div className="atelier_draws">
                                {[1, 10].map((count) => {
                                    const amount = count;
                                    return (
                                        <button type="button" key={count} disabled={busy || (!test_mode && (!!pending || !ready)) || !items.length || amount < 1 || balance < amount * 100} onClick={() => draw(count)}>
                                            <strong>{`${count}회 뽑기`}</strong>
                                            <span>✦ {(amount * 100).toLocaleString()}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </footer>
                </div>
                <div className="atelier_gallery">
                    
                    <div className="atelier_book" ref={book_ref}>{group_skins(items).map((group) => <section className="atelier_generation" key={group.name}><header><h3>{group.name}</h3><small>{group.items.length}종</small></header><div className="atelier_grid">{group.items.map((item) => <button key={item.skin_id} aria-pressed={item.skin_id === selected?.skin_id} onClick={() => set_index(items.indexOf(item))}><div className="atelier_card_art"><SkinArt skin={item} /></div><strong>{skin_display_name(item)}</strong></button>)}</div></section>)}</div>
                </div>
            </div>

            <dialog className="atelier_modal banner_recovery_modal" ref={recovery_dialog}>
                <h2>{pending ? "이전 요청 확인" : "안내"}</h2>
                <p role="status">{notice || "이전 뽑기 결과를 확인해주세요."}</p>
                {pending && <button disabled={busy || !ready} onClick={() => draw(pending.count, true)}>동일 요청 다시 확인</button>}
                <button onClick={() => recovery_dialog.current?.close()}>닫기</button>
            </dialog>
            <dialog className="atelier_modal" ref={history_dialog}>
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
                <button onClick={() => history_dialog.current?.close()}>닫기</button>
            </dialog>
            <dialog className="atelier_modal atelier_probability_modal" ref={rate_dialog}><h2>획득 확률</h2><div className="atelier_modal_list">{items.map((item) => <div className="atelier_rate" key={item.skin_id}><SkinArt skin={item} /><strong>{skin_display_name(item)}</strong><span>{Number(item.probability).toFixed(2)}%</span></div>)}</div><button onClick={() => rate_dialog.current?.close()}>닫기</button></dialog>
            <dialog className="atelier_modal atelier_result_modal" ref={result_dialog}><h2>{test_mode ? "테스트 획득 결과" : "획득 결과"}</h2><div className="atelier_modal_list atelier_grid">{results.map((item, i) => <div className="atelier_reward" key={i} style={{ "--delay": `${Math.min(i, 15) * 45}ms` }}><SkinArt skin={item.skin} /><strong>{skin_display_name(item.skin)}</strong><small>{`×${item.count} · 신규 ${item.fresh} · 반환 ${item.refund.toLocaleString()}P`}</small></div>)}</div><button onClick={() => result_dialog.current?.close()}>확인</button></dialog>
        </section>
    );
}
