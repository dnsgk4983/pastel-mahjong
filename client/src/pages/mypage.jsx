import PlayerTitle, { use_player_title } from "../components/player_title";
import PlayerFeatures from "../components/player_features";
import { UiButton } from "../components/ui_controls";
import { UiTab } from "../components/ui_controls";
import ProfilePreview from "../components/profile_preview";
import OshiPicker from "../components/oshi_picker";
import { useSyncExternalStore } from "react";
import { subscribe_auth, get_player } from "../services/auth";
import PageHeader from "../components/page_header";
import { get_equipped_skins, use_skin_revision } from "../services/skins";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { use_page_motion } from "../hooks/use_page_motion";
import { get_profile } from "../services/profile";

import { get_mode_statistics } from "../services/mode_statistics";

export default function Mypage() {
    const page_ref = useRef(null);
    use_page_motion(page_ref, ".page_header, .mypage_card");
    const navigate = useNavigate();
    use_skin_revision();
    const profile_skin = get_equipped_skins().profile;
    const profile = useSyncExternalStore(subscribe_auth, get_player) || get_profile();
    const equipped_title = use_player_title(profile.id, true);
    const [status_open, set_status_open] = useState(false);
    const [preview_open, set_preview_open] = useState(false);
    const [oshi_open, set_oshi_open] = useState(false);
    const [mode, set_mode] = useState("online");
    const [match_data, set_match_data] = useState(null);
    const [match_error, set_match_error] = useState("");
    useEffect(() => {
        let active = true;
        set_match_data(null);
        set_match_error("");
        get_mode_statistics().then((result) => {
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
    const statistics = match_data?.by_mode?.[mode];
    const history = (match_data?.history || []).filter((match) => match.matches?.match_type === mode).slice(0, 20);
    return (
        <section className="mypage" ref={page_ref}>
            <PageHeader title="마이페이지" subtitle="MY PROFILE" on_back={() => navigate("/lobby")} />
            <div className="mypage_content">
                <aside className="mypage_card mypage_identity">
                    <UiButton ui_kind="image" type="button" className="mypage_avatar mypage_avatar_trigger" aria-label="프로필 이미지 확대" aria-haspopup="dialog" onClick={() => set_preview_open(true)}>
                        {profile_skin?.image ? <img src={profile_skin.image} alt="프로필" draggable={false} /> : <span>{profile_skin?.symbol || "✦"}</span>}
                    </UiButton>
                    <h2 className="player_display_name">{profile.oshi?.oshi_mark && <span className="player_display_oshi">{profile.oshi.oshi_mark}</span>}<span className="mypage_name_line"><span className="titled_nickname"><PlayerTitle title={equipped_title} /><span>{profile.nickname || "플레이어"}</span></span><UiButton ui_kind="bare_icon" type="button" aria-label="상태 메시지 수정" onClick={() => set_status_open(true)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20H20 M16 4L20 8L9 19L4 20L5 15Z" /></svg></UiButton></span></h2>
                    <div className="mypage_identity_actions">
                        <PlayerFeatures status_open={status_open} on_status_close={() => set_status_open(false)} />
                        <UiButton ui_kind="action" className="mypage_profile_action" onClick={() => navigate("/collection")}>스킨 보관함 <span>›</span></UiButton>
                        <UiButton ui_kind="action" className="mypage_profile_action" onClick={() => set_oshi_open(true)}>오시 변경 <span>›</span></UiButton>
                    </div>
                </aside>
                <div className="mypage_card">
                    <section className="mypage_statistics" aria-label="대국 전적">
                        <h2>대국 전적</h2>
                        <div className="ui_tab_group mypage_mode_tabs" role="group" aria-label="대국 유형">
                            {[["online", "온라인"], ["friend", "친선전"], ["practice", "AI 연습"]].map(([key, label]) => (
                                <UiTab key={key} aria-pressed={mode === key} onClick={() => set_mode(key)}>{label}</UiTab>
                            ))}
                        </div>
                        {match_error ? <p role="alert">{match_error}</p> : !statistics ? <p>전적 불러오는 중...</p> : (
                            <>
                                <div className="profile_metrics">
                                    <div><small>총 대국</small><strong>{statistics.total_matches}<small> 전</small></strong></div>
                                    <div><small>평균 순위</small><strong>{statistics.total_matches ? ((statistics.first_place + statistics.second_place * 2 + statistics.third_place * 3 + statistics.fourth_place * 4) / statistics.total_matches).toFixed(2) : "0"}</strong></div>
                                    <div><small>1위 비율</small><strong>{statistics.total_matches ? Math.round(statistics.first_place / statistics.total_matches * 100) : 0}%</strong></div>
                                </div>
                                <p>평균 최종 점수: {statistics.total_matches ? Math.round(statistics.total_score / statistics.total_matches).toLocaleString() : "0"}점</p>
                                <div className="mypage_ranks">
                                    {[statistics.first_place, statistics.second_place, statistics.third_place, statistics.fourth_place].map((count, index) => (
                                        <span key={index}><strong>{index + 1}위</strong><span>{count}회</span><small>{statistics.total_matches ? Math.round(count / statistics.total_matches * 100) : 0}%</small></span>
                                    ))}
                                </div>
                                <h3>최근 대국</h3>
                                <div className="mypage_history_heading" aria-hidden="true"><span>대국 유형</span><span>순위</span><span>최종 점수</span><span>획득 재화</span></div>
                                <div className="mypage_history">
                                    {history.length === 0 ? <p>대국 기록이 없습니다.</p> : history.map((match) => (
                                        <div className="mypage_history_row" key={match.match_id}>
                                            <span>{match.matches?.game_mode === "tonpuu" ? "동풍전" : "반장전"}</span>
                                            <span>{match.is_abandoned ? "이탈" : `${match.final_rank}위`}</span>
                                            <span>{match.final_score?.toLocaleString() ?? "0"}점</span>
                                            <span>+{match.reward} 별빛</span>
                                        </div>
                                    ))}
                                </div>
                            </>
                        )}
                    </section>
                </div>
            </div>
            {preview_open && <ProfilePreview skin={profile_skin} on_close={() => set_preview_open(false)} />}
            {oshi_open && <OshiPicker allow_cancel on_close={() => set_oshi_open(false)} />}
        </section>
    );
}
