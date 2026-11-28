import OshiPicker from "../components/oshi_picker";
import { useSyncExternalStore } from "react";
import { subscribe_auth, get_player } from "../services/auth";
import PageHeader from "../components/page_header";
import { get_equipped_skins, use_skin_revision } from "../services/skins";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { use_page_motion } from "../hooks/use_page_motion";
import { get_profile } from "../services/profile";

import { get_matches } from "../services/matches";

export default function Mypage() {
    const page_ref = useRef(null);
    use_page_motion(page_ref, ".page_header, .mypage_card");
    const navigate = useNavigate();
    use_skin_revision();
    const profile_skin = get_equipped_skins().profile;
    const profile = useSyncExternalStore(subscribe_auth, get_player) || get_profile();
    const [oshi_open, set_oshi_open] = useState(false);
    const [match_data, set_match_data] = useState(null);
    const [match_error, set_match_error] = useState("");
    useEffect(() => {
        let active = true;
        set_match_data(null);
        set_match_error("");
        get_matches().then((result) => {
            if (active) {
                set_match_data(result);
            }
        }).catch((error) => {
            if (active) {
                set_match_error(error.message);
            }
        });
        return () => {
            active = false;
        };
    }, [profile.id]);
    const statistics = match_data?.statistics;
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
                    <div className="profile_detail"><small>닉네임</small><strong>{profile.nickname}</strong></div>
                    <button className="profile_link" onClick={() => set_oshi_open(true)}>오시 변경 <span>›</span></button>
                    <button className="profile_link" onClick={() => navigate("/collection")}>보유 스킨 <span>›</span></button>
                    <div className="profile_detail"><small>계정 ID</small><strong>{profile.account_id}</strong></div>
                    <section className="mypage_statistics" aria-label="대국 전적">
                        <h2>대국 전적</h2>
                        {match_error ? <p role="alert">{match_error}</p> : !statistics ? <p>전적 불러오는 중...</p> : (
                            <>
                                <div className="profile_metrics">
                                    <div><small>총 대국</small><strong>{statistics.total_matches}<small> 전</small></strong></div>
                                    <div><small>평균 순위</small><strong>{statistics.total_matches ? ((statistics.first_place + statistics.second_place * 2 + statistics.third_place * 3 + statistics.fourth_place * 4) / statistics.total_matches).toFixed(2) : "—"}</strong></div>
                                    <div><small>1위 비율</small><strong>{statistics.total_matches ? Math.round(statistics.first_place / statistics.total_matches * 100) : 0}%</strong></div>
                                </div>
                                <div className="mypage_ranks">
                                    {[statistics.first_place, statistics.second_place, statistics.third_place, statistics.fourth_place].map((count, index) => (
                                        <span key={index}><strong>{index + 1}위</strong><span>{count}회</span><meter min={0} max={Math.max(1, statistics.total_matches)} value={count} /></span>
                                    ))}
                                </div>
                                <h3>최근 대국</h3>
                                <div className="mypage_history">
                                    {match_data.history.length === 0 ? <p>대국 기록이 없습니다.</p> : match_data.history.map((match) => (
                                        <div className="mypage_history_row" key={match.match_id}>
                                            <span>{match.matches.game_mode === "tonpuu" ? "동풍전" : "반장전"}</span>
                                            <span>{match.is_abandoned ? "이탈" : `${match.final_rank}위`}</span>
                                            <span>{match.final_score?.toLocaleString() ?? "—"}점</span>
                                            <span>+{match.reward} 코인</span>
                                        </div>
                                    ))}
                                </div>
                            </>
                        )}
                    </section>
                </div>
            </div>
            {oshi_open && <OshiPicker on_close={() => set_oshi_open(false)} />}
        </section>
    );
}
