import { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import PageHeader from "../components/page_header";
import { group_skins, skin_display_name } from "../config/skin_generations";
import SkinArt from "../components/skin_art";
import { skin_catalog, skin_categories, get_equipped_skins, get_rewards, refresh_skins, equip_skin, use_skin_revision } from "../services/skins";

export default function Collection() {
    const navigate = useNavigate();
    const [category, set_category] = useState("profile");
    const [selected_id, set_selected_id] = useState(null);
    const [owned_only, set_owned_only] = useState(false);
    const [busy, set_busy] = useState(false);
    const [notice, set_notice] = useState("");
    const lock = useRef(false);
    use_skin_revision();
    const equipped = get_equipped_skins();
    const all = skin_catalog.filter((skin) => skin.category === category && skin.is_active !== false && (!/_(toa|rang|hiyori|mary)$/.test(skin.id)) && (!/_(mint|sakura)$/.test(skin.id) || skin.owned));
    const items = group_skins(all.filter((skin) => !owned_only || skin.owned)).flatMap((group) => group.items);
    const selected = items.find((skin) => skin.id === selected_id) || items.find((skin) => skin.id === equipped[category]?.id) || items[0];
    const active = selected?.id === equipped[category]?.id;
    useEffect(() => { refresh_skins().catch((error) => set_notice(error.message)); }, []);
    async function apply(skin = selected) {
        if (lock.current || !skin?.owned || skin.id === get_equipped_skins()[category]?.id || !get_rewards().ready) return;
        lock.current = true;
        set_busy(true);
        try {
            await equip_skin(skin.id);
            set_notice("장착 완료");
        } catch (error) {
            set_notice(error.message);
        } finally {
            lock.current = false;
            set_busy(false);
        }
    }
    return (
        <section className="collection skin_workspace collection_book_v2">
            <PageHeader title="스킨 보관함" subtitle="COLLECTION" on_back={() => navigate("/lobby")} />
            <nav className="atelier_tabs">{skin_categories.map((item) => <button key={item.id} disabled={busy} aria-pressed={category === item.id} onClick={() => { set_category(item.id); set_selected_id(null); set_notice(""); }}><span className="collection_tab_symbol" aria-hidden="true">{item.symbol}</span><strong>{item.name}</strong></button>)}</nav>
            <div className="atelier_body">
                <aside className="atelier_showcase">
                    
                    {selected && (
                        <>
                            <div className={`atelier_hero ${selected.owned ? "" : "atelier_hero_locked"}`} key={selected.id}>
                                <SkinArt skin={selected} />
                                {!selected.owned && (
                                    <span className="atelier_preview_lock" aria-label="미보유">
                                        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7">
                                            <rect x="5" y="10" width="14" height="11" rx="3" />
                                            <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                                        </svg>
                                    </span>
                                )}
                            </div>
                            <h2>{skin_display_name(selected)}</h2>
                            {active ? (
                                <span className="atelier_equipped_status">✓ 장착 완료</span>
                            ) : (
                                <button className="atelier_preview_action" type="button" disabled={busy || (selected.owned && !get_rewards().ready)} onClick={() => selected.owned ? apply() : navigate("/gacha")}>
                                    {selected.owned ? "장착하기" : "별빛공방 바로가기"}
                                    <span aria-hidden="true">›</span>
                                </button>
                            )}
                        </>
                    )}
                    {notice && <p role="status">{notice}</p>}
                </aside>
                <div className="atelier_gallery">
                    <div className="atelier_heading"><h2>{all.filter((skin) => skin.owned).length} / {all.length} 보유</h2><label className="collection_filter"><input type="checkbox" checked={owned_only} onChange={(event) => set_owned_only(event.target.checked)} /><span className="collection_switch" aria-hidden="true" /><span>보유만 보기</span></label></div>
                    <div className="atelier_book">{!items.length && <p className="workspace_empty">표시할 스킨이 없습니다.</p>}{group_skins(items).map((group) => <section className="atelier_generation" key={group.name}><header><h3>{group.name}</h3><small>{all.filter((skin) => skin.owned && group_skins([skin])[0]?.name === group.name).length} / {all.filter((skin) => group_skins([skin])[0]?.name === group.name).length} 보유</small></header><div className="atelier_grid">{group.items.map((skin) => <button className={`${skin.owned ? "atelier_owned" : "atelier_locked"} ${equipped[category]?.id === skin.id ? "atelier_card_equipped" : ""}`} key={skin.id} disabled={busy} aria-pressed={selected?.id === skin.id} onClick={() => { set_selected_id(skin.id); set_notice(""); }} onDoubleClick={() => apply(skin)}><div className="atelier_card_art"><SkinArt skin={skin} />{!skin.owned && <span className="atelier_lock" aria-label="미보유"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg></span>}</div><strong>{skin_display_name(skin)}</strong><small>{equipped[category]?.id === skin.id ? "장착 중" : skin.owned ? "보유" : "미보유"}</small></button>)}</div></section>)}</div>
                </div>
            </div>
        </section>
    );
}
