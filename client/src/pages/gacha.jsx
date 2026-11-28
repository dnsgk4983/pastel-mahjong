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
            <PageHeader title="스킨 뽑기" subtitle="GACHA" on_back={() => navigate("/lobby")}>
                <span className="gacha_balance">✦ {balance.toLocaleString()}</span>
            </PageHeader>
            <div className="gacha_banner">
                <div className="gacha_copy">
                    <small>PASTEL COLLECTION</small>
                    <h2>나만의 작은 세계</h2>
                    <p>새로운 스킨으로 대국을 꾸며보세요.</p>
                </div>
                <div className="gacha_showcase">
                    {skin_catalog.filter((skin) => skin.id.endsWith("_mint")).map((skin) => (
                        <div key={skin.id}><SkinArt skin={skin} /><small>{skin_categories.find((item) => item.id === skin.category).name}</small></div>
                    ))}
                </div>
            </div>
            <div className="gacha_actions">
                <p>기본 제외 6종 동일 확률 · 중복 획득 시 20 재화 반환</p>
                <div className="gacha_buttons">
                    {[1, 10].map((count) => <button key={count} disabled={busy || !ready || (pending_ref.current ? pending_ref.current.count !== count : balance < count * 100)} onClick={() => draw(count)}><strong>{pending_ref.current?.count === count ? "다시 시도" : `${count}회 뽑기`}</strong><span>✦ {count * 100}</span></button>)}
                </div>
                <p role="status">{notice || "테스트 전용 무료 재화 · 실제 결제 없음"}</p>
            </div>
            <dialog className="gacha_dialog" ref={dialog_ref}>
                <h2>획득 결과</h2>
                <div className="gacha_results">
                    {results.map(({ skin, duplicate }, index) => (
                        <div className="gacha_result" key={index}>
                            <SkinArt skin={skin} />
                            <strong>{skin.name}</strong>
                            <small>{skin_categories.find((item) => item.id === skin.category).name}</small>
                            <small>{duplicate ? "중복 · +20" : "NEW"}</small>
                        </div>
                    ))}
                </div>
                <button className="gacha_collection" onClick={() => dialog_ref.current.close()}>확인</button>
            </dialog>
        </section>
    );
}
