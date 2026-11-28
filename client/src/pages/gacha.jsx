import PageHeader from "../components/page_header";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { use_page_motion } from "../hooks/use_page_motion";
import { draw_skins, refresh_skins, use_skin_revision, get_rewards, skin_catalog, skin_categories } from "../services/skins";

function SkinArt({ skin }) {
    return (
        <div className={`gacha_art gacha_art_${skin.category}`} style={{ "--skin_color": skin.color, "--skin_surface": skin.surface }} aria-hidden="true">
            {skin.category === "table" ? "東" : skin.symbol}
        </div>
    );
}

export default function Gacha() {
    const navigate = useNavigate();
    const page_ref = useRef(null);
    const dialog_ref = useRef(null);
    const catalog_ref = useRef(null);
    const [opening, set_opening] = useState(false);
    use_skin_revision();
    const { balance, ready } = get_rewards();
    const pending_ref = useRef(null);
    const busy_ref = useRef(false);
    const [busy, set_busy] = useState(false);
    const [results, set_results] = useState([]);
    const [notice, set_notice] = useState("");
    use_page_motion(page_ref, ".page_header, .gacha_banner, .gacha_actions");

    useEffect(() => {
        refresh_skins().catch((error) => set_notice(error.message));
    }, []);

    async function draw(count) {
        if (busy_ref.current) {
            return;
        }
        busy_ref.current = true;
        set_busy(true);
        try {
            const pending = pending_ref.current || { count, id: crypto.randomUUID() };
            pending_ref.current = pending;
            set_results(await draw_skins(pending.count, pending.id));
            pending_ref.current = null;
            set_notice("");
            set_opening(true);
            dialog_ref.current?.showModal();
        } catch (error) {
            set_notice(`${error.message} 동일 요청으로 다시 시도할 수 있습니다.`);
        } finally {
            busy_ref.current = false;
            set_busy(false);
        }
    }

    return (
        <section className="gacha" ref={page_ref}>
            <PageHeader title="별빛공방" subtitle="STARLIGHT ATELIER" on_back={() => navigate("/lobby")}>
                <span className="gacha_balance">✦ {balance.toLocaleString()}</span>
            </PageHeader>
            <div className="gacha_banner">
                <div className="atelier_caption">
                    <small>✦ STARLIGHT COLLECTION</small>
                    <button onClick={() => catalog_ref.current?.showModal()}>획득 가능 스킨 ›</button>
                </div>
                <div className="atelier_stage" aria-hidden="true">
                    <svg viewBox="0 0 480 320" className="atelier_art">
                        <defs>
                            <linearGradient id="atelier_box" x2="1" y2="1">
                                <stop stopColor="#e5efff" />
                                <stop offset="1" stopColor="#5776b6" />
                            </linearGradient>
                        </defs>
                        <g className="atelier_orbit" fill="none" stroke="#c9dcff">
                            <circle cx="240" cy="150" r="126" strokeDasharray="170 40 200 45 290 47" />
                            <circle cx="240" cy="150" r="102" strokeDasharray="110 35 160 40 220 76" />
                        </g>
                        <ellipse cx="240" cy="260" rx="105" ry="13" fill="none" stroke="#b8d0ff" />
                        <g className="atelier_chest" stroke="#dceaff" strokeWidth="2" strokeLinejoin="round">
                            <path d="M155 133 L200 95 L326 115 L283 155 Z" fill="#b4c9ee" />
                            <path d="M155 133 L283 155 L283 232 L155 207 Z" fill="url(#atelier_box)" />
                            <path d="M283 155 L326 115 L326 190 L283 232 Z" fill="#39578e" />
                            <path d="M155 156 L283 179 L326 139" fill="none" />
                            <path d="M219 157 L231 175 L219 193 L207 175 Z" fill="#f2f6ff" />
                        </g>
                        <g fill="#e9f1ff" fontSize="22">
                            <text x="85" y="95">✦</text><text x="365" y="78">✧</text><text x="375" y="220">✦</text><text x="100" y="230">✧</text>
                        </g>
                    </svg>
                </div>
                <div className="atelier_title"><h2>별빛이 깃든 작은 보물</h2><p>프로필 · 마작판 · 패 뒷면</p></div>
            </div>
            <div className="gacha_actions">
                <p>기본 제외 6종 동일 확률 · 중복 획득 가능</p>
                <div className="gacha_buttons">
                    {[1, 10, 0].map((count) => <button key={count} disabled={busy || !ready || (pending_ref.current ? pending_ref.current.count !== count : balance < (count || 1) * 100)} onClick={() => draw(count)}><strong>{pending_ref.current?.count === count ? "다시 시도" : count === 0 ? "최대 뽑기" : `${count}회 뽑기`}</strong><span>✦ {(count === 0 ? Math.floor(balance / 100) * 100 : count * 100).toLocaleString()}</span></button>)}
                </div>
                <p role="status">{notice || "무료 재화 · 실제 결제 없음"}</p>
            </div>
            <dialog className="gacha_dialog" ref={dialog_ref}>
                <h2>획득 결과</h2>
                {opening && <button className="atelier_skip" onClick={() => set_opening(false)}>연출 건너뛰기</button>}
                <div className={`gacha_results ${opening ? "atelier_reveal" : ""}`}>
                    {results.map(({ skin, duplicate }, index) => (
                        <div className="gacha_result" key={index}>
                            <SkinArt skin={skin} />
                            <strong>{skin.name}</strong>
                            <small>{skin_categories.find((item) => item.id === skin.category).name}</small>
                            <small>{duplicate ? "중복" : "NEW"}</small>
                        </div>
                    ))}
                </div>
                <button className="gacha_collection" onClick={() => {
                    set_opening(false);
                    dialog_ref.current.close();
                }}>확인</button>
            </dialog>
            <dialog className="gacha_dialog" ref={catalog_ref}>
                <h2>획득 가능 스킨</h2>
                <div className="gacha_results">
                    {skin_catalog.filter((skin) => !skin.id.endsWith("_default")).map((skin) => (
                        <div className="gacha_result" key={skin.id}>
                            <SkinArt skin={skin} />
                            <strong>{skin.name}</strong>
                            <small>{skin_categories.find((item) => item.id === skin.category).name}</small>
                        </div>
                    ))}
                </div>
                <button onClick={() => catalog_ref.current?.close()}>닫기</button>
            </dialog>
        </section>
    );
}
