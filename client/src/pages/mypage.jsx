import OshiPicker from "../components/oshi_picker";
import { useSyncExternalStore } from "react";
import { subscribe_auth, get_player } from "../services/auth";
import PageHeader from "../components/page_header";
import { get_equipped_skins, use_skin_revision } from "../services/skins";
import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { use_page_motion } from "../hooks/use_page_motion";
import { get_profile } from "../services/profile";

export default function Mypage() {
    const page_ref = useRef(null);
    use_page_motion(page_ref, ".page_header, .mypage_card");
    const navigate = useNavigate();
    use_skin_revision();
    const profile_skin = get_equipped_skins().profile;
    const profile = useSyncExternalStore(subscribe_auth, get_player) || get_profile();
    const [oshi_open, set_oshi_open] = useState(false);
    return (
        <section className="mypage" ref={page_ref}>
            <PageHeader title="마이페이지" subtitle="MY PROFILE" on_back={() => navigate("/lobby")} />
            <div className="mypage_content">
                <aside className="mypage_card mypage_identity">
                    <span className="mypage_avatar" style={{ background: profile_skin.color }} aria-hidden="true">{profile_skin.symbol}</span>
                    <h2 className="player_display_name">{profile.oshi?.oshi_mark && <span className="player_display_oshi">{profile.oshi.oshi_mark}</span>}<span>{profile.nickname || "플레이어"}</span></h2>
                    <button onClick={() => navigate("/collection")}>프로필 스킨 변경</button>
                </aside>
                <div className="mypage_card">
                    <h2>프로필 설정</h2>
                    <label htmlFor="mypage_nickname">닉네임</label>
                    <input id="mypage_nickname" value={profile.nickname} readOnly />
                    <button onClick={() => set_oshi_open(true)}>오시 변경</button>
                    <p>계정 ID: {profile.account_id}</p>
                </div>
            </div>
            {oshi_open && <OshiPicker on_close={() => set_oshi_open(false)} />}
        </section>
    );
}
