import SceneTrails from "../components/scene_trails";
import HallSelect from "../components/hall_select";
import { UiButton, UiCheckbox } from "../components/ui_controls";
import { show_toast } from "../components/toast_host";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import PageHeader from "../components/page_header";
import { group_skins, skin_display_name } from "../config/skin_generations";
import SkinArt from "../components/skin_art";
import { skin_catalog, skin_categories, get_equipped_skins, get_rewards, refresh_skins, equip_skin, use_skin_revision } from "../services/skins";
import "../styles/pages/_pastel_skin_stages.scss";

function catalog_skin_name(skin) {
    const name = skin_display_name(skin);
    return skin.season === "christmas_2026" ? name.replace(/\s*·\s*크리스마스\s*$/u, "") : name;
}

export default function Collection() {
    const navigate = useNavigate();
    const [category, set_category] = useState("profile");
    const [selected_id, set_selected_id] = useState(null);
    const [owned_only, set_owned_only] = useState(false);
    const [busy, set_busy] = useState(false);
    const lock = useRef(false);
    const register = useRef(null);
    use_skin_revision();

    const equipped_skins = get_equipped_skins();
    const equipped = equipped_skins[category];
    const all = skin_catalog.filter((skin) => skin.category === category && skin.is_active !== false && (!/_(mint|sakura)$/.test(skin.id) || skin.owned));
    const groups = group_skins(all.filter((skin) => !owned_only || skin.owned));
    const items = groups.flatMap((group) => group.items);
    const selected = items.find((skin) => skin.id === selected_id) || items.find((skin) => skin.id === equipped?.id) || items[0];
    const active = Boolean(selected && selected.id === equipped?.id);
    const owned_count = all.filter((skin) => skin.owned).length;
    const category_name = skin_categories.find((item) => item.id === category)?.name;
    const selected_group = groups.find((group) => group.items.includes(selected))?.name;
    const action_disabled = active || busy || (selected?.owned && !get_rewards().ready);

    useEffect(() => {
        refresh_skins().catch((error) => show_toast(error.message, "error"));
    }, []);

    function select_category(id, skin_id = null) {
        if (busy) return;
        set_category(id);
        set_selected_id(skin_id);
        register.current?.scrollTo(0, 0);
    }

    async function apply(skin = selected) {
        if (lock.current || !skin?.owned || skin.id === get_equipped_skins()[skin.category]?.id || !get_rewards().ready) return;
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

    function status(skin) {
        return equipped?.id === skin.id ? "장착 중" : skin.owned ? "보유 중" : "미보유";
    }

    return (
        <section className="pastel_scene pastel_collection vault_scene">
            <SceneTrails studio />
            <PageHeader centered title="스킨 보관함" on_back={() => navigate("/lobby")}>
                <span className="skin_census"><b>{owned_count}</b> / {all.length}종 보유</span>
            </PageHeader>
            <div className="cabinet_floor">
                <div className="cabinet_case">
                    <section className="cabinet_shelf" aria-labelledby="cabinet_shelf_title">
                        <h2 id="cabinet_shelf_title">장착 중</h2>
                        <div className="cabinet_slots">
                            {skin_categories.map((item) => {
                                const skin = equipped_skins[item.id];
                                return (
                                    <button type="button" key={item.id} disabled={busy} className="cabinet_slot"
                                        aria-label={`장착 중인 ${item.name}: ${skin_display_name(skin)}`}
                                        onClick={() => select_category(item.id, skin.id)}>
                                        <SkinArt skin={skin} />
                                        <span><small>{item.name}</small><strong>{skin_display_name(skin)}</strong></span>
                                    </button>
                                );
                            })}
                        </div>
                    </section>
                    <div className="cabinet_catalog_controls">
                        <h2>수집품</h2>
                        <div className="cabinet_filter_controls">
                            <HallSelect className="cabinet_category" label="스킨 종류" value={category} disabled={busy}
                                options={skin_categories.map((item) => [item.id, item.name])} on_change={select_category} />
                            <UiCheckbox className="skin_filter" checked={owned_only} onChange={(event) => set_owned_only(event.target.checked)}>보유만 보기</UiCheckbox>
                        </div>
                    </div>
                    <section ref={register} className="cabinet_inventory" aria-label="보관한 스킨">
                        {groups.map((group) => (
                            <section key={`${category}-${group.name}`}>
                                <h3>{group.name}</h3>
                                <div className="cabinet_items">
                                    {group.items.map((skin) => (
                                        <button type="button" className="cabinet_item" key={skin.id} aria-current={selected?.id === skin.id || undefined}
                                            aria-label={`${catalog_skin_name(skin)}, ${status(skin)}`} disabled={busy}
                                            data-status={status(skin)} onClick={() => set_selected_id(skin.id)}
                                            onDoubleClick={(event) => {
                                                if (!skin.owned) return;
                                                event.preventDefault();
                                                apply(skin);
                                            }}>
                                            <SkinArt skin={skin} />
                                            <span>{catalog_skin_name(skin)}</span>
                                            <small>{status(skin)}</small>
                                        </button>
                                    ))}
                                </div>
                            </section>
                        ))}
                        {!items.length && <p>보유한 스킨이 없어요.</p>}
                    </section>
                </div>
                <section className="skin_showroom cabinet_display" aria-labelledby="inventory_skin_name">
                    <div className="skin_lightwell" aria-hidden="true">
                        <svg className="cabinet_preview_orbit" viewBox="0 0 100 100" focusable="false" fill="none">
                            <g>
                                <circle cx="50" cy="50" r="47.5" pathLength="100" strokeDasharray="15 32 9 44" />
                                <circle cx="50" cy="2.5" r=".65" fill="currentColor" />
                            </g>
                        </svg>
                        {selected && <SkinArt key={selected.id} skin={selected} />}
                    </div>
                    <div className="skin_caption">
                        <div aria-live="polite" aria-atomic="true">
                            <p className="skin_origin">{selected_group || category_name}</p>
                            <h2 id="inventory_skin_name">{selected ? catalog_skin_name(selected) : "보유한 스킨 없음"}</h2>
                        </div>
                        {selected && (
                            <div className="cabinet_equip">
                                <p className="skin_availability" data-status={status(selected)}>{active && <span aria-hidden="true">✓ </span>}{status(selected)}</p>
                                {!active && <UiButton ui_kind={selected.owned ? "primary" : "action"} className={selected.owned ? "cabinet_equip_action" : "cabinet_visit_action"} disabled={action_disabled} onClick={() => {
                                    if (selected.owned) apply();
                                    else navigate("/gacha");
                                }}>
                                    {busy ? "장착 확인 중…" : selected.owned ? "장착하기" : "별빛공방으로 이동"}
                                </UiButton>}
                            </div>
                        )}
                    </div>
                </section>
            </div>
        </section>
    );
}
