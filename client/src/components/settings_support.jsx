import HallSelect from "./hall_select";
import { useEffect, useRef, useState } from "react";
import { UiButton } from "./ui_controls";
import { request } from "../services/auth";

const categories = { feature: "기능 문의", bug: "버그 제보" };
const date_format = new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Seoul"
});

async function compress_capture(file) {
    if (!/^(image\/png|image\/jpeg|image\/webp)$/.test(file.type) || file.size > 12 * 1024 * 1024) {
        throw new Error("12MB 이하 PNG, JPG, WebP 이미지 한 장을 선택해 주세요.");
    }
    const url = URL.createObjectURL(file);
    try {
        const source = new Image();
        source.src = url;
        await source.decode();
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d", { alpha: false });
        for (const edge of [1280, 1024, 800, 640]) {
            const scale = Math.min(1, edge / Math.max(source.naturalWidth, source.naturalHeight));
            canvas.width = Math.max(1, Math.floor(source.naturalWidth * scale));
            canvas.height = Math.max(1, Math.floor(source.naturalHeight * scale));
            context.fillStyle = "#fff";
            context.fillRect(0, 0, canvas.width, canvas.height);
            context.drawImage(source, 0, 0, canvas.width, canvas.height);
            for (const quality of [0.81, 0.67, 0.53]) {
                const encoded = canvas.toDataURL("image/jpeg", quality);
                if (encoded.startsWith("data:image/jpeg;base64,") && encoded.length - 23 <= 245760) {
                    return encoded.slice(23);
                }
            }
        }
        throw new Error("캡처를 압축하지 못했어요. 이미지를 바꾸거나 빼고 접수해 주세요.");
    } finally {
        URL.revokeObjectURL(url);
    }
}

function CapturePreview({ id }) {
    const [capture, set_capture] = useState(null);
    const [error, set_error] = useState("");
    const [busy, set_busy] = useState(false);
    async function open() {
        set_busy(true);
        set_error("");
        try {
            const result = await request(`capture/${id}`, undefined, true, "support");
            set_capture(result.capture);
        } catch (failure) {
            set_error(failure.message);
        } finally {
            set_busy(false);
        }
    }
    return capture ? <figure className="support_capture">
        <img src={`data:image/jpeg;base64,${capture}`} alt="버그 제보에 첨부된 화면 캡처" />
        <UiButton ui_kind="compact" onClick={() => set_capture(null)}>캡처 접기</UiButton>
    </figure> : <>
        <UiButton ui_kind="compact" onClick={open} disabled={busy}>{busy ? "불러오는 중" : "캡처 보기"}</UiButton>
        {error && <p role="alert">{error}</p>}
    </>;
}

function FixSummary({ on_resolve, disabled }) {
    const [summary, set_summary] = useState("");
    return <form className="support_form" onSubmit={(event) => {
        event.preventDefault();
        if (summary.trim()) on_resolve(summary.trim());
    }}>
        <label>수정 히스토리에 남길 한 줄
            <input value={summary} required maxLength={500} onChange={(event) => set_summary(event.target.value)} />
        </label>
        <small>완료하면 운영자 히스토리에 기록되고 첨부 캡처는 삭제돼요.</small>
        <UiButton ui_kind="compact" type="submit" disabled={disabled || !summary.trim()}>수정 반영 완료</UiButton>
    </form>;
}

const discord_limit = 1900;
const neutralize_mentions = (value) => value.replace(/@/g, "@\u200b");
const discord_summary = (value) => neutralize_mentions(value.replace(/[\r\n]+/g, " ").trim())
    .replace(/[\\`*_~|<>\[\]#]/g, "\\$&");

function DiscordNotice({ items }) {
    const [kind, set_kind] = useState("정기 업데이트");
    const [drafts, set_drafts] = useState({});
    const [part, set_part] = useState(0);
    const [message, set_message] = useState("");
    const preview = useRef(null);
    const heading = `## 파스텔 마작 | ${kind}`;
    const pages = [heading];
    for (const item of items) {
        const date = new Date(item.resolved_at).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" });
        const line = `- ${date} · ${discord_summary(item.fix_summary)}`;
        const last = pages.length - 1;
        if (pages[last].length + line.length + 1 > discord_limit) pages.push(heading + "\n" + line);
        else pages[last] += "\n" + line;
    }
    const key = `${kind}:${part}`;
    const value = drafts[key] ?? pages[part];
    async function copy() {
        try {
            await navigator.clipboard.writeText(neutralize_mentions(value).replace(/@\u200b+/g, "@\u200b"));
            set_message("복사했어요. 디스코드 공지 채널에 붙여넣어 주세요.");
        } catch {
            preview.current?.focus();
            preview.current?.select();
            set_message("자동 복사가 막혔어요. 선택된 문구를 직접 복사해 주세요.");
        }
    }
    if (!items.length) return <p role="status">최근 7일 동안 수정 완료된 내역이 없어요.</p>;
    return (
        <div className="support_form">
            <div role="group" aria-label="공지 유형" className="support_toolbar">
                {["정기 업데이트", "긴급 핫픽스"].map((option) => (
                    <UiButton key={option} ui_kind="compact" aria-pressed={kind === option}
                        onClick={() => { set_kind(option); set_part(0); set_message(""); }}>{option}</UiButton>
                ))}
            </div>
            <label>디스코드 공지 초안
                <textarea ref={preview} rows={5} value={value} maxLength={discord_limit} onChange={(event) => {
                    set_drafts((current) => ({...current, [key]: event.target.value}));
                    set_message("");
                }} />
            </label>
            <small>최근 7일의 수정 요약만 불러와요. 이번에 배포한 내용만 남기고 복사해 주세요.</small>
            <div className="support_toolbar">
                {pages.length > 1 && <div role="group" aria-label="공지 초안 페이지">
                    <UiButton ui_kind="compact" disabled={!part} onClick={() => { set_part(part - 1); set_message(""); }}>이전 초안</UiButton>
                    <span> {part + 1} / {pages.length} </span>
                    <UiButton ui_kind="compact" disabled={part >= pages.length - 1}
                        onClick={() => { set_part(part + 1); set_message(""); }}>다음 초안</UiButton>
                </div>}
                <UiButton ui_kind="compact" disabled={!value.trim()} onClick={copy}>공지 복사</UiButton>
            </div>
            {message && <p role="status">{message}</p>}
        </div>
    );
}

function SupportInbox() {
    const [scope, set_scope] = useState("open");
    const [page, set_page] = useState(0);
    const [revision, set_revision] = useState(0);
    const [inbox, set_inbox] = useState(null);
    const [loading, set_loading] = useState(true);
    const [error, set_error] = useState("");
    const [reviewing, set_reviewing] = useState(null);
    const [discord_items, set_discord_items] = useState(null);
    const [loading_discord, set_loading_discord] = useState(false);

    useEffect(() => {
        let active = true;
        set_loading(true);
        set_error("");
        request(`inbox?scope=${scope}&page=${page}`, undefined, true, "support")
            .then((result) => { if (active) set_inbox(result); })
            .catch((failure) => { if (active) set_error(failure.message); })
            .finally(() => { if (active) set_loading(false); });
        return () => { active = false; };
    }, [scope, page, revision]);

    async function review(id, reviewed) {
        set_reviewing(id);
        set_error("");
        try {
            await request("review", { id, reviewed }, true, "support");
            set_revision((value) => value + 1);
        } catch (failure) {
            set_error(failure.message);
        } finally {
            set_reviewing(null);
        }
    }

    async function resolve(id, summary) {
        set_reviewing(id);
        set_error("");
        try {
            await request("resolve", { id, summary }, true, "support");
            set_inbox((current) => current ? {...current, items: current.items.map((item) => item.id === id
                ? {...item, has_capture: false, resolved_at: new Date().toISOString(), fix_summary: summary}
                : item)} : current);
            set_revision((value) => value + 1);
        } catch (failure) {
            set_error(failure.message);
        } finally {
            set_reviewing(null);
        }
    }

    async function open_discord() {
        if (discord_items !== null) {
            set_discord_items(null);
            return;
        }
        set_loading_discord(true);
        set_error("");
        try {
            const { items } = await request("history", undefined, true, "support");
            const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
            set_discord_items(items.filter((item) => Date.parse(item.resolved_at) >= cutoff));
        } catch (failure) {
            set_error(failure.message);
        } finally {
            set_loading_discord(false);
        }
    }

    async function download_history() {
        set_error("");
        try {
            const { items } = await request("history", undefined, true, "support");
            const clean = (value) => value.replace(/[\r\n]+/g, " ").replace(/[<>]/g, (char) => char === "<" ? "&lt;" : "&gt;")
                .replace(/[\\`*_\[\]#]/g, (char) => "\\" + char);
            const lines = ["# 파스텔 마작 수정 히스토리", "", ...items.map((item) =>
                `- ${date_format.format(new Date(item.resolved_at))} · ${categories[item.category]}: ${clean(item.fix_summary)}`), ""];
            const link = document.createElement("a");
            const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" }));
            link.href = url;
            link.download = "pastel_mahjong_fix_history.md";
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch (failure) {
            set_error(failure.message);
        }
    }

    return (
        <section className="support_inbox" aria-label="운영자 문의함">
            <div className="support_toolbar">
                <h3>운영자 문의함</h3>
                <UiButton ui_kind="compact" onClick={download_history}>히스토리 다운로드</UiButton>
                <UiButton ui_kind="compact" onClick={open_discord} disabled={loading_discord}
                    aria-expanded={discord_items !== null}>
                    {discord_items !== null ? "디스코드 초안 닫기" : "디스코드 공지 만들기"}
                </UiButton>
                <div className="hall_filter">
                    <span>접수 상태</span>
                    <HallSelect value={scope} label="접수 상태" options={[["open", "처리 전"], ["all", "전체"]]}
                        on_change={(value) => { set_scope(value); set_page(0); }} />
                </div>
            </div>
            {error && <p role="alert">{error}</p>}
            {discord_items !== null && <DiscordNotice items={discord_items} />}
            {loading && <p role="status">문의 내역을 불러오는 중이에요.</p>}
            {!loading && !error && inbox?.items.length === 0 && <p>이 페이지에 표시할 문의가 없어요.</p>}
            {!error && inbox?.items.map((item) => (
                <details className="support_ticket" key={item.id}>
                    <summary>
                        <small>{categories[item.category]} · {item.resolved_at ? "수정 반영" : item.reviewed_at ? "확인함" : "미확인"}</small>
                        <strong>{item.subject}</strong>
                    </summary>
                    <time dateTime={item.created_at}>{date_format.format(new Date(item.created_at))}</time>
                    <p>{item.body}</p>
                    {item.has_capture && <CapturePreview id={item.id} />}
                    {item.resolved_at ? <p><strong>수정 내역:</strong> {item.fix_summary}</p> : <>
                    <UiButton ui_kind="compact" disabled={Boolean(reviewing)}
                        onClick={() => review(item.id, !item.reviewed_at)}>
                        {item.reviewed_at ? "미확인으로 이동" : "확인 처리"}
                    </UiButton>
                    <FixSummary disabled={Boolean(reviewing)} on_resolve={(summary) => resolve(item.id, summary)} />
                    </>}
                </details>
            ))}
            {(page > 0 || inbox?.has_next) && (
                <div className="support_toolbar">
                    <UiButton ui_kind="compact" disabled={loading || page === 0} onClick={() => set_page(page - 1)}>이전</UiButton>
                    <span>{page + 1}</span>
                    <UiButton ui_kind="compact" disabled={loading || !inbox?.has_next} onClick={() => set_page(page + 1)}>다음</UiButton>
                </div>
            )}
        </section>
    );
}

export default function SettingsSupport() {
    const [category, set_category] = useState("feature");
    const [subject, set_subject] = useState("");
    const [body, set_body] = useState("");
    const [error, set_error] = useState("");
    const [capture, set_capture] = useState(null);
    const [compressing, set_compressing] = useState(false);
    const capture_generation = useRef(0);
    const [receipt, set_receipt] = useState(null);
    const [access, set_access] = useState(null);
    const [loading_access, set_loading_access] = useState(false);
    const [busy, set_busy] = useState(false);
    const [inbox_open, set_inbox_open] = useState(false);
    const in_flight = useRef(false);
    const attempt = useRef(null);

    async function load_access(is_current = () => true) {
        set_loading_access(true);
        try {
            const result = await request("access", undefined, true, "support");
            if (is_current()) set_access(result);
        } catch {
            if (is_current()) set_access(false);
        } finally {
            if (is_current()) set_loading_access(false);
        }
    }

    useEffect(() => {
        let active = true;
        load_access(() => active);
        return () => { active = false; };
    }, []);

    async function choose_capture(event) {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        const generation = ++capture_generation.current;
        set_compressing(true);
        set_error("");
        try {
            const image = await compress_capture(file);
            if (generation === capture_generation.current) set_capture(image);
        } catch (failure) {
            if (generation === capture_generation.current) set_error(failure.message);
        } finally {
            if (generation === capture_generation.current) set_compressing(false);
        }
    }

    async function send(event) {
        event.preventDefault();
        if (in_flight.current || compressing) return;
        const clean = { category, subject: subject.trim(), body: body.trim(), capture: category === "bug" ? capture : null };
        if (!clean.subject || !clean.body) {
            set_error("제목과 내용을 모두 적어주세요.");
            return;
        }
        in_flight.current = true;
        set_busy(true);
        set_error("");
        set_receipt(null);
        try {
            const signature = JSON.stringify(clean);
            if (attempt.current?.signature !== signature) {
                attempt.current = { signature, id: crypto.randomUUID() };
            }
            const result = await request("", { ...clean, request_key: attempt.current.id }, true, "support");
            set_receipt(result.id);
            set_subject("");
            set_body("");
            set_capture(null);
            attempt.current = null;
        } catch (failure) {
            const connection_failed = failure instanceof TypeError || failure instanceof SyntaxError || failure.status === 404 || failure.status >= 500;
            set_error(connection_failed ? "문의 접수 서버에 연결하지 못했어요. 적어 둔 내용은 그대로 있으니 다시 시도해 주세요." : failure.message);
        } finally {
            in_flight.current = false;
            set_busy(false);
        }
    }

    return (
        <section className="pastel_support" aria-label="문의 작성">
            <form className="support_form pastel_support_form" onSubmit={send}>
                {access === false && <div className="support_connection" role="status">
                    <div><strong>문의함 연결을 확인하지 못했어요</strong><small>내용을 작성한 뒤 바로 보내기를 시도할 수 있어요.</small></div>
                    <UiButton type="button" ui_kind="compact" disabled={loading_access} onClick={() => load_access()}>{loading_access ? "확인 중" : "다시 확인"}</UiButton>
                </div>}
                <fieldset disabled={busy} aria-label="문의 작성">
                    <div className="pastel_support_category">
                        <span>문의 유형</span>
                        <HallSelect label="문의 유형" value={category} options={Object.entries(categories)} disabled={busy}
                            on_change={(next) => {
                                set_category(next);
                                if (next !== "bug") {
                                    capture_generation.current++;
                                    set_capture(null);
                                    set_compressing(false);
                                }
                            }} />
                    </div>
                    <div className="pastel_support_topic">
                    <label htmlFor="support_subject">제목</label>
                    <output aria-hidden="true">{subject.length} / 80</output>
                    <input className="ui_textwell" id="support_subject" required maxLength={80} value={subject}
                        onChange={(event) => set_subject(event.target.value)} placeholder="한 줄로 알려주세요" />
                    </div>
                    <div className="pastel_support_note">
                    <label htmlFor="support_body">내용</label>
                    <output aria-hidden="true">{body.length} / 2000</output>
                    <textarea className="ui_textwell" id="support_body" required maxLength={2000} rows={4} value={body}
                        onChange={(event) => set_body(event.target.value)} placeholder={category === "bug"
                            ? "어떤 화면에서 무엇을 눌렀고, 어떻게 됐나요?"
                            : "어떤 기능이 있으면 더 편할까요?"} aria-describedby="support_privacy" />
                    </div>
                    {category === "bug" && <div className="support_attachment">
                        <label htmlFor="support_capture">화면 캡처 (선택)</label>
                        <input type="file" id="support_capture" accept="image/png,image/jpeg,image/webp"
                            onChange={choose_capture} disabled={compressing} />
                        <small>한 장만 받아요. 자동 압축하고 수정 반영 후 삭제돼요.</small>
                        {compressing && <p role="status">캡처 압축 중…</p>}
                        {capture && <figure className="support_capture">
                            <img src={`data:image/jpeg;base64,${capture}`} alt="첨부할 화면 캡처 미리보기" />
                            <UiButton ui_kind="compact" onClick={() => set_capture(null)}>첨부 제거</UiButton>
                        </figure>}
                    </div>}
                </fieldset>
                <footer className="pastel_support_send">
                <small id="support_privacy">문의는 운영자만 볼 수 있어요. 비밀번호나 연락처는 적지 말아주세요.</small>
                {error && <p role="alert">{error}</p>}
                {receipt && <p role="status">접수됐어요. 접수번호: <code>{receipt.slice(0, 8).toUpperCase()}</code></p>}
                <UiButton type="submit" ui_kind="primary" disabled={busy || compressing || !subject.trim() || !body.trim()}>
                    {busy ? "보내는 중" : "문의 보내기"}
                </UiButton>
                </footer>
            </form>
            {access?.can_review && <>
                <UiButton aria-expanded={inbox_open} onClick={() => set_inbox_open(!inbox_open)}>
                    {inbox_open ? "운영자 문의함 닫기" : "운영자 문의함 열기"}
                </UiButton>
                {inbox_open && <SupportInbox />}
            </>}
            </section>
    );
}
