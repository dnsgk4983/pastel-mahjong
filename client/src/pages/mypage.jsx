import SceneTrails from "../components/scene_trails";
import { ProfileFrame, profile_frame_attributes } from "../components/profile_frame";
import PlayerTitle, { use_player_title } from "../components/player_title";
import PlayerFeatures from "../components/player_features";
import { UiButton } from "../components/ui_controls";
import PageHeader from "../components/page_header";
import ProfilePreview from "../components/profile_preview";
import OshiPicker from "../components/oshi_picker";
import { useSyncExternalStore } from "react";
import { subscribe_auth, get_player } from "../services/auth";
import StarGauge from "../components/star_gauge";
import HallSelect from "../components/hall_select";
import { get_display_profile, resolve_profile_member, refresh_skins, use_skin_revision } from "../services/skins";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "../styles/pages/_pastel_skin_stages.scss";
import "../styles/pages/_profile_passport.scss";
import { get_profile } from "../services/profile";

import { get_mode_statistics } from "../services/mode_statistics";

const command_paths = {
    title: "M8 13v7l4-2 4 2v-7M17 9a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z",
    oshi: "M12 20l-7-7a4.3 4.3 0 0 1 6.2-6l.8.8.8-.8a4.3 4.3 0 0 1 6.2 6Z",
    skin: "M8 5H5v3m11-3h3v3M5 16v3h3m11-3v3h-3M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM7.5 17c.6-2 2.2-3 4.5-3s3.9 1 4.5 3",
    settings: "M4 7h4m4 0h8M4 12h9m4 0h3M4 17h2m4 0h10M8 5v4m9 1v4m-7 1v4"
};

function PassportCommandIcon({ kind }) {
    return (
        <svg className="passport_command_icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
            <path d={command_paths[kind]} />
        </svg>
    );
}

export default function Mypage() {
    const navigate = useNavigate();
    use_skin_revision();
    const profile = useSyncExternalStore(subscribe_auth, get_player) || get_profile();
    const identity_member = resolve_profile_member(profile.oshi?.id, profile.oshi_id, profile.oshi?.name);
    const profile_skin = get_display_profile(profile);
    const profile_frame = profile_frame_attributes(profile_skin);
    const equipped_title = use_player_title(profile.id, true);
    const [status_message, set_status_message] = useState("");
    const [status_open, set_status_open] = useState(false);
    const [preview_open, set_preview_open] = useState(false);
    const [oshi_open, set_oshi_open] = useState(false);
    const [mode, set_mode] = useState("online");
    const [match_data, set_match_data] = useState(null);
    const [match_error, set_match_error] = useState("");
    useEffect(() => {
        if (!profile.id) return;
        refresh_skins().catch(() => {});
    }, [profile.id]);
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
    const identity_accent = identity_member?.stage_color;
    const statistics = match_data?.by_mode?.[mode];
    const reported_total = statistics?.total_matches;
    const total_known = typeof reported_total === "number" && Number.isInteger(reported_total) && reported_total >= 0;
    const total = total_known ? reported_total : 0;
    const ranks = [statistics?.first_place, statistics?.second_place, statistics?.third_place, statistics?.fourth_place]
        .map((count) => Number(count) || 0);
    const percent = (count) => total ? Math.round(count * 100 / total) : 0;
    const average_rank = total ? (ranks.reduce((sum, count, index) => sum + count * (index + 1), 0) / total).toFixed(2) : "—";
    const average_score = total ? `${Math.round((Number(statistics?.total_score) || 0) / total).toLocaleString()}점` : "—";
    const history = (match_data?.history || []).filter((match) => match.matches?.match_type === mode).slice(0, 20);

    const mode_name = { online: "온라인", friend: "친선전", practice: "AI 연습" }[mode];

    return (
        <section className="client_screen profile_station" style={identity_accent ? { "--passport_character": identity_accent } : undefined}>
            <SceneTrails studio />
            <PageHeader centered title="마이페이지" on_back={() => navigate("/lobby")} />
            <div className="record_hall">
                <section className="profile_passport" aria-label="내 프로필">
                    <div className="passport_identity">
                        <UiButton ui_kind="image" className="passport_portrait" aria-label="프로필 이미지 확대" aria-haspopup={profile_skin?.image ? "dialog" : undefined} disabled={!profile_skin?.image} {...profile_frame} onClick={() => set_preview_open(true)}>
                            <ProfileFrame kind={profile_frame["data-profile-frame"]} member={profile_frame["data-profile-member"]} />
                            {profile_skin?.image ? <img src={profile_skin.image} alt="" draggable={false} /> : <span aria-hidden="true">{profile.nickname?.trim().slice(0, 1)}</span>}
                        </UiButton>
                        <div className="passport_details">
                            <h2>
                                {profile.oshi?.oshi_mark && <span className="passport_mark" aria-hidden="true">{profile.oshi.oshi_mark}</span>}
                                <span>{profile.nickname || "플레이어"}</span>
                            </h2>
                            <PlayerTitle title={equipped_title} />
                            {profile.oshi_id && <p className="passport_oshi">오시 · {identity_member?.name || profile.oshi?.name || profile.oshi_id}</p>}
                        </div>
                        <div className="passport_status">
                            <h3 className="passport_intro_caption">프로필 소개</h3>
                            <UiButton ui_kind="bare_icon" className="passport_status_edit" aria-label="상태 메시지 수정" aria-haspopup="dialog" onClick={() => set_status_open(true)}>
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <path d="M12 20H20 M16 4L20 8L9 19L4 20L5 15Z" />
                                </svg>
                            </UiButton>
                            <p>{status_message || "아직 상태 메시지가 없어요."}</p>
                        </div>
                    </div>
                    <nav className="passport_commands" aria-labelledby="passport_commands_title">
                        <h3 id="passport_commands_title">프로필 관리</h3>
                        <PlayerFeatures on_status_message={set_status_message} status_open={status_open} on_status_close={() => set_status_open(false)} trigger_icon={<PassportCommandIcon kind="title" />} />
                        <UiButton ui_kind="compact" onClick={() => set_oshi_open(true)}><PassportCommandIcon kind="oshi" />오시 변경</UiButton>
                        <UiButton ui_kind="compact" onClick={() => navigate("/collection")}><PassportCommandIcon kind="skin" />프로필 스킨</UiButton>
                        <UiButton ui_kind="compact" className="passport_settings_command" onClick={() => navigate("/settings")}><PassportCommandIcon kind="settings" />환경설정</UiButton>
                    </nav>
                </section>

                <article className="profile_archive record_archive" aria-labelledby="dossier_records_title">
                    <header className="passport_record_heading">
                        <h2 id="dossier_records_title">대국 전적</h2>
                        <HallSelect label="대국 유형" value={mode} on_change={set_mode} options={[
                            ["online", "온라인 대국"],
                            ["friend", "친선 대국"],
                            ["practice", "AI 연습"]
                        ]} />
                    </header>
                    <div className="dossier_records_scroll" aria-live="polite" aria-label="대국 기록 목록">
                        {match_error ? <p className="dossier_record_error" role="alert">{match_error}</p> : !match_data ? (
                            <div className="dossier_record_loading">
                                <p role="status">전적을 불러오는 중이에요.</p>
                                <StarGauge label="전적 불러오기" variant="inline" />
                            </div>
                        ) : !total_known ? (
                            <p className="dossier_record_error" role="status">이 대국 유형의 전적 정보를 받지 못했어요.</p>
                        ) : (
                            <div className="dossier_results" key={mode}>
                                <dl className="dossier_scores" aria-label="주요 전적">
                                    <div><dt>총 대국</dt><dd>{total.toLocaleString()}<small>전</small></dd></div>
                                    <div><dt>평균 순위</dt><dd>{average_rank}</dd></div>
                                    <div><dt>1위 비율</dt><dd>{total ? `${percent(ranks[0])}%` : "—"}</dd></div>
                                    <div><dt>평균 최종 점수</dt><dd>{average_score}</dd></div>
                                </dl>
                                {!total && !history.length ? (
                                    <section className="dossier_empty">
                                        <h3>{mode_name} 대국 기록이 없어요</h3>
                                        <p>첫 대국을 마치면 순위와 최종 점수가 여기에 남아요.</p>
                                    </section>
                                ) : <>
                                    <section className="record_podium" aria-labelledby="dossier_ranks_title">
                                        <h3 id="dossier_ranks_title">순위 분포</h3>
                                        <ol className="dossier_ranks">
                                            {ranks.map((count, index) => (
                                                <li key={index} data-observed={count > 0}>
                                                    <strong>{index + 1}위</strong>
                                                    <span className="dossier_rank_meter" aria-hidden="true"><i style={{ "--rank_share": percent(count) / 100 }} /></span>
                                                    <small>{count}회 · {percent(count)}%</small>
                                                </li>
                                            ))}
                                        </ol>
                                    </section>
                                    <section className="record_results_board" aria-labelledby="dossier_history_title">
                                        <h3 id="dossier_history_title">최근 대국</h3>
                                        {history.length === 0 ? <p>최근 대국 내역이 없어요.</p> : (
                                            <table className="dossier_history" aria-labelledby="dossier_history_title">
                                                <thead><tr><th scope="col">방식</th><th scope="col">순위</th><th scope="col">최종 점수</th><th scope="col">획득 별빛</th></tr></thead>
                                                <tbody>{history.map((match) => (
                                                    <tr key={match.match_id} data-rank={match.is_abandoned ? "left" : match.final_rank}>
                                                        <td>{match.matches?.game_mode === "tonpuu" ? "동풍전" : "반장전"}</td>
                                                        <td><span className="dossier_result_rank">{match.is_abandoned ? "이탈" : `${match.final_rank}위`}</span></td>
                                                        <td>{match.final_score?.toLocaleString() ?? "0"}점</td>
                                                        <td>+{match.reward ?? 0}</td>
                                                    </tr>
                                                ))}</tbody>
                                            </table>
                                        )}
                                    </section>
                                </>}
                            </div>
                        )}
                    </div>
                </article>
            </div>
            {preview_open && <ProfilePreview skin={profile_skin} on_close={() => set_preview_open(false)} />}
            {oshi_open && <OshiPicker allow_cancel on_close={() => set_oshi_open(false)} />}
        </section>
    );
}
