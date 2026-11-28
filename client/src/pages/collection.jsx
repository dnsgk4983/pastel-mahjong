import PageHeader from "../components/page_header";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { use_page_motion } from "../hooks/use_page_motion";
import { skin_categories, skin_catalog, get_equipped_skins, equip_skin, refresh_skins, use_skin_revision, get_rewards } from "../services/skins";

function SkinPreview({ skin }) {
    return (
        <div className={`collection_art collection_art_${skin.category}`} style={{ "--skin_color": skin.color, "--skin_surface": skin.surface, "--skin_edge": skin.edge }} aria-hidden="true">
            <span>{skin.category === "table" ? "東" : skin.symbol}</span>
        </div>
    );
}

export default function Collection() {
    const navigate = useNavigate();
    const page_ref = useRef(null);
    use_skin_revision();
    const equipped = get_equipped_skins();
    const [busy, set_busy] = useState(false);
    const [category, set_category] = useState("profile");
    const [selected_id, set_selected_id] = useState(equipped.profile.id);
    const [notice, set_notice] = useState("");
    const selected = skin_catalog.find((skin) => skin.id === selected_id);
    const is_equipped = equipped[category].id === selected_id;
    use_page_motion(page_ref, ".page_header, .collection_tabs, .collection_list, .collection_preview");

    function change_category(id) {
        set_category(id);
        set_selected_id(equipped[id].id);
        set_notice("");
    }

    useEffect(() => {
        refresh_skins().catch((error) => set_notice(error.message));
    }, []);

    async function apply_skin() {
        set_busy(true);
        try {
            await equip_skin(selected_id);
            set_notice("스킨을 장착했습니다.");
        } catch {
            set_notice("스킨을 저장하지 못했습니다.");
        } finally {
            set_busy(false);
        }
    }

    return (
        <section className="collection" ref={page_ref}>
            <PageHeader title="스킨 보관함" subtitle="COLLECTION" on_back={() => navigate("/lobby")} />
            <nav className="collection_tabs" aria-label="스킨 종류">
                {skin_categories.map((item) => <button key={item.id} aria-pressed={category === item.id} onClick={() => change_category(item.id)}>{item.name}</button>)}
            </nav>
            <div className="collection_content">
                <div className="collection_list">
                    {skin_catalog.filter((skin) => skin.category === category).map((skin) => (
                        <button key={skin.id} className="collection_card" aria-pressed={selected_id === skin.id} onClick={() => { set_selected_id(skin.id); set_notice(""); }}>
                            <SkinPreview skin={skin} />
                            <strong>{skin.name}</strong>
                            <small>{equipped[category].id === skin.id ? "장착 중" : skin.owned ? "보유" : "미보유 · 잠금"}</small>
                        </button>
                    ))}
                </div>
                <aside className="collection_preview">
                    <small>SKIN PREVIEW</small>
                    <SkinPreview skin={selected} />
                    <h2>{selected.name}</h2>
                    <p>{skin_categories.find((item) => item.id === category).name}</p>
                    <button className="collection_equip" disabled={busy || !get_rewards().ready || !selected.owned || is_equipped} onClick={apply_skin}>{is_equipped ? "장착 중" : selected.owned ? "장착하기" : "미보유 스킨"}</button>
                    <p role="status">{notice}</p>
                </aside>
            </div>
        </section>
    );
}
