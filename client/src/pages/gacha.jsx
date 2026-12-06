import SceneTrails from "../components/scene_trails";
import PageHeader from "../components/page_header";
import { UiButton, UiClose, UiArrow } from "../components/ui_controls";
import "../styles/pages/_pastel_skin_stages.scss";
import { get_settings } from "../services/settings";
import { dialog_backdrop } from "../services/dialog_backdrop";
import { dismiss_popup } from "../services/popup_motion";
import { show_toast } from "../components/toast_host";
import { createPortal } from "react-dom";
import Entry from "./entry";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { group_skins, skin_display_name } from "../config/skin_generations";
import SkinArt from "../components/skin_art";
import { profile_frame_attributes } from "../components/profile_frame";
import { winter_samples } from "../config/winter_atelier";
import { get_player, request } from "../services/auth";
import { draw_skins, get_gacha_rates, get_rewards, get_equipped_skins, get_skin_image, skin_catalog, refresh_skins, skin_categories, use_skin_revision } from "../services/skins";

const atelier_dissolve_ms = 380;

const atelier_profile_fits = new Map();

// Align transparent medallions by visible art, not by their exported canvas.
function profile_stage_fit(picture, skin) {
    if (skin?.category !== "profile" || profile_frame_attributes(skin)["data-profile-frame"] !== "native") return undefined;

    const key = picture.currentSrc || picture.src;
    if (atelier_profile_fits.has(key)) return atelier_profile_fits.get(key);

    try {
        const size = 128;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;

        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) return undefined;

        const fit = size / Math.max(picture.naturalWidth, picture.naturalHeight);
        const width = picture.naturalWidth * fit;
        const height = picture.naturalHeight * fit;
        context.drawImage(picture, (size - width) / 2, (size - height) / 2, width, height);

        const { data } = context.getImageData(0, 0, size, size);
        let left = size;
        let top = size;
        let right = -1;
        let bottom = -1;
        for (let y = 0; y < size; y += 1) {
            for (let x = 0; x < size; x += 1) {
                if (data[(y * size + x) * 4 + 3] < 24) continue;
                left = Math.min(left, x);
                right = Math.max(right, x);
                top = Math.min(top, y);
                bottom = Math.max(bottom, y);
            }
        }

        const span = Math.max(right - left + 1, bottom - top + 1);
        if (span < size * .3) return undefined;

        const scale = Math.min(1.4, size * .96 / span);
        const translate = (start, end) => ((size - start - end - 1) * 50 * scale / size).toFixed(2) + "%";
        const bounds = {
            "--atelier_profile_scale": scale.toFixed(4),
            "--atelier_profile_x": translate(left, right),
            "--atelier_profile_y": translate(top, bottom)
        };

        if (atelier_profile_fits.size >= 64) atelier_profile_fits.delete(atelier_profile_fits.keys().next().value);
        atelier_profile_fits.set(key, bounds);
        return bounds;
    } catch {
        // Remote images without pixel access still use the regular contained fit.
        return undefined;
    }
}

function workshop_skin_label(skin, limited) {
    const name = skin_display_name(skin);
    if (!limited) return name;
    return name.replace(/\s*(?:[·・–-]\s*)?크리스마스(?:\s*한정)?$/u, "") || name;
}

function open_atelier_dialog(dialog) {
    if (!dialog || dialog.open) return;
    dialog.showModal();
    dialog.querySelector("h2")?.focus({ preventScroll: true });
}

function roll_test_draw(count, items, previous) {
    const known = new Set(previous);
    const drawn = [];
    let refund = 0;
    for (let i = 0; i < count; i += 1) {
        const item = items[Math.floor(Math.random() * items.length)];
        const duplicate = known.has(item.skin_id);
        known.add(item.skin_id);
        refund += duplicate ? 20 : 0;
        drawn.push({ skin: item, duplicate, refund: duplicate ? 20 : 0 });
    }
    return { known, drawn, refund };
}

function AtelierLibraryDialog({ dialog_ref, title, kind, summary, body_ref, children }) {
    const heading_id = `atelier_${kind}_title`;
    return (
        <dialog
            ref={dialog_ref}
            className="skin_dialog"
            data-kind={kind}
            aria-labelledby={heading_id}
            onClick={dialog_backdrop(() => dismiss_popup(dialog_ref.current))}
            onCancel={(event) => {
                event.preventDefault();
                dismiss_popup(dialog_ref.current);
            }}
        >
            <header className="skin_dialog_heading">
                <div>
                    <h2 id={heading_id} tabIndex={-1}>{title}</h2>
                    {summary && <small>{summary}</small>}
                </div>
                <UiClose onClick={() => dismiss_popup(dialog_ref.current)} />
            </header>
            <div
                ref={body_ref}
                className="skin_dialog_body"
                tabIndex={0}
                role="region"
                aria-labelledby={heading_id}
            >
                {children}
            </div>
        </dialog>
    );
}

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
    const [pool, set_pool] = useState(pending?.pool === "winter" ? "winter" : "standard");
    const limited = pool === "winter";
    const [category, set_category] = useState(pending?.category || "profile");
    const [rates, set_rates] = useState(null);
    const [failed_category, set_failed_category] = useState(null);
    const [initial_loading, set_initial_loading] = useState(true);
    const initial_done = useRef(false);
    const [loaded_parts, set_loaded_parts] = useState(0);
    const [loading_glow_done, set_loading_glow_done] = useState(false);
    const [initial_error, set_initial_error] = useState("");
    const [load_attempt, set_load_attempt] = useState(0);
    const [index, set_index] = useState(0);
    const [busy, set_busy] = useState(false);
    const [notice, set_notice] = useState("");
    const [results, set_results] = useState([]);
    const [winter_result, set_winter_result] = useState(false);
    const [christmas, set_christmas] = useState(null);
    const [winter_error, set_winter_error] = useState("");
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
    const recovery_confirm = useRef(null);
    const lock = useRef(false);
    const swipe_start = useRef(null);
    const pager_touch = useRef(null);
    const pager_touch_commit = useRef(null);
    const [displayed_preview, set_displayed_preview] = useState(null);
    const [previous_preview, set_previous_preview] = useState(null);
    const [preview_waiting, set_preview_waiting] = useState(false);
    const [unavailable_preview, set_unavailable_preview] = useState(null);
    const latest_preview = useRef(null);
    const transition_end = useRef(0);
    const fade_timer = useRef(null);

    useEffect(() => () => window.clearTimeout(fade_timer.current), []);
    const rate_dialog = useRef(null);
    const book_ref = useRef(null);
    const collection_dialog = useRef(null);
    const result_dialog = useRef(null);
    const result_heading = useRef(null);
    const draw_trigger = useRef(null);
    const has_result = results.length > 0;
    useEffect(() => {
        const dialog = result_dialog.current;
        if (!has_result || !dialog || dialog.open) return;
        dialog.showModal();
        result_heading.current?.focus({ preventScroll: true });
    }, [has_result]);
    function finish_reveal() {
        set_results([]);
        window.requestAnimationFrame(() => {
            if (draw_trigger.current?.isConnected) draw_trigger.current.focus({ preventScroll: true });
        });
    }
    use_skin_revision();
    const { balance: server_balance, owned, ready } = get_rewards();
    const local_dev = import.meta.env.DEV && ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);
    const [test_balance, set_test_balance] = useState(null);
    const test_mode = local_dev && test_balance !== null;
    const balance = test_mode ? test_balance : server_balance;
    const [test_owned, set_test_owned] = useState(() => new Set());
    const test_history = useRef([]);
    const winter_live = christmas?.draw_ready === true;
    const season_catalog = new Map((christmas?.items || []).map((item) => [item.skin_id || item.id, item]));
    const winter_items = winter_live && season_catalog.size
        ? christmas.items.map((item) => ({ ...item, image: get_skin_image(item.image_path) }))
        : winter_samples.map((sample) => {
            const registered = season_catalog.get(sample.id);
            return registered
                ? { ...sample, ...registered, image: get_skin_image(registered.image_path) || sample.image }
                : sample;
        });
    const equipped = get_equipped_skins();
    function is_owned(item) {
        const id = item.skin_id || item.id;
        return owned.includes(id) || (test_mode && test_owned.has(id));
    }
    function skin_status(item, winter = limited) {
        if (winter && winter_samples.includes(item)) return "시즌 미리보기";
        if (!is_owned(item)) return "미보유";
        return equipped[item.category]?.id === (item.skin_id || item.id) ? "장착 중" : "보유 중";
    }
    const items = limited ? winter_items.filter((item) => item.category === category) : (rates?.category === category ? group_skins(rates.items).flatMap((group) => group.items) : []);
    const selected = items[index] || items[0];
    const selected_status = selected ? skin_status(selected) : "";
    const target_id = selected ? JSON.stringify([pool, category, selected.skin_id ?? selected.id, selected.image]) : null;
    const preview_index = items[index] ? index : 0;
    const preview_count = items.length;
    const waiting_for_rates = !limited && rates?.category !== category && failed_category !== category;

    useEffect(() => {
        let active = true;
        let handoff_timer;
        if (waiting_for_rates || target_id !== latest_preview.current?.id) {
            const waiting_timer = window.setTimeout(() => {
                if (active) set_preview_waiting(true);
            }, 120);

            let profile_fit;
            function commit() {
                if (!active) return;
                const remaining = transition_end.current - performance.now();
                if (remaining > 0) {
                    handoff_timer = window.setTimeout(commit, remaining);
                    return;
                }

                const previous = latest_preview.current;
                const next = selected ? { id: target_id, skin: selected, pool, category, index: preview_index, count: preview_count, profile_fit } : null;
                const smooth = next && previous && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                window.clearTimeout(fade_timer.current);
                window.clearTimeout(waiting_timer);
                if (smooth) {
                    set_previous_preview(previous);
                    transition_end.current = performance.now() + atelier_dissolve_ms;
                    fade_timer.current = window.setTimeout(() => {
                        set_previous_preview((current) => current?.id === previous.id ? null : current);
                    }, atelier_dissolve_ms + 50);
                } else {
                    set_previous_preview(null);
                    transition_end.current = 0;
                }
                latest_preview.current = next;
                set_displayed_preview(next);
                set_preview_waiting(false);
            }

            function finish_loading() {
                window.clearTimeout(waiting_timer);
                if (!active) return;
                set_preview_waiting(false);
                commit();
            }

            if (!waiting_for_rates) {
                if (selected?.image) {
                    set_unavailable_preview(null);
                    const picture = new Image();
                    picture.src = selected.image;
                    const decode = typeof picture.decode === "function"
                        ? picture.decode().catch((error) => {
                            if (!picture.complete || !picture.naturalWidth) throw error;
                        })
                        : new Promise((resolve, reject) => {
                            if (picture.complete) {
                                if (picture.naturalWidth) resolve();
                                else reject();
                            } else {
                                picture.onload = resolve;
                                picture.onerror = reject;
                            }
                        });

                    decode.then(() => {
                        if (!active) return;
                        profile_fit = profile_stage_fit(picture, selected);
                        finish_loading();
                    }).catch(() => {
                        if (!active) return;
                        window.clearTimeout(waiting_timer);
                        set_preview_waiting(false);
                        set_unavailable_preview(target_id);
                        show_toast("스킨 이미지를 불러오지 못했어요.", "error");
                    });
                } else {
                    finish_loading();
                }
            }

            return () => {
                active = false;
                window.clearTimeout(waiting_timer);
                window.clearTimeout(handoff_timer);
            };
        }

        set_preview_waiting(false);
        return undefined;
    }, [target_id, waiting_for_rates]);
    useEffect(() => {
        let active = true;
        if (book_ref.current) {
            book_ref.current.scrollTop = 0;
        }
        const first_load = !initial_done.current;
        let reveal_timer;
        let glow_timer;
        function count_part(result) {
            if (active && first_load) set_loaded_parts((value) => Math.min(value + 1, 2));
            return result;
        }

        Promise.resolve().then(() => {
            if (!active) return null;
            if (first_load) {
                set_loaded_parts(0);
                set_loading_glow_done(false);
            }
            return Promise.all([
                get_gacha_rates(category).then(count_part),
                first_load ? refresh_skins().then(count_part) : Promise.resolve()
            ]);
        }).then((result) => {
            if (!active || !result) return;
            const [data] = result;
            set_rates(data);
            set_failed_category(null);
            if (first_load && get_settings().motion && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
                glow_timer = window.setTimeout(() => {
                    if (active) set_loading_glow_done(true);
                }, 575);
                reveal_timer = window.setTimeout(() => {
                    if (active) {
                        initial_done.current = true;
                        set_initial_loading(false);
                    }
                }, 755);
            } else {
                initial_done.current = true;
                set_initial_loading(false);
            }
        }).catch((error) => {
            if (!active) return;
            if (first_load) {
                set_initial_error(error.message || "스킨 정보를 불러오지 못했습니다.");
            } else {
                set_failed_category(category);
                show_toast(error.message, "error");
            }
        });
        return () => {
            active = false;
            window.clearTimeout(glow_timer);
            window.clearTimeout(reveal_timer);
        };
    }, [category, load_attempt]);
    useEffect(() => {
        if (items.length < 2) return;
        for (const offset of [-1, 1]) {
            const preview = items[(index + offset + items.length) % items.length];
            if (!preview?.image) continue;
            const image = new Image();
            image.src = preview.image;
            image.decode?.().catch(() => {});
        }
    }, [items, index]);

    function move_preview(offset) {
        if (items.length < 2 || busy) return;
        set_index((current) => (current + offset + items.length) % items.length);
    }

    function pager_handlers(offset) {
        return {
            onPointerDown(event) {
                if (event.pointerType !== "touch" || !event.isPrimary) return;
                pager_touch.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
            },
            onPointerCancel(event) {
                if (pager_touch.current?.id === event.pointerId) pager_touch.current = null;
            },
            onPointerUp(event) {
                const start = pager_touch.current;
                if (event.pointerType !== "touch" || start?.id !== event.pointerId) return;
                pager_touch.current = null;
                const button = event.currentTarget;
                const bounds = button.getBoundingClientRect();
                if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 15 ||
                    event.clientX < bounds.left || event.clientX > bounds.right ||
                    event.clientY < bounds.top || event.clientY > bounds.bottom) return;
                // Some touch sequences deliver the release without synthesizing a click.
                pager_touch_commit.current = { button, time: performance.now() };
                move_preview(offset);
            },
            onClick(event) {
                const touch = pager_touch_commit.current;
                const origin = event.nativeEvent;
                const compatibility_click = origin.pointerType === "touch" || origin.sourceCapabilities?.firesTouchEvents ||
                    (!origin.pointerType && origin.sourceCapabilities == null);
                if (event.detail > 0 && compatibility_click && touch?.button === event.currentTarget && performance.now() - touch.time < 500) {
                    pager_touch_commit.current = null;
                    return;
                }
                move_preview(offset);
            }
        };
    }

    function select_pool(next_pool) {
        if (busy || pool === next_pool) return;
        set_index(0);
        set_pool(next_pool);
    }

    useEffect(() => {
        if (!limited) return;
        let active = true;
        request("christmas", undefined, true, "gacha").then((data) => {
            if (!active) return;
            set_christmas(data);
            set_winter_error("");
        }).catch(() => {
            if (!active) return;
            set_christmas(null);
            set_winter_error("현재 시즌 정보를 불러올 수 없어요.");
        });
        return () => { active = false; };
    }, [limited]);

    async function open_history() {
        open_atelier_dialog(history_dialog.current);
        set_history_status("불러오는 중...");
        set_history([]);
        if (test_mode) {
            set_history([...test_history.current]);
            set_history_status(test_history.current.length ? "" : "테스트 뽑기 내역이 없습니다.");
            return;
        }
        try {
            const data = await request(limited ? "christmas/history" : "history", undefined, true, "gacha");
            set_history(data.history || []);
            set_history_status(data.history?.length ? "" : "뽑기 내역이 없습니다.");
        } catch (error) {
            set_history_status(error.message);
        }
    }
    async function cancel_pending_draw() {
        if (lock.current || !pending) return;
        await draw(pending.count, true, true);
    }
    async function draw(count, recover = false, stop_after_batch = false) {
        if (lock.current || (!recover && (![1, 10].includes(count) || (limited && !winter_live)))) return;
        set_winter_result(false);
        if (test_mode && !recover) {
            const amount = count;
            if (!items.length || amount < 1 || amount * 100 > balance) return;
            const { known, drawn, refund } = roll_test_draw(amount, items, test_owned);
            set_test_owned(known);
            set_test_balance(balance - amount * 100 + refund);
            test_history.current.unshift({ id: crypto.randomUUID(), created_at: new Date().toISOString(), draw_count: amount, total_cost: amount * 100, total_refund: refund, gacha_results: drawn.map((item) => ({ skin_id: item.skin.skin_id, is_duplicate: item.duplicate, refund: item.refund })) });
            set_winter_result(limited);
            set_results(summarize_results(drawn));

            return;
        }
        lock.current = true;
        set_busy(true);
        set_notice("");
        try {
            let next = JSON.parse(sessionStorage.getItem(key) || "null") || pending || { count, category, pool, id: crypto.randomUUID() };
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
                const result = await draw_skins(amount, next.id, next.category, next.pool);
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
            set_winter_result(next.pool === "winter");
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
            <div className="app room_loading_overlay" style={{ position: "fixed", inset: 0, zIndex: 2147483647, width: "100%", height: "100dvh" }}>
                <Entry loading={!initial_error} error={initial_error} loading_title="별빛공방" loading_variant="workshop" loading_progress={loaded_parts / 2} loading_message={loading_glow_done ? "준비 완료" : loaded_parts < 2 ? "스킨과 뽑기 정보를 불러오는 중…" : "별빛을 모으는 중…"} />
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
    function begin_draw(event) {
        draw_trigger.current = event.currentTarget;
        draw(Number(event.currentTarget.dataset.count));
    }

    const visible_skin = displayed_preview?.skin;
    const visible_limited = (displayed_preview?.pool || pool) === "winter";
    const selection_status = displayed_preview?.id === target_id ? selected_status : (visible_skin ? skin_status(visible_skin, visible_limited) : "");
    const selected_category_name = skin_categories.find((item) => item.id === (displayed_preview?.category || category))?.name;
    const visible_index = displayed_preview?.index ?? preview_index;
    const visible_count = displayed_preview?.count ?? preview_count;
    const preview_label = visible_skin ? workshop_skin_label(visible_skin, visible_limited) : (target_id && target_id === unavailable_preview) || failed_category === category ? "미리보기를 불러오지 못했어요" : waiting_for_rates || selected ? "스킨을 불러오는 중…" : "표시할 스킨이 없어요";
    const rate_items = limited ? items.filter((item, i) => items.findIndex((candidate) => candidate.member === item.member) === i) : items;

    return (
        <section className="pastel_scene pastel_atelier conservatory_scene" data-pool={pool}>
            <SceneTrails studio />
            <PageHeader centered title="별빛공방" on_back={() => navigate("/lobby")}>
                <strong className="skin_census"><span>{test_mode && "TEST · "}보유 별빛</span> {balance.toLocaleString()}</strong>
            </PageHeader>
            <div className="conservatory_floor">
                <div className="conservatory_source">
                    <div className="atelier_pool_groups" role="group" aria-label="뽑기 종류">
                        <button type="button" className="atelier_pool_choice" aria-pressed={!limited} disabled={busy || has_result} onClick={() => select_pool("standard")}>일반 뽑기</button>
                        <button type="button" className="atelier_pool_choice atelier_winter_choice" aria-pressed={limited} disabled={busy || has_result} onClick={() => select_pool("winter")}>크리스마스 한정</button>
                    </div>
                    <div className="atelier_pool_choices" role="group" aria-label="미리보기 스킨 유형">
                        {skin_categories.map((item) => (
                            <button key={item.id} type="button" aria-pressed={category === item.id} disabled={busy || has_result} onClick={() => {
                                if (category === item.id) return;
                                set_failed_category(null);
                                set_index(0);
                                set_category(item.id);
                            }}>{item.name}</button>
                        ))}
                    </div>
                    {test_mode && <UiButton disabled={busy || has_result} onClick={() => set_test_balance(null)}>테스트 종료</UiButton>}
                    {pending && !busy && !has_result && <UiButton onClick={() => open_atelier_dialog(recovery_dialog.current)}>이전 뽑기 확인</UiButton>}
                </div>
                <div className="atelier_floor">
                <div className="skin_showroom" data-active="true">
                    <div
                        className="skin_lightwell"
                        aria-hidden="true"
                        style={previous_preview ? {
                            "--atelier_motion_time": `${atelier_dissolve_ms}ms`
                        } : undefined}
                        onPointerDown={(event) => {
                            if (busy || event.button !== 0) return;
                            swipe_start.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
                            event.currentTarget.setPointerCapture(event.pointerId);
                        }}
                        onPointerUp={(event) => {
                            const start = swipe_start.current;
                            if (!start || start.id !== event.pointerId) return;
                            const distance = event.clientX - start.x;
                            swipe_start.current = null;
                            if (Math.abs(distance) > 35 && Math.abs(distance) > Math.abs(event.clientY - start.y) * 1.35) {
                                move_preview(distance < 0 ? 1 : -1);
                            }
                        }}
                        onLostPointerCapture={() => { swipe_start.current = null; }}
                        onPointerCancel={() => { swipe_start.current = null; }}
                    >
                        <svg className="atelier_orbit" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
                            <circle cx="50" cy="50" r="48" pathLength="100" strokeDasharray="18 11 44 27" />
                            <circle cx="50" cy="50" r="43" pathLength="100" strokeDasharray="2 13 30 55" />
                            <path d="M50 0l1 2.5L54 4l-3 1.5L50 8l-1-2.5L46 4l3-1.5Z" />
                        </svg>
                        <i className="atelier_meteor" />
                        {previous_preview && (
                            <div
                                key={previous_preview.id}
                                className="atelier_art_layer atelier_art_outgoing"
                                style={previous_preview.profile_fit}
                                onAnimationEnd={(event) => {
                                    if (event.target !== event.currentTarget || event.animationName !== "atelier_preview_depart") return;
                                    set_previous_preview((current) => current?.id === previous_preview.id ? null : current);
                                }}
                            >
                                <SkinArt skin={previous_preview.skin} />
                            </div>
                        )}
                        {displayed_preview && (
                            <div key={displayed_preview.id} style={displayed_preview.profile_fit} className={`atelier_art_layer atelier_art_current${previous_preview ? " atelier_art_arriving" : ""}`}>
                                <SkinArt skin={visible_skin} />
                            </div>
                        )}
                    </div>
                    <div className="skin_caption">
                        <div
                            key={displayed_preview?.id ?? "atelier_caption"}
                            className={previous_preview ? "atelier_caption_copy is_dissolving" : "atelier_caption_copy"}
                        >
                            <p className="skin_origin">{visible_limited ? ["크리스마스 한정", selected_category_name].filter(Boolean).join(" · ") : "일반 · " + (selected_category_name || "")}</p>
                            <h2>{preview_label}</h2>
                            {visible_skin && <p className="skin_availability" data-status={preview_waiting ? undefined : selection_status} role={preview_waiting ? "status" : undefined}>
                                {preview_waiting ? "다음 스킨을 불러오는 중…" : selection_status}
                            </p>}
                        </div>
                        {visible_count > 1 && (
                            <div className="skin_leaf" aria-label="스킨 둘러보기">
                                <UiArrow direction="prev" aria-label="이전 스킨" disabled={busy || preview_count < 2} {...pager_handlers(-1)} />
                                <span>{visible_index + 1} / {visible_count}</span>
                                <UiArrow direction="next" aria-label="다음 스킨" disabled={busy || preview_count < 2} {...pager_handlers(1)} />
                            </div>
                        )}
                    </div>
                </div>

            </div>

                <footer className="atelier_rail conservatory_transactions" aria-label="뽑기 조작">
                <div className="atelier_actions">
                    <div>
                        {[1, 10].map((count) => (
                            <UiButton key={count} ui_kind={count === 10 ? "primary" : "action"}
                                disabled={has_result || (limited && !winter_live) || busy || (!test_mode && (!!pending || !ready)) || !items.length || balance < count * 100}
                                data-count={count} onClick={begin_draw}>
                                <strong>{count}회 뽑기</strong>
                                <span>{(count * 100).toLocaleString()} 별빛</span>
                            </UiButton>
                        ))}
                    </div>
                    <p role="status">{busy ? "결과를 확인하고 있어요…" : limited && !winter_live ? winter_error || "크리스마스 뽑기 준비 중" : "중복 획득 시 20 별빛 반환"}</p>
                </div>
                <nav className="atelier_tools" aria-label="공방 정보">
                    <UiButton ui_kind="surface" onClick={() => open_atelier_dialog(collection_dialog.current)}>{limited && !winter_live ? "보상 미리보기" : "수집 현황"}</UiButton>
                    {(!limited || winter_live) && <UiButton ui_kind="surface" disabled={!items.length} onClick={() => open_atelier_dialog(rate_dialog.current)}>확률 정보</UiButton>}
                    {(!limited || winter_live) && <UiButton ui_kind="surface" onClick={open_history}>뽑기 내역</UiButton>}
                </nav>
                </footer>
            </div>
            <dialog
                ref={result_dialog}
                className="skin_dialog atelier_result_modal"
                aria-labelledby="atelier_reveal_title"
                onClose={finish_reveal}
                onCancel={(event) => {
                    event.preventDefault();
                    dismiss_popup(result_dialog.current);
                }}
            >
                <header className="skin_dialog_heading">
                    <h2 id="atelier_reveal_title" ref={result_heading} tabIndex={-1}>
                        {winter_result ? "크리스마스 뽑기 결과" : (test_mode ? "테스트 획득 결과" : "획득 결과")}
                    </h2>
                    <UiClose onClick={() => dismiss_popup(result_dialog.current)} />
                </header>
                <div className="skin_dialog_body atelier_result_body" role="region" aria-labelledby="atelier_reveal_title" tabIndex={0}>
                    <ul className="atelier_result_grid" data-single={results.length === 1}>
                        {results.map((item, i) => (
                            <li key={item.skin.skin_id ?? item.skin.id ?? i} data-fresh={item.fresh > 0 || undefined}>
                                {item.fresh > 0 && <span className="atelier_result_new" aria-label={`신규 ${item.fresh}개`}>신규{item.fresh > 1 ? ` ${item.fresh}` : ""}</span>}
                                <SkinArt skin={item.skin} />
                                <strong>{skin_display_name(item.skin)}</strong>
                                <small>×{item.count}</small>
                            </li>
                        ))}
                    </ul>
                </div>
                <footer className="atelier_result_footer">
                    {results.some((item) => item.refund > 0) && (
                        <p>중복 반환 {results.reduce((total, item) => total + item.refund, 0).toLocaleString()} 별빛</p>
                    )}
                    <UiButton ui_kind="primary" onClick={() => dismiss_popup(result_dialog.current)}>확인</UiButton>
                </footer>
            </dialog>

            <AtelierLibraryDialog dialog_ref={collection_dialog} title={limited && !winter_live ? "크리스마스 보상 시안" : "수집 현황"}
                kind="collection" summary={limited && !winter_live ? "시즌 미리보기 · 실제로 지급되지 않습니다" : `${items.filter((item) => is_owned(item)).length} / ${items.length}종 보유`} body_ref={book_ref}>
                {(limited ? [{ name: "크리스마스", items }] : group_skins(items)).map((group) => (
                    <section className="skin_register" key={group.name}>
                        <h3>{group.name}</h3>
                        {group.items.map((item) => (
                            <UiButton key={item.skin_id || item.id} ui_kind="surface" aria-pressed={item === selected} data-status={skin_status(item)} onClick={() => {
                                set_index(items.indexOf(item));
                                dismiss_popup(collection_dialog.current);
                            }}>
                                <SkinArt skin={item} />
                                <span>{skin_display_name(item)}{limited && <span className="skin_item_kind"> · {skin_categories.find((entry) => entry.id === item.category)?.name}</span>}</span>
                                <small>{skin_status(item)}</small>
                            </UiButton>
                        ))}
                    </section>
                ))}
                {!items.length && <p>표시할 스킨이 없습니다.</p>}
            </AtelierLibraryDialog>

            <dialog className="skin_dialog skin_recovery" ref={recovery_dialog} onClick={(event) => {
                if (!busy) dialog_backdrop()(event);
            }}>
                <h2>{pending ? "이전 뽑기 확인" : "안내"}</h2>
                <p role="status">{notice || "이전 뽑기 결과를 확인해주세요."}</p>
                {pending && <UiButton ui_kind="action" disabled={busy || !ready} onClick={() => draw(pending.count, true)}>동일 요청 다시 확인</UiButton>}
                {pending && <UiButton ui_kind="action" type="button" disabled={busy} onClick={() => recovery_confirm.current.showModal()}>처리 확인 후 종료</UiButton>}
                <UiButton className="ui_close_text" ui_kind="action" type="button" disabled={busy} onClick={() => recovery_dialog.current?.close()}>닫기</UiButton>
            </dialog>
            <dialog className="skin_dialog skin_recovery" ref={recovery_confirm} aria-labelledby="recovery_confirm_title" onClick={dialog_backdrop()}>
                <h2 id="recovery_confirm_title">이전 뽑기 종료</h2>
                <p>이전 뽑기 요청의 처리 결과를 확인하고 종료하시겠습니까?</p>
                <footer className="ui_popup_footer">
                    <UiButton autoFocus onClick={() => recovery_confirm.current.close()}>취소</UiButton>
                    <UiButton className="danger_action" onClick={() => {
                        recovery_confirm.current.close();
                        cancel_pending_draw();
                    }}>처리 확인 후 종료</UiButton>
                </footer>
            </dialog>
            <AtelierLibraryDialog dialog_ref={history_dialog} title="뽑기 내역" kind="history">
                <p className="atelier_library_empty" role="status" hidden={!history_status}>{history_status}</p>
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
                                    const skin = skin_catalog.find((candidate) => candidate.id === row.id) || winter_samples.find((candidate) => candidate.skin_id === row.id);
                                    return (
                                        <div className="history_item" key={row.id}>
                                            <span className="history_item_name">
                                                <span className="history_art" aria-hidden="true">{skin ? <SkinArt skin={skin} /> : "✦"}</span>
                                                <span>{skin ? skin_display_name(skin) : row.id}</span>
                                            </span>
                                            <div>
                                                {row.fresh > 0 && <small className="history_new">신규 {row.fresh}</small>}
                                                <strong>×{row.count}</strong>
                                                {row.refund > 0 && <small>+{row.refund.toLocaleString()}</small>}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </article>
                    );
                })}
            </AtelierLibraryDialog>
            <AtelierLibraryDialog dialog_ref={rate_dialog} title={limited ? "크리스마스 획득 확률" : "획득 확률"} kind="rates" summary={`스킨 ${items.length}종`}>
                <div className="atelier_rate_grid">
                    {rate_items.map((item) => (
                        <div className="atelier_rate" key={item.skin_id}>
                            <SkinArt skin={item} />
                            <strong>{skin_display_name(item)}</strong>
                            <span>{Number(item.probability).toFixed(2)}%</span>
                        </div>
                    ))}
                </div>
            </AtelierLibraryDialog>
        </section>
    );
}
