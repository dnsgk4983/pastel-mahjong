import PlayerTitle, { use_player_title } from "../components/player_title";
import PlayerFeatures from "../components/player_features";
import { UiButton } from "../components/ui_controls";
import FallingStars from "../components/falling_stars";
import { UiArrow } from "../components/ui_controls";
import use_queue_counts from "../hooks/use_queue_counts";
import { dialog_backdrop } from "../services/dialog_backdrop";
import "../styles/pages/_notice_scroll.scss";
import "../styles/pages/_lobby_mobile_fix.scss";
import OnlineMatch from "../components/online_match";
import socket from "../services/socket";
import { RoundResult } from "../components/game_table";
import OshiPicker from "../components/oshi_picker";
import { subscribe_auth, get_player, get_token } from "../services/auth";
import { useSyncExternalStore } from "react";
import { get_equipped_skins, get_rewards, use_skin_revision, refresh_skins } from "../services/skins";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import gsap from "gsap";
import FriendMatch from "../components/friend_match";
import MatchResult from "../components/match_result";
import { get_settings } from "../services/settings";
import { get_profile } from "../services/profile";
import { lobby_characters } from "../config/lobby_characters";

const banner_images = import.meta.glob("../assets/images/banner/*.{png,jpg,jpeg,webp}", { eager: true, query: "?url", import: "default" });
const banner_links = {
    banner1: "https://fanding.kr/@stellive/section/22829/?utm_source=fanding_post&utm_medium=fanding&utm_campaign=stellive_2026christmasmd&utm_id=261129_6&af_force_deeplink=true&source_caller=ui&af_xp=custom&shortlink=stellive_2026_christmas&af_dp=fanding%3A%2F%2F%40stellive%2Fsection%2F22829%2F%3Futm_source%3Dfanding_post%26utm_medium%3Dfanding%26utm_campaign%3Dstellive_2026christmasmd%26utm_id%3D261129_6&onelink_id=JfMY&c=stellive_2026christmasmd&pid=fanding_post",
    banner2: "https://fanding.kr/@stellive/section/22742/?utm_source=fanding_post&utm_medium=fanding&utm_campaign=stellive_toa2026bdmd&utm_id=261119_6&af_xp=custom&af_force_deeplink=true&shortlink=shizuki_toa_2026_md&af_dp=fanding%3A%2F%2F%40stellive%2Fsection%2F22742%2F%3Futm_source%3Dfanding_post%26utm_medium%3Dfanding%26utm_campaign%3Dstellive_toa2026bdmd%26utm_id%3D261119_6&source_caller=ui&c=stellive_toa2026bdmd&pid=fanding_post&onelink_id=JfMY",
    banner3: "https://fanding.kr/@stellive/section/22633/"
};
const banner_deadlines = {
    banner1: "2027-01-01",
    banner2: "2026-12-22",
    banner3: "2026-12-03"
};

function banner_remaining(name) {
    const deadline = banner_deadlines[name];
    if (!deadline) return null;
    const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    const days = Math.round((Date.parse(deadline) - Date.parse(today)) / 86400000);
    return days > 0 ? `${days}일 남음` : days === 0 ? "오늘 마감" : "판매 종료";
}
const lobby_banners = Object.entries(banner_images).map(([path, src]) => {
    const name = path.split("/").pop().replace(/\.[^.]+$/, "");
    return { name, src, href: banner_links[name] };
}).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

function LobbyBanner() {
    const [index, set_index] = useState(0);
    const [direction, set_direction] = useState(1);
    const [previous, set_previous] = useState(null);
    const transition_lock = useRef(false);
    const transition_timer = useRef(null);
    useEffect(() => () => clearTimeout(transition_timer.current), []);
    const gesture = useRef(null);
    const dragged = useRef(false);
    const pending_direction = useRef(0);
    const count = lobby_banners.length;
    const [, refresh_date] = useState(0);
    useEffect(() => {
        const timer = setInterval(() => refresh_date(value => value + 1), 30000);
        return () => clearInterval(timer);
    }, []);
    function move(direction) {
        if (count < 2) return;
        if (transition_lock.current) {
            pending_direction.current = direction;
            return;
        }
        transition_lock.current = true;
        set_previous(index);
        set_direction(direction);
        set_index((index + direction + count) % count);
        transition_timer.current = setTimeout(() => {
            set_previous(null);
            transition_lock.current = false;
        }, 720);
    }
    useEffect(() => {
        if (previous === null && pending_direction.current) {
            const next_direction = pending_direction.current;
            pending_direction.current = 0;
            move(next_direction);
        }
    }, [previous]);
    useEffect(() => {
        if (count < 2) return;
        const timer = setTimeout(() => {
            if (!document.hidden && gesture.current === null) move(1);
        }, 5000);
        const retry = setInterval(() => {
            if (!document.hidden && gesture.current === null) move(1);
        }, 10000);
        return () => {
            clearTimeout(timer);
            clearInterval(retry);
        };
    }, [index, count]);
    const banner_ref = useRef(null);
    useEffect(() => {
        const element = banner_ref.current;
        if (!element || count < 2) return;
        const wheel = event => {
            event.preventDefault();
            const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
            if (Math.abs(delta) > 2) move(delta > 0 ? 1 : -1);
        };
        element.addEventListener("wheel", wheel, { passive: false });
        return () => element.removeEventListener("wheel", wheel);
    }, [index, count]);
    if (!count) return null;
    const banner = lobby_banners[index];
    const remaining = banner_remaining(banner.name);
    return (
        <div className="lobby_ad_joke lobby_ad_banner" ref={banner_ref}>
            <a className="banner_surface" href={banner.href} target="_blank" rel="noopener noreferrer" draggable={false}
                onDragStart={event => event.preventDefault()}
                onPointerDown={event => {
                    dragged.current = false;
                    if (count > 1 && event.button === 0) {
                        event.preventDefault();
                        gesture.current = event.clientX;
                        event.currentTarget.setPointerCapture(event.pointerId);
                    }
                }}
                onPointerMove={event => {
                    if (gesture.current !== null && Math.abs(event.clientX - gesture.current) > 12) dragged.current = true;
                }}
                onPointerUp={event => {
                    if (gesture.current === null) return;
                    const distance = event.clientX - gesture.current;
                    if (Math.abs(distance) > 35) move(distance < 0 ? 1 : -1);
                    gesture.current = null;
                }}
                onLostPointerCapture={() => { gesture.current = null; }}
                onPointerCancel={() => { gesture.current = null; dragged.current = true; }}
                onClick={event => { if (dragged.current || !banner.href) event.preventDefault(); dragged.current = false; }}>
                {previous !== null && <img className={direction > 0 ? "banner_exit_next" : "banner_exit_prev"} key={lobby_banners[previous].name} src={lobby_banners[previous].src} alt="" aria-hidden="true" draggable={false} />}
                <img className={previous === null ? "banner_current" : direction > 0 ? "banner_enter_next" : "banner_enter_prev"} key={banner.name} src={banner.src} alt={banner.name === "banner1" ? "스텔라이브 크리스마스 MD" : banner.name} draggable={false} />
            </a>
            {remaining && <span className="banner_deadline">{remaining}</span>}
            {count > 1 && <div className="banner_pager">
                <UiArrow direction="prev" aria-label="이전 배너" onClick={() => move(-1)} />
                <span aria-live="polite">{index + 1} / {count}</span>
                <UiArrow direction="next" aria-label="다음 배너" onClick={() => move(1)} />
            </div>}
        </div>
    );
}

const notices = [
    {
        id: "2026-12-02-v0.1.5-hotfix",
        date: "2026.12.02",
        title: "Ver. 0.1.5 Hotfix",
        items: [
            "출석: 월간 별빛 출석부 추가 (매일 200 별빛, 연속 7일마다 추가 500 별빛)",
            "출석: 로그인 후 공지사항에 이어 출석부 표시 및 로비 상단 바로가기 추가",
            "출석: 보상 수령 토스트 및 팝업 종료 처리 개선",
            "프로필: 칭호 및 상태 메시지 기능 추가",
            "칭호: 멤버 프로필 보유 및 누적 출석 업적에 따른 칭호 추가",
            "칭호: 멤버별 고유 색상과 닉네임 앞 칭호 표시 적용",
            "마이페이지: 계정 아이디 표시 제거 및 상태 메시지 영역 분리",
            "로비: 매칭 상태 표시 위치 및 메뉴 SVG 정렬 개선",
            "로비: 캐릭터 선택 및 자동 전환 버튼 디자인 개선",
            "대국: 최초 AI 연습 대국 중복 로딩 표시 조건 개선",
            "대국: 마작판 프레임 배치 및 플레이어 카드 디자인 개선",
            "대국: 도라 정보, 중앙 점수판, 행동 선택 및 상태 패널 입체감 개선",
            "대국: 상세 프로필 및 환경설정 팝업 디자인 개선",
            "DEV: 대국 선언 테스트 기능 개선",
            "UI: 공통 버튼 및 팝업 스타일 정비, 닫기 버튼 색상 구분",
            "UI: 별빛공방, 스킨 보관함, 대기실, 마이페이지 및 환경설정 디자인 개선",
            "UI: 라이트·다크 모드 가독성 및 스크롤바 개선",
            "모바일: 화면별 내부 스크롤, 팝업 높이 및 반응형 배치 개선",
        ]
    },
    {
        id: "2026-12-01-v0.1.5-ui",
        date: "2026.12.01",
        title: "Ver. 0.1.5 업데이트",
        items: [
            "UI: 로비 및 공통 다크 모드 색상 개선",
            "로비: 광고 배너 슬라이드 및 외부 링크 추가",
            "로비: 배너 판매 기간 및 페이지 이동 표시",
            "로비: 동풍전 및 반장전 매칭 인원 표시 개선",
            "로비: 온라인 대국 버튼 레이아웃 개선",
            "로비: 매칭 대기 중 다른 대국 진입 시 취소 확인 추가",
            "스킨 보관함 및 별빛공방: 화면 구성과 미리보기 개선",
        ]
    },
    {
        id: "2026-12-01-v0.1.4-mobile-hotfix",
        date: "2026.12.01",
        title: "Ver. 0.1.4 Hotfix",
        items: [
            "모바일: 스킨 보관함 및 별빛공방 목록과 미리보기 개선",
            "모바일: 가로 화면 로비 메뉴 및 내부 스크롤 개선",
            "환경설정: 전체화면 전환 기능 이동",
            "대국: 위험패 안내 및 리치 효과음 개선",
            "대국: 다음 국 전환 로딩 연출 복구",
        ]
    },
    {
        id: "2026-11-30-v0.1.3-hotfix",
        date: "2026.11.30",
        title: "Ver. 0.1.3 Hotfix",
        items: [
            "별빛공방: 4기생 가챠 스킨 12종 추가",
            "컬렉션: 4기생 스킨 분류 추가",
            "모바일: 회원가입 화면 스크롤 개선",
            "모바일: 키보드 사용 시 입력 영역 개선",
            "모바일: 세로 터치 스크롤 개선",
            "모바일: 로그인 및 회원가입 화면 방향 개선",
            "모바일: 전체화면 기능 추가",
            "로비: 화면 복귀 시 캐릭터 자동 전환 오류 개선",
            "운영: 긴급 공지 인터페이스 개선",
        ]
    },
    {
        id: "2026-11-30-v0.1.3",
        date: "2026.11.30",
        title: "Ver. 0.1.3 업데이트",
        items: [
            "로비: 캐릭터 선택 인터페이스 및 별빛 파티클 개선",
            "로비: 4기생 캐릭터 및 멤버별 터치 효과 개선",
            "대국: 손패 호버 및 동일 버림패 강조 개선",
            "대국: 결과 화면 보상 표시 및 조작 개선",
            "별빛공방·컬렉션: 인터페이스 및 모바일 스크롤 개선",
            "컬렉션: 스킨 더블 클릭 장착 지원",
            "환경설정: 공통 헤더 및 버튼 디자인 개선",
            "프로필: 오시 변경 및 선택창 개선",
            "인증: 회원가입 및 로그인 시도 제한 완화",
            "전적: 기록이 없는 계정의 조회 오류 대응",
            "운영: 실시간 긴급 공지 및 서버 점검 관리 기능 추가",
        ]
    },
    {
        id: "2026-11-30-v0.1.2-final",
        date: "2026.11.30",
        title: "Ver. 0.1.2 업데이트",
        items: [
            "온라인: 백그라운드 매칭 및 매칭 상태 표시 추가",
            "온라인: 매칭 대기 중 프로필 변경 및 별빛공방 이용 지원",
            "온라인: 대국 선택창 및 탐색 인터페이스·애니메이션 개선",
            "별빛공방: 개발 초기 테스트 지원금 100,000 별빛 지급",
            "별빛공방: 최대 뽑기 제거 및 보유 스킨 체크 표시 추가",
            "별빛공방: 중복 획득 반환 포인트 합산 표시",
            "별빛공방: 이전 뽑기 요청 복구 및 취소 UI 개선",
            "별빛공방: 전용 로딩 화면 추가",
            "로비: 캐릭터별 고유 터치 모션 및 파티클 효과 강화",
            "로비: 이펙트 잘림 및 원형 궤도 비율 개선",
            "모바일: 강제 가로모드 적용",
            "관리자 전용 접속 관리 기능 추가",
            "로비: 온라인 매칭 테마 기반 메뉴 디자인 개선",
            "공통: 게임 전용 팝업 디자인 및 등장 모션 통일",
            "인증: 로그인·회원가입 인터페이스 개선",
            "대국: 환경설정 및 나가기 확인 팝업 개선",
            "별빛공방: 뽑기 버튼 디자인 및 가독성 개선",
            "공지사항: 하단 버튼 고정 및 호버 효과 추가",
            "공지사항: 하루 동안 보지 않기 기능 적용",
            "전반적인 UI 및 가독성 개선",
        ]
    },
    {
        id: "2026-11-30-v0.1.1",
        date: "2026.11.30",
        title: "Ver. 0.1.1 업데이트",
        items: [
            "대국: 리치 여부와 관계없이 텐파이 대기패 및 미확인 패 개수 표시",
            "대국: 버림패의 도라 및 적도라 강조 표시",
            "대국: 패 숫자·문자 표시 및 BGM 설정 추가",
            "온라인: 대국 재접속 개선 및 고의 탈주 시 5분간 매칭 제한·보상 미지급",
            "온라인: 접속 인원 표시 위치 및 매칭 완료 로딩 개선",
            "로비: 캐릭터별 전용 클릭 모션 및 방 생성 로딩 효과 개선",
            "모바일: 획득 결과창 개선",
            "프로필: 장착 이미지 및 오시마크 동기화 개선",
            "오시 변경 및 해제 기능 개선",
        ]
    },
    {
        id: "2026-11-29-gameplay",
        date: "2026.11.29",
        title: "대국 시스템 업데이트",
        items: [
            "AI 연습 대국 및 완주 보상 200포인트",
            "대국 UI 및 현재 턴 표시 개선",
            "5+15초 대국 타이머 및 가독성 개선",
            "대국 시작·국 전환 배패 연출 추가",
            "치·퐁·깡 손패 및 상대 버림패 강조",
            "AI 행동 속도 및 화료 판단 개선",
            "화료·유국 결과 및 다음 국 확인",
        ]
    },
    {
        id: "2026-11-29-lobby",
        date: "2026.11.29",
        title: "스킨 및 로비 업데이트",
        items: [
            "캐릭터 프로필·마작패·프레임 스킨",
            "다크모드·로딩 화면 가독성 개선",
            "대량 뽑기 처리 개선",
        ]
    }
];

const notice_version = notices.map((notice) => notice.id).join("|");

function NoticeDialog({ on_close }) {
    const [selected_id, set_selected_id] = useState(notices[0].id);
    const dialog_ref = useRef(null);
    const detail_ref = useRef(null);
    const [hide_notice, set_hide_notice] = useState(false);
    const selected = notices.find((notice) => notice.id === selected_id) || notices[0];

    useEffect(() => {
        const dialog = dialog_ref.current;
        dialog.showModal();
        return () => dialog.close();
    }, []);

    useEffect(() => {
        if (detail_ref.current) {
            detail_ref.current.scrollTop = 0;
        }
    }, [selected_id]);

    return (
        <dialog className="lobby_notice_v2" ref={dialog_ref} onClick={dialog_backdrop(() => on_close(hide_notice))} onCancel={(event) => {
            event.preventDefault();
            on_close(false);
        }} aria-labelledby="notice_title">
            <header className="notice_header">
                <div>
                    <span className="notice_eyebrow">PASTEL MAHJONG / NEWS</span>
                    <h2 id="notice_title">공지사항</h2>
                </div>
            </header>
            <div className="notice_body">
                <nav className="notice_list" aria-label="공지 목록">
                    {notices.map((notice) => (
                        <UiButton ui_kind="action" type="button" key={notice.id} aria-pressed={selected_id === notice.id} onClick={() => set_selected_id(notice.id)}>
                            <small>{notice.date}</small>
                            <strong>{notice.title}</strong>
                        </UiButton>
                    ))}
                </nav>
                <article className="notice_detail" ref={detail_ref}>
                    <small>{selected.date}</small>
                    <h3>{selected.title}</h3>
                    <ul>
                        {selected.items.map((item) => <li key={item}>{item}</li>)}
                    </ul>
                </article>
            </div>
            <footer className="notice_footer">
                <label className="notice_check">
                    <input type="checkbox" checked={hide_notice} onChange={(event) => set_hide_notice(event.target.checked)} />
                    하루 동안 보지 않기
                </label>
                <UiButton ui_kind="action" type="button" className="notice_confirm" onClick={() => on_close(hide_notice)}>확인</UiButton>
            </footer>
        </dialog>
    );
}

function set_online_queue_surface(element) {
    if (element) {
        element.style.setProperty("background", "#293D70", "important");
    }
}

function set_online_card_ink(element) {
    if (element) {
        element.style.setProperty("color", "#FFFFFF", "important");
        element.style.setProperty("opacity", "1", "important");
    }
}

export default function Lobby({ on_online_open, online_waiting = false, on_cancel_waiting }) {
    const [online_count, set_online_count] = useState(null);
    const queue_counts = use_queue_counts();

    const [admin_players, set_admin_players] = useState(null);
    const [admin_open, set_admin_open] = useState(false);
    useEffect(() => {
        let active = true;
        function refresh_admin() {
            if (!socket.connected) return;
            socket.timeout(5000).emit("admin_presence", (error, result) => {
                if (active) set_admin_players(!error && result?.success ? result.players : null);
            });
        }
        function clear_admin() {
            set_admin_players(null);
            set_admin_open(false);
        }
        socket.on("connect", refresh_admin);
        socket.on("disconnect", clear_admin);
        refresh_admin();
        const timer = window.setInterval(refresh_admin, admin_open ? 3000 : 15000);
        return () => {
            active = false;
            window.clearInterval(timer);
            socket.off("connect", refresh_admin);
            socket.off("disconnect", clear_admin);
        };
    }, [admin_open]);
    useEffect(() => {
        function update_count(count) {
            if (Number.isInteger(count) && count >= 0) set_online_count(count);
        }
        function refresh_count() {
            socket.emit("online_count_get", update_count);
        }
        function disconnected() {
            set_online_count(null);
        }
        socket.on("online_count", update_count);
        socket.on("connect", refresh_count);
        socket.on("disconnect", disconnected);
        socket.auth = { token: get_token() };
        if (socket.connected) refresh_count();
        else socket.connect();
        return () => {
            socket.off("online_count", update_count);
            socket.off("connect", refresh_count);
            socket.off("disconnect", disconnected);
        };
    }, []);
    const lobby_ref = useRef(null);
    const character_ref = useRef(null);
    const drag_ref = useRef(null);
    const navigate = useNavigate();
    useEffect(() => {
        let active = true;
        function recover_online() {
            if (online_waiting) return;
            socket.timeout(8000).emit("online_status", {}, (error, result) => {
                if (active && !error && result?.success && result.room?.match_type === "online") {
                    navigate(`/game/${result.room.room_id}`, { replace: true });
                }
            });
        }
        socket.on("connect", recover_online);
        if (socket.connected) recover_online();
        return () => {
            active = false;
            socket.off("connect", recover_online);
        };
    }, [navigate, online_waiting]);
    use_skin_revision();
    const profile_skin = get_equipped_skins().profile;
    const [is_result_preview_open, set_is_result_preview_open] = useState(false);
    const [is_online_preview_open, set_is_online_preview_open] = useState(false);
    const [is_ron_preview_open, set_is_ron_preview_open] = useState(false);
    const [is_dev_console_open, set_is_dev_console_open] = useState(false);
    const profile = useSyncExternalStore(subscribe_auth, get_player, get_token) || get_profile();
    const equipped_title = use_player_title(profile.id, true);
    const [is_friend_match_open, set_is_friend_match_open] = useState(false);
    const [pending_mode, set_pending_mode] = useState(null);
    const [cancel_busy, set_cancel_busy] = useState(false);
    const [cancel_error, set_cancel_error] = useState("");
    const cancel_dialog = useRef(null);

    function open_mode(mode) {
        if (online_waiting) {
            set_cancel_error("");
            set_pending_mode(mode);
            cancel_dialog.current.showModal();
            return;
        }
        if (mode === "friend") set_is_friend_match_open(true);
        else navigate("/game/practice");
    }

    async function confirm_cancel() {
        set_cancel_busy(true);
        try {
            if (await on_cancel_waiting()) {
                cancel_dialog.current.close();
                if (pending_mode === "friend") set_is_friend_match_open(true);
                else navigate("/game/practice");
            } else {
                cancel_dialog.current.close();
            }
        } catch (error) {
            set_cancel_error(error.message);
        } finally {
            set_cancel_busy(false);
        }
    }
    const [notice_open, set_notice_open] = useState(() => {
        try {
            const hidden = JSON.parse(localStorage.getItem("pastel_notice_hidden_24h") || "null");

            return !(
                hidden?.version === notice_version &&
                Number(hidden?.expires_at) > Date.now()
            ) && sessionStorage.getItem("pastel_notice_seen") !== notice_version;
        } catch {
            return true;
        }
    });

    const [attendance_ready, set_attendance_ready] = useState(false);
    useEffect(() => {
        if (!notice_open && profile.oshi_selected_at != null && get_token()) {
            set_attendance_ready(true);
        }
    }, [notice_open, profile.oshi_selected_at]);

    function close_notice(hide) {
        try {
            sessionStorage.setItem("pastel_notice_seen", notice_version);
            if (hide) {
                localStorage.setItem(
                    "pastel_notice_hidden_24h",
                    JSON.stringify({
                        version: notice_version,
                        expires_at: Date.now() + 24 * 60 * 60 * 1000
                    })
                );
            }
        } catch {
            // Storage may be disabled.
        }
        set_notice_open(false);
    }

    const [character_index, set_character_index] = useState(
        () => Math.floor(Math.random() * lobby_characters.length)
    );
    const [is_paused, set_is_paused] = useState(() => !get_settings().character_auto);
    const character = lobby_characters[character_index];

    useEffect(() => {
        refresh_skins().catch(console.error);
    }, []);

    function play_character_motion(image, client_x, client_y) {
        if (!image || !get_settings().motion || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            return;
        }
        const stage = character_ref.current;
        const lobby = lobby_ref.current;
        if (!stage || !lobby) {
            return;
        }
        lobby.querySelectorAll(".lobby_reaction_layer").forEach((layer) => layer.remove());
        image.getAnimations().filter((animation) => animation.id === "character_reaction").forEach((animation) => animation.cancel());
        const themes = {
            yuni: ["#ffb9db", "♡", "✦", "hop", [[0, 0, 0, 1], [0, -45, 0, 1.02], [0, 0, 0, 1], [0, -24, 0, 1], [0, 0, 0, 1]]],
            hina: ["#bceaff", "❄", "♪", "rise", [[0, 0, 0, 1], [0, -12, -3, 1.04], [0, -12, 3, 1.04], [0, 0, 0, 1]]],
            mashiro: ["#e9e6ff", "♡", "✧", "peek", [[0, 0, 0, 1], [-22, 0, -7, 1], [8, -8, 4, 1], [0, 0, 0, 1]]],
            tabi: ["#8ddfff", "✧", "🧭", "dash", [[0, 0, 0, 1], [-38, 0, -5, 1], [38, -15, 5, 1], [0, 0, 0, 1]]],
            lize: ["#ff789d", "❀", "✦", "bloom", [[0, 0, 0, 1], [0, 0, 0, 1.09], [0, -8, 0, 1.06], [0, 0, 0, 1]]],
            shibuki: ["#C9B5FF", "✹", "✦", "burst", [[0, 0, 0, 1], [0, 8, 0, 0.98], [0, -55, 0, 1.05], [0, 0, 0, 1]]],
            nana: ["#ff91bc", "★", "♪", "rhythm", [[0, 0, 0, 1], [-15, -23, -5, 1], [15, 0, 5, 1], [0, -32, 0, 1], [0, 0, 0, 1]]],
            rin: ["#79BFFF", "☁", "◇", "float", [[0, 0, 0, 1], [0, -35, 0, 1], [0, -35, 0, 1], [0, 0, 0, 1]]],
            riko: ["#baf3c8", "♧", "✧", "trick", [[0, 0, 0, 1], [12, 0, 9, 1], [-12, -22, -9, 1], [0, 0, 0, 1]]],
            huya: ["#c8a5ff", "✦", "☾", "orbit", [[0, 0, 0, 1], [18, -18, 0, 1], [-18, -30, 0, 1], [0, 0, 0, 1]]],
            toa: ["#A477E8", "✦", "★", "rise", [[0, 0, 0, 1], [0, -20, 0, 1.06], [0, 0, 0, 1]]],
            rang: ["#ffbf92", "✷", "✧", "dash", [[0, 0, 0, 1], [-35, -12, -6, 1], [0, 0, 0, 1]]],
            mary: ["#ffd4b8", "♡", "❀", "bloom", [[0, 0, 0, 1], [0, -14, 5, 1.06], [0, 0, 0, 1]]],
            hiyori: ["#FFC4DD", "✿", "✧", "hop", [[0, 0, 0, 1], [0, -28, 0, 1], [0, 0, 0, 1]]],
        };
        const [color, symbol, accent, style, poses] = themes[character.id] || themes.yuni;
        const unit = Math.min(1.2, Math.max(0.35, stage.clientHeight / 700));
        const reaction = image.animate(poses.map(([x, y, angle, zoom]) => ({
            translate: `${x * unit}px ${y * unit}px`,
            rotate: `${angle}deg`,
            scale: String(zoom)
        })), { duration: style === "float" || style === "orbit" ? 1500 : 1050, easing: "ease-in-out" });
        reaction.id = "character_reaction";
        const rect = stage.getBoundingClientRect();
        const lobby_rect = lobby.getBoundingClientRect();
        const layer = document.createElement("div");
        layer.className = "lobby_reaction_layer";
        layer.setAttribute("aria-hidden", "true");
        Object.assign(layer.style, {
            position: "absolute", inset: "0", pointerEvents: "none", zIndex: "5", overflow: "visible"
        });
        lobby.appendChild(layer);
        const x = client_x - lobby_rect.left - lobby.clientLeft;
        const y = client_y - lobby_rect.top - lobby.clientTop;
        const radius = Math.min(rect.width, rect.height) * 0.42;
        function create_effect(text, size) {
            const element = document.createElement("span");
            element.textContent = text;
            Object.assign(element.style, {
                position: "absolute", left: `${x}px`, top: `${y}px`, color,
                fontSize: `${size}px`, lineHeight: "1", textShadow: `0 0 12px ${color}, 0 0 24px ${color}`,
                pointerEvents: "none", willChange: "transform, opacity"
            });
            layer.appendChild(element);
            return element;
        }
        for (let index = 0; index < 3; index++) {
            const ring = create_effect("", 1);
            Object.assign(ring.style, {
                width: "48px", height: "48px", borderRadius: "50%", border: `2px solid ${color}`,
                boxShadow: `0 0 18px ${color}, inset 0 0 12px ${color}`, opacity: "0"
            });
            ring.animate([
                { transform: "translate(-50%, -50%) scale(0.25)", opacity: 0.95 },
                { transform: `translate(-50%, -50%) scale(${Math.max(3, radius / 24) * 0.65})`, opacity: 0.3, offset: 0.55 },
                { transform: `translate(-50%, -50%) scale(${Math.max(3, radius / 24)})`, opacity: 0 }
            ], { duration: 950, delay: index * 130, easing: "ease-out", fill: "both" });
        }
        for (let index = 0; index < 28; index++) {
            const angle = index * Math.PI * 2 / 28 + Math.random() * 0.25;
            const distance = radius * (0.35 + Math.random() * 0.65);
            const dx = Math.cos(angle) * distance * (style === "dash" ? 1.25 : 1);
            const dy = Math.sin(angle) * distance * (style === "dash" ? 0.45 : 1)
                - (["float", "rise", "burst"].includes(style) ? radius * 0.35 : 0);
            const particle = create_effect(index % 3 === 0 ? accent : symbol, 12 + Math.random() * 22);
            particle.animate([
                { transform: "translate(-50%, -50%) scale(0.2)", opacity: 0 },
                { transform: `translate(${dx * 0.45}px, ${dy * 0.45}px) scale(1.2)`, opacity: 1, offset: 0.3 },
                { transform: `translate(${dx}px, ${dy}px) rotate(${index % 2 ? 100 : -100}deg) scale(0.45)`, opacity: 0 }
            ], { duration: 1100 + Math.random() * 350, delay: index * 8, easing: "ease-out", fill: "both" });
        }
        window.setTimeout(() => layer.remove(), 1800);
    }

    function change_character(direction) {
        set_character_index((index) => (
            (index + direction + lobby_characters.length) % lobby_characters.length
        ));
    }

    useEffect(() => {
        if (is_paused || is_friend_match_open || is_result_preview_open || is_ron_preview_open || lobby_characters.length < 2) {
            return;
        }
        let timer = null;

        function stop_timer() {
            if (timer !== null) {
                window.clearTimeout(timer);
                timer = null;
            }
        }

        function restart_timer() {
            stop_timer();
            if (document.hidden || !document.hasFocus()) {
                return;
            }
            timer = window.setTimeout(() => {
                timer = null;
                if (!document.hidden && document.hasFocus()) {
                    change_character(1);
                }
            }, 15000);
        }

        document.addEventListener("visibilitychange", restart_timer);
        window.addEventListener("blur", stop_timer);
        window.addEventListener("focus", restart_timer);
        restart_timer();

        return () => {
            stop_timer();
            document.removeEventListener("visibilitychange", restart_timer);
            window.removeEventListener("blur", stop_timer);
            window.removeEventListener("focus", restart_timer);
        };
    }, [character_index, is_paused, is_friend_match_open, is_result_preview_open, is_ron_preview_open]);

    useLayoutEffect(() => {
        if (!get_settings().motion || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            return;
        }
        const context = gsap.context(() => {
            gsap.from(".lobby_header, .lobby_primary, .lobby_menu, .lobby_notice", {
                opacity: 0,
                y: 12,
                stagger: 0.065,
                duration: 0.55,
                ease: "power2.out",
                clearProps: "opacity,transform"
            });
        }, lobby_ref);
        return () => context.revert();
    }, []);

    return (
        <section className={`lobby lobby_news_v2 ${get_settings().motion ? "" : "is_motion_disabled"}`} ref={lobby_ref} style={{ "--lobby_tint": character.color }}>
            
            <FallingStars />
            <header className="lobby_header">
                <UiButton ui_kind="surface" className="lobby_profile" onClick={() => navigate("/mypage")}>
                    <span className="lobby_avatar" style={{ background: profile_skin?.color, overflow: "hidden" }} aria-hidden="true">
                        {profile_skin?.image ? (
                            <img src={profile_skin.image} alt="" draggable={false} style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "inherit" }} />
                        ) : (
                            profile_skin?.symbol || "✦"
                        )}
                    </span>
                    <span className="lobby_identity">
                        <span className="lobby_identity_name">
                            {profile.oshi?.oshi_mark && <span className="lobby_oshi">{profile.oshi.oshi_mark}</span>}
                            <strong className="titled_nickname"><PlayerTitle title={equipped_title} /><span>{profile.nickname || "플레이어"}</span></strong>
                        </span>
                        <small>마이페이지 ›</small>
                    </span>
                </UiButton>
                <div className="lobby_brand" aria-label="Pastel Mahjong">
                    <strong>PASTEL MAHJONG</strong>
                    <small>R I I C H I  ·  M A H J O N G</small>
                </div>
                <UiButton ui_kind="surface" className="lobby_currency" onClick={() => navigate("/gacha")} aria-label="별빛공방으로 이동">
                    <span className="lobby_currency_icon" aria-hidden="true">✦</span>
                    <span className="lobby_currency_value">
                        <small>별빛</small>
                        <strong>{get_rewards().balance.toLocaleString()}</strong>
                    </span>
                </UiButton>
                {admin_players !== null && <UiButton ui_kind="surface" type="button" className="lobby_news_button" onClick={() => set_admin_open(true)}>접속 관리</UiButton>}
                <UiButton ui_kind="surface" type="button" className="lobby_news_button" onClick={() => set_notice_open(true)}>
                    <span aria-hidden="true">✦</span> 공지사항
                </UiButton>
                <PlayerFeatures mode="attendance" lobby automatic={attendance_ready && !notice_open} />
                {(import.meta.env.DEV || admin_players !== null) && <UiButton ui_kind="surface" type="button" className="lobby_news_button lobby_dev_menu" onClick={() => set_is_dev_console_open(true)}>DEV</UiButton>}
                <UiButton ui_kind="surface" className="lobby_quick_settings" aria-label="환경설정" onClick={() => navigate("/settings")}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M10 3h4l.7 2.5 2 .9 2.3-1.2 2 3.5-1.7 1.8v3l1.7 1.8-2 3.5-2.3-1.2-2 .9L14 21h-4l-.7-2.5-2-.9L5 18.8l-2-3.5 1.7-1.8v-3L3 8.7l2-3.5 2.3 1.2 2-.9z"/><circle cx="12" cy="12" r="3"/></svg></UiButton>
            </header>
            {admin_open && admin_players !== null && (
                <div className="lobby_admin_overlay" onClick={(event) => { if (event.target === event.currentTarget) set_admin_open(false); }} role="dialog" aria-modal="true" aria-label="접속 관리">
                    <section className="lobby_admin_panel">
                        <header><strong>접속 관리 · {admin_players.length}명</strong><UiButton ui_kind="action" type="button" onClick={() => set_admin_open(false)}>닫기</UiButton></header>
                        <div className="lobby_admin_list">
                            {admin_players.map((player, index) => <div key={index}><strong>{player.nickname}</strong><span>{player.status}</span></div>)}
                        </div>
                    </section>
                </div>
            )}
            {profile.oshi_selected_at == null && <OshiPicker on_close={() => {}} />}
            <div className="lobby_stage" ref={character_ref}
                style={{ touchAction: "pan-y", userSelect: "none", pointerEvents: "auto", cursor: "pointer" }}
                onPointerDown={(event) => {
                    if (!event.isPrimary || event.button !== 0 || event.target.closest("button")) {
                        return;
                    }
                    drag_ref.current = {
                        id: event.pointerId,
                        x: event.clientX,
                        y: event.clientY,
                        image: event.currentTarget.querySelector(".lobby_character_active img")
                    };
                    event.currentTarget.setPointerCapture(event.pointerId);
                }}
                onPointerUp={(event) => {
                    const drag = drag_ref.current;
                    if (!drag || drag.id !== event.pointerId) {
                        return;
                    }
                    drag_ref.current = null;
                    const distance = event.clientX - drag.x;
                    const vertical = event.clientY - drag.y;
                    if (Math.abs(distance) > 45 && Math.abs(distance) > Math.abs(vertical)) {
                        change_character(distance < 0 ? 1 : -1);
                    } else if (Math.abs(distance) < 12 && Math.abs(vertical) < 12) {
                        play_character_motion(drag.image, event.clientX, event.clientY);
                    }
                }}
                onPointerCancel={() => {
                    drag_ref.current = null;
                }}
                onLostPointerCapture={() => {
                    drag_ref.current = null;
                }}>
                <div className="lobby_orbit" aria-hidden="true" />
                {lobby_characters.map((item, index) => (
                    <div className={`lobby_character_visual ${index === character_index ? "lobby_character_active" : ""}`} key={item.id} aria-hidden={index !== character_index}>
                        <div className="lobby_character_float">
                            <span className="lobby_touch_star" aria-hidden="true" style={{ position: "absolute", top: "18%", right: "18%", opacity: 0, pointerEvents: "none", color: "#fff0bc", fontSize: "2rem", zIndex: 2, textShadow: "0 0 12px #fff0bc" }}>✦</span>
                            {item.image ? <img src={item.image} alt="로비 캐릭터" draggable="false" /> : <div className="lobby_placeholder"><span>✧</span><small>STARLIGHT LOUNGE</small></div>}
                        </div>
                    </div>
                ))}
                <div className="lobby_character_controls">
                    <UiButton ui_kind="surface" aria-label="이전 캐릭터" onClick={() => change_character(-1)}>‹</UiButton>
                    <div className="lobby_character_counter" aria-live="polite">
                        <strong>{character.name || "캐릭터"}</strong>
                        <span>{character_index + 1} / {lobby_characters.length}</span>
                        <progress max={lobby_characters.length} value={character_index + 1} aria-label="캐릭터 순서" />
                    </div>
                    <UiButton ui_kind="surface" aria-label="다음 캐릭터" onClick={() => change_character(1)}>›</UiButton>
                    <UiButton ui_kind="surface" aria-label={is_paused ? "자동 전환 재생" : "자동 전환 정지"} onClick={() => set_is_paused(!is_paused)}>{is_paused ? "▶" : "Ⅱ"}</UiButton>
                </div>
            </div>
            <UiButton ui_kind="menu" className="lobby_menu_button online_match_launch" onClick={on_online_open}>
                <div className="online_launch_copy">
                    <div className="online_launch_heading">
                        <div><small>ONLINE MATCH</small><strong>온라인 대국</strong></div>
                        <span className="online_launch_star" aria-hidden="true">✦</span>
                    </div>
                    <div className="online_launch_queues">
                        {[["동풍전", queue_counts?.tonpuu], ["반장전", queue_counts?.hanchan]].map(([label, count]) => (
                            <div className="online_queue_card" key={label} ref={set_online_queue_surface}>
                                <div><span ref={set_online_card_ink}>{label}</span><b ref={set_online_card_ink}>{count ?? 0} / 4</b></div>
                            </div>
                        ))}
                    </div>
                    <div className="online_launch_footer">
                        <span role="status" ref={set_online_card_ink}>● 접속 중 {`${(online_count ?? 0).toLocaleString()}명`}</span>

                    </div>
                </div>
            </UiButton>
            <nav className="lobby_menu lobby_match" aria-label="대국 메뉴">
                <UiButton ui_kind="menu" className="lobby_menu_button" onClick={() => open_mode("friend")}><span className="lobby_menu_symbol" aria-hidden="true">♧</span><small>FRIEND MATCH</small><strong>친선 대국</strong></UiButton>
                <UiButton ui_kind="menu" className="lobby_menu_button" onClick={() => open_mode("practice")}><span className="lobby_menu_symbol" aria-hidden="true">東</span><small>PRACTICE</small><strong>연습 대국</strong></UiButton>
                </nav>
            <nav className="lobby_menu lobby_skins" aria-label="스킨 메뉴">
                <UiButton ui_kind="menu" className="lobby_menu_button" onClick={() => navigate("/collection")}><span className="lobby_menu_symbol" aria-hidden="true">◇</span><small>COLLECTION</small><strong>스킨 보관함</strong></UiButton>
                <UiButton ui_kind="menu" className="lobby_menu_button lobby_atelier_accent" onClick={() => navigate("/gacha")}><span className="lobby_menu_symbol" aria-hidden="true">✦</span><small>STARLIGHT ATELIER</small><strong>별빛공방</strong></UiButton>
            </nav>
            <LobbyBanner />
            <dialog ref={cancel_dialog} className="queue_cancel_dialog" onCancel={(event) => { if (cancel_busy) event.preventDefault(); }}>
                <h2>매칭 대기를 취소하시겠습니까?</h2>
                <p>현재 온라인 매칭을 취소하고 이동합니다.</p>
                {cancel_error && <p role="alert">{cancel_error}</p>}
                <div className="queue_cancel_actions">
                    <UiButton ui_kind="action" disabled={cancel_busy} onClick={() => cancel_dialog.current.close()}>계속 대기</UiButton>
                    <UiButton ui_kind="action" disabled={cancel_busy} onClick={confirm_cancel}>대기 취소</UiButton>
                </div>
            </dialog>
            {notice_open && profile.oshi_selected_at != null && <NoticeDialog on_close={close_notice} />}
            
            
            {(import.meta.env.DEV || admin_players !== null) && (
                <>
                    {is_dev_console_open && (
                        <DevTestConsole
                            on_close={() => set_is_dev_console_open(false)}
                            on_action={(action) => {
                                set_is_dev_console_open(false);
                                if (action === "declarations") navigate("/game/declarations");
                                if (action === "game_demo") navigate("/game/demo");
                                if (action === "practice") navigate("/game/practice");
                                if (action === "ron_result") set_is_ron_preview_open(true);
                                if (action === "match_result") set_is_result_preview_open(true);
                                if (action === "match_found") set_is_online_preview_open(true);
                                if (action === "friend_match") set_is_friend_match_open(true);
                                if (action === "settings") navigate("/settings");
                                if (action === "collection") navigate("/collection");
                                if (action === "atelier") navigate("/gacha");
                                if (action === "mypage") navigate("/mypage");
                            }}
                        />
                    )}
                </>
            )}
            {(import.meta.env.DEV || admin_players !== null) && is_ron_preview_open && (
                <RoundResult game={create_ron_preview(profile)} on_next={() => set_is_ron_preview_open(false)} />
            )}
            {(import.meta.env.DEV || admin_players !== null) && is_result_preview_open && (
                <MatchResult
                    game={{
                        status: "match_end",
                        match_result: {
                            game_mode: "tonpuu",
                            reason: "scheduled_finish",
                            riichi_bonus: 0,
                            rankings: [
                                { player_id: "preview_1", rank: 1, nickname: profile.nickname || "플레이어", oshi_mark: profile.oshi?.oshi_mark || "", score: 42500, is_local: true, is_bot: false },
                                { player_id: "preview_2", rank: 2, nickname: "AI 플레이어 1", score: 28000, is_bot: true },
                                { player_id: "preview_3", rank: 3, nickname: "AI 플레이어 2", score: 19500, is_bot: true },
                                { player_id: "preview_4", rank: 4, nickname: "AI 플레이어 3", score: 10000, is_bot: true }
                            ]
                        }
                    }}
                    reward_status="✦ +200 별빛 (미리보기 · 실제 지급 없음)"
                    on_close={() => set_is_result_preview_open(false)}
                />
            )}
            {(import.meta.env.DEV || admin_players !== null) && is_online_preview_open && !online_waiting && (
                <OnlineMatch preview on_close={() => set_is_online_preview_open(false)} />
            )}
            {is_friend_match_open && <FriendMatch on_close={() => {
                set_is_friend_match_open(false);
            }} />}
        </section>
    );
}


function DevTestConsole({ on_close, on_action }) {
    const dialog_ref = useRef(null);

    useEffect(() => {
        const dialog = dialog_ref.current;
        if (!dialog) return undefined;
        if (!dialog.open) dialog.showModal();
        return () => {
            if (dialog.open) dialog.close();
        };
    }, []);

    function choose(action) {
        on_action(action);
    }

    return (
        <dialog
            ref={dialog_ref}
            className="dev_test_console"
            aria-labelledby="dev_test_console_title"
            onCancel={(event) => {
                event.preventDefault();
                on_close();
            }}
            onClick={dialog_backdrop(on_close)}
        >
            <header className="dev_test_console_header">
                <div>
                    <span>PASTEL MAHJONG / DEVELOPER TOOLS</span>
                    <h2 id="dev_test_console_title">테스트 콘솔</h2>
                    <p>화면 미리보기와 개발용 대국 진입을 한곳에서 실행</p>
                </div>
                <UiButton ui_kind="icon" type="button" className="dev_test_console_close" onClick={on_close} aria-label="테스트 콘솔 닫기">×</UiButton>
            </header>

            <div className="dev_test_console_body">
                <section className="dev_test_group">
                    <div className="dev_test_group_heading">
                        <strong>대국 상황 재현</strong>
                        <small>로컬 테스트 대국으로 이동</small>
                    </div>
                    <div className="dev_test_actions">
                        <UiButton ui_kind="action" type="button" className="is_primary" onClick={() => choose("declarations")}>
                            <span>宣</span><strong>선언·행동 테스트</strong><small>리치 · 더블 리치 · 치퐁깡 · 론 · 쯔모 · 유국</small>
                        </UiButton>
                        <UiButton ui_kind="action" type="button" onClick={() => choose("game_demo")}>
                            <span>牌</span><strong>기본 대국 화면</strong><small>로컬 대국 테이블 및 플레이어 UI</small>
                        </UiButton>
                        <UiButton ui_kind="action" type="button" onClick={() => choose("practice")}>
                            <span>AI</span><strong>AI 연습 대국</strong><small>타이머 · AI 진행 · 대국 흐름</small>
                        </UiButton>
                    </div>
                </section>

                <section className="dev_test_group">
                    <div className="dev_test_group_heading">
                        <strong>결과·매칭 화면</strong>
                        <small>서버 기록을 생성하지 않는 미리보기</small>
                    </div>
                    <div className="dev_test_actions dev_test_actions_compact">
                        <UiButton ui_kind="action" type="button" onClick={() => choose("ron_result")}><strong>론 결과</strong><small>화료 캐릭터 · 역 · 점수 정산</small></UiButton>
                        <UiButton ui_kind="action" type="button" onClick={() => choose("match_result")}><strong>대국 종료 결과</strong><small>최종 순위 · 점수 · 보상</small></UiButton>
                        <UiButton ui_kind="action" type="button" onClick={() => choose("match_found")}><strong>매칭 완료</strong><small>매칭 완료 로딩 및 전환</small></UiButton>
                    </div>
                </section>

                <section className="dev_test_group">
                    <div className="dev_test_group_heading">
                        <strong>팝업·페이지 점검</strong>
                        <small>각 화면으로 바로 이동</small>
                    </div>
                    <div className="dev_test_quick_links">
                        <UiButton ui_kind="action" type="button" onClick={() => choose("friend_match")}>친선전 대기실</UiButton>
                        <UiButton ui_kind="action" type="button" onClick={() => choose("settings")}>환경설정</UiButton>
                        <UiButton ui_kind="action" type="button" onClick={() => choose("mypage")}>마이페이지</UiButton>
                        <UiButton ui_kind="action" type="button" onClick={() => choose("collection")}>스킨 보관함</UiButton>
                        <UiButton ui_kind="action" type="button" onClick={() => choose("atelier")}>별빛공방</UiButton>
                    </div>
                </section>
            </div>

            <footer className="dev_test_console_footer">
                <span><i aria-hidden="true" /> 개발 환경 및 관리자 전용</span>
                <UiButton ui_kind="compact" type="button" onClick={on_close}>닫기</UiButton>
            </footer>
        </dialog>
    );
}

function create_ron_preview(profile) {
    const hand = [1, 2, 3, 4, 5, 6, 7, 8, 9, 2, 3, 5, 5].map((number, index) => ({
        id: `preview_${index}`,
        type: index < 9 ? "man" : "pin",
        number,
        is_red: false
    }));
    const players = ["east", "south", "west", "north"].map((seat_wind, index) => ({
        id: `preview_player_${index}`,
        seat_wind,
        nickname: index === 1 ? profile.nickname || "플레이어" : `AI 플레이어 ${index + 1}`,
        oshi_mark: index === 1 ? profile.oshi?.oshi_mark : "",
        score: [25000, 30200, 19800, 25000][index],
        hand: index === 1 ? hand : [],
        melds: []
    }));
    return {
        status: "round_end",
        round_wind: "east",
        round_number: 1,
        honba: 0,
        players,
        round_result: {
            type: "ron",
            dealer_continues: false,
            score_changes: [0, 5200, -5200, 0],
            winners: [{
                player_index: 1,
                type: "ron",
                winning_tile: { id: "preview_win", type: "pin", number: 4, is_red: false },
                evaluation: {
                    yaku: [{ id: "riichi", name: "리치", han: 1 }, { id: "ittsuu", name: "일기통관", han: 2 }]
                },
                score: { fu: 40, han: 3, total_points: 5200 }
            }]
        }
    };
}
