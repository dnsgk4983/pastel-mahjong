import { UiButton } from "../components/ui_controls";
import FallingStars from "../components/falling_stars";
import { UiTab } from "../components/ui_controls";
import { show_toast } from "../components/toast_host";
import { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import "../styles/pages/_inventory_room.scss";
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
    const lock = useRef(false);
    use_skin_revision();
    const equipped = get_equipped_skins();
    const all = skin_catalog.filter((skin) => skin.category === category && skin.is_active !== false && (!/_(mint|sakura)$/.test(skin.id) || skin.owned));
    const items = group_skins(all.filter((skin) => !owned_only || skin.owned)).flatMap((group) => group.items);
    const selected = items.find((skin) => skin.id === selected_id) || items.find((skin) => skin.id === equipped[category]?.id) || items[0];
    const active = selected?.id === equipped[category]?.id;
    useEffect(() => { refresh_skins().catch((error) => show_toast(error.message, "error")); }, []);
    async function apply(skin = selected) {
        if (lock.current || !skin?.owned || skin.id === get_equipped_skins()[category]?.id || !get_rewards().ready) return;
        lock.current = true;
        set_busy(true);
        try {
            await equip_skin(skin.id);
            show_toast("스킨 장착 완료");
        } catch (error) {
            show_toast(error.message, "error");
        } finally {
            lock.current = false;
            set_busy(false);
        }
    }
    return (
        <section className="inventory_room starlight_inventory">
            <FallingStars />
            <PageHeader title="스킨 보관함" on_back={() => navigate("/lobby")} />
            <div className="inventory_layout">
                <main className="inventory_display">
                    <nav className="ui_tab_group inventory_tabs" aria-label="스킨 종류">
                        {skin_categories.map((item) => (
                            <UiTab key={item.id} disabled={busy} aria-pressed={category === item.id} onClick={() => { set_category(item.id); set_selected_id(null); }}>
                                {item.name}
                            </UiTab>
                        ))}
                    </nav>
                    <div className="inventory_summary">
                        <div><h2>{all.filter((skin) => skin.owned).length} / {all.length} 보유</h2></div>
                        <label><input type="checkbox" checked={owned_only} onChange={(event) => set_owned_only(event.target.checked)} /> 보유만 보기</label>
                    </div>
                    <div className="inventory_scroll" key={category}>
                        {!items.length && <p>표시할 스킨이 없습니다.</p>}
                        {group_skins(items).map((group) => (
                            <section className="inventory_group" key={group.name}>
                                <h3>{group.name}</h3>
                                <div className="inventory_tiles">
                                    {group.items.map((skin) => (
                                        <UiButton ui_kind="surface" key={skin.id} disabled={busy} aria-pressed={selected?.id === skin.id} className={`${skin.owned ? "inventory_owned" : "inventory_locked"}${equipped[category]?.id === skin.id ? " inventory_equipped" : ""}`} onClick={() => { set_selected_id(skin.id); }} onDoubleClick={() => apply(skin)}>
                                            <SkinArt skin={skin} />
                                            {equipped[category]?.id === skin.id && <span className="inventory_check" aria-label="장착 중">✓</span>}
                                            <strong>{skin_display_name(skin)}</strong>
                                            <small>{equipped[category]?.id === skin.id ? "✓ 장착 중" : skin.owned ? "보유" : "미보유"}</small>
                                        </UiButton>
                                    ))}
                                </div>
                            </section>
                        ))}
                    </div>
                </main>
                <aside className="inventory_detail">
                    
                    {selected && (
                        <>
                            <div className="inventory_preview_scene">
                                <div className={`inventory_stage ${selected.owned ? "" : "inventory_locked"}`} key={selected.id}>
                                <SkinArt skin={selected} />
                                </div>
                            </div>
                            <div className="inventory_detail_info">
                                <h2>{skin_display_name(selected)}</h2>
                                {!active && <p>{selected.owned ? "보유 중" : "미보유"}</p>}
                                <UiButton ui_kind="action" type="button" disabled={active || busy || (selected.owned && !get_rewards().ready)} onClick={() => selected.owned ? apply() : navigate("/gacha")}>
                                    {active ? "장착 중" : selected.owned ? "장착하기" : "별빛공방 바로가기"}
                                </UiButton>
                            </div>
                        </>
                    )}
                </aside>
            </div>
        </section>
    );
}
