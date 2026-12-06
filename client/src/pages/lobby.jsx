import { ProfileFrame, profile_frame_attributes } from "../components/profile_frame";
import logo_wordmark from "../assets/images/pastel_title_wordmark.svg";
import { HallButton, HallIcon } from "../components/hall_controls";
import PlayerTitle, { use_player_title } from "../components/player_title";
import PlayerFeatures from "../components/player_features";
import { UiButton, UiCheckbox, UiClose } from "../components/ui_controls";
import use_queue_counts from "../hooks/use_queue_counts";
import { dialog_backdrop } from "../services/dialog_backdrop";
import OnlineMatch from "../components/online_match";
import socket from "../services/socket";
import { RoundResult } from "../components/game_table";
import OshiPicker from "../components/oshi_picker";
import { subscribe_auth, get_player, get_token } from "../services/auth";
import { useSyncExternalStore } from "react";
import { get_equipped_skins, get_display_profile, get_rewards, use_skin_revision, refresh_skins } from "../services/skins";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import gsap from "gsap";
import FriendMatch from "../components/friend_match";
import MatchResult from "../components/match_result";
import { get_settings } from "../services/settings";
import { get_profile } from "../services/profile";
import { lobby_characters } from "../config/lobby_characters";
import { lobby_actor_scale } from "../config/lobby_actor_scale";
import winter_lounge from "../assets/images/bg_hall_winter.jpg";

const stage_color_cache = new Map();
const stage_blue = "#83a9ff";

function get_stage_color(image, source) {
    if (stage_color_cache.has(source)) {
        return stage_color_cache.get(source);
    }

    let color = stage_blue;
    try {
        const width = 32;
        const height = 48;
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        context.drawImage(image, 0, 0, width, height);
        const pixels = context.getImageData(0, 0, width, height).data;
        const hues = Array.from({ length: 18 }, () => [0, 0, 0]);
        for (let y = 15; y < 42; y += 1) {
            for (let x = 4; x < 28; x += 1) {
                const offset = (y * width + x) * 4;
                if (pixels[offset + 3] < 215) continue;
                const [r, g, b] = pixels.subarray(offset, offset + 3);
                const high = Math.max(r, g, b);
                const low = Math.min(r, g, b);
                const delta = high - low;
                if (delta < 25 || high < 72) continue;
                const hue = 60 * (high === r ? (g - b) / delta : high === g ? 2 + (b - r) / delta : 4 + (r - g) / delta);
                const angle = (hue + 360) % 360;
                const bucket = hues[Math.round(angle / 20) % hues.length];
                const skin_weight = angle > 12 && angle < 48 && r > 155 && delta < 105 ? 0.12 : 1;
                const weight = skin_weight * (delta / 255) ** 2;
                bucket[0] += weight;
                bucket[1] += Math.cos(angle * Math.PI / 180) * weight;
                bucket[2] += Math.sin(angle * Math.PI / 180) * weight;
            }
        }
        const [weight, horizontal, vertical] = hues.reduce((best, bucket) => bucket[0] > best[0] ? bucket : best);
        if (weight >= 0.25) {
            const hue = Math.round((Math.atan2(vertical, horizontal) * 180 / Math.PI + 360) % 360);
            color = "hsl(" + hue + " 78% 69%)";
        }
    } catch {
        // Unavailable or unreadable art uses the standard stage color.
    }
    stage_color_cache.set(source, color);
    return color;
}

const banner_images = import.meta.glob("../assets/images/banner/*.{png,jpg,jpeg,webp}", { eager: true, query: "?url", import: "default" });
const banner_links = {
    banner1: "https://fanding.kr/@stellive/section/22829/?utm_source=fanding_post&utm_medium=fanding&utm_campaign=stellive_2026christmasmd&utm_id=261129_6&af_force_deeplink=true&source_caller=ui&af_xp=custom&shortlink=stellive_2026_christmas&af_dp=fanding%3A%2F%2F%40stellive%2Fsection%2F22829%2F%3Futm_source%3Dfanding_post%26utm_medium%3Dfanding%26utm_campaign%3Dstellive_2026christmasmd%26utm_id%3D261129_6&onelink_id=JfMY&c=stellive_2026christmasmd&pid=fanding_post",
    banner2: "https://fanding.kr/@stellive/section/22742/?utm_source=fanding_post&utm_medium=fanding&utm_campaign=stellive_toa2026bdmd&utm_id=261119_6&af_xp=custom&af_force_deeplink=true&shortlink=shizuki_toa_2026_md&af_dp=fanding%3A%2F%2F%40stellive%2Fsection%2F22742%2F%3Futm_source%3Dfanding_post%26utm_medium%3Dfanding%26utm_campaign%3Dstellive_toa2026bdmd%26utm_id%3D261119_6&source_caller=ui&c=stellive_toa2026bdmd&pid=fanding_post&onelink_id=JfMY",
    banner3: "https://fanding.kr/@stellive/section/22633/",
    banner4: "https://fanding.kr/@stellive/membership/plan/11414/"
};
const banner_deadlines = {
    banner1: "2027-01-01",
    banner2: "2026-12-22",
    banner3: "2026-12-03",
    banner4: "2027-02-28"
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
    const [, refresh] = useState(0);
    useEffect(() => {
        const timer = setInterval(() => refresh(value => value + 1), 1000);
        return () => clearInterval(timer);
    }, []);
    const active = lobby_banners.filter(item => banner_remaining(item.name) !== "판매 종료");
    return <ActiveLobbyBanner key={active.map(item => item.name).join(",")} lobby_banners={active} />;
}

function ActiveLobbyBanner({ lobby_banners }) {
    const [index, set_index] = useState(0);
    const current_index = useRef(0);
    const [previous, set_previous] = useState(null);
    const transition_lock = useRef(false);
    const active_banner = useRef(null);
    const fade_ref = useRef(null);
    const move_ref = useRef(null);
    const active_request = useRef(0);
    useEffect(() => () => {
        active_request.current++;
        fade_ref.current?.cancel();
    }, []);
    const gesture = useRef(null);
    const dragged = useRef(false);
    const pending_direction = useRef(0);
    const count = lobby_banners.length;
    const [, refresh_date] = useState(0);
    useEffect(() => {
        const timer = setInterval(() => refresh_date(value => value + 1), 30000);
        return () => clearInterval(timer);
    }, []);
    function finish_banner() {
        transition_lock.current = false;
        set_previous(null);
        const queued = pending_direction.current;
        pending_direction.current = 0;
        if (queued) move_ref.current?.(queued);
    }

    function move(direction) {
        if (count < 2) return;
        if (transition_lock.current) {
            pending_direction.current = direction;
            return;
        }
        transition_lock.current = true;
        const old_index = current_index.current;
        const next_index = (old_index + direction + count) % count;
        const request = ++active_request.current;
        const next_image = new Image();
        next_image.src = lobby_banners[next_index].src;
        const ready = typeof next_image.decode === "function" ? next_image.decode() : Promise.resolve();
        ready.then(() => {
            if (request !== active_request.current) return;
            const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            current_index.current = next_index;
            if (smooth) {
                set_previous(old_index);
                set_index(next_index);
            } else {
                set_index(next_index);
                finish_banner();
            }
        }).catch(() => {
            if (request === active_request.current) finish_banner();
        });
    }

    move_ref.current = move;

    useLayoutEffect(() => {
        const image = active_banner.current;
        if (previous === null || !image) return;
        if (typeof image.animate !== "function") {
            finish_banner();
            return;
        }
        const fade = image.animate([{ opacity: 0 }, { opacity: 1 }], {
            duration: 420,
            easing: "cubic-bezier(.34,.12,.23,1)",
            fill: "both"
        });
        fade_ref.current = fade;
        fade.finished.then(() => {
            if (fade_ref.current === fade) finish_banner();
        }).catch(() => {});
        return () => {
            if (fade_ref.current === fade) fade_ref.current = null;
            fade.cancel();
        };
    }, [index, previous]);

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
    if (!count) return null;
    const banner = lobby_banners[index];
    const remaining = banner_remaining(banner.name);
    return (
        <div className="hall_event_slide">
            <a className="hall_event_image" href={banner.href} target="_blank" rel="noopener noreferrer" draggable={false}
                onDragStart={event => event.preventDefault()}
                onPointerDown={event => {
                    dragged.current = false;
                    if (count > 1 && event.button === 0) {
                        event.preventDefault();
                        gesture.current = { x: event.clientX, y: event.clientY };
                        event.currentTarget.setPointerCapture(event.pointerId);
                    }
                }}
                onPointerMove={event => {
                    if (gesture.current !== null && Math.hypot(event.clientX - gesture.current.x, event.clientY - gesture.current.y) > 12) dragged.current = true;
                }}
                onPointerUp={event => {
                    if (gesture.current === null) return;
                    const distance = event.clientX - gesture.current.x;
                    const vertical = event.clientY - gesture.current.y;
                    if (Math.abs(distance) > 35 && Math.abs(distance) > Math.abs(vertical) * 1.3) {
                        dragged.current = true;
                        move(distance < 0 ? 1 : -1);
                    }
                    gesture.current = null;
                }}
                onLostPointerCapture={() => { gesture.current = null; }}
                onPointerCancel={() => { gesture.current = null; dragged.current = true; }}
                onClick={event => { if (dragged.current || !banner.href) event.preventDefault(); dragged.current = false; }}>
                {previous !== null && <img className="hall_event_previous" key={lobby_banners[previous].name} src={lobby_banners[previous].src} alt="" aria-hidden="true" draggable={false} />}
                <img ref={active_banner} className={previous === null ? "hall_event_current" : "hall_event_current is_fading"} key={banner.name} src={banner.src} alt={banner.name === "banner1" ? "스텔라이브 크리스마스 MD" : "스텔라이브 이벤트 배너"} draggable={false} />
            </a>
            {remaining && <span className="hall_event_expiry">{remaining}</span>}
            {count > 1 && <div className="hall_event_pager">
                <HallButton aria-label="이전 배너" onClick={() => move(-1)}><HallIcon name="prev" /></HallButton>
                <span aria-live="polite">{index + 1} / {count}</span>
                <HallButton aria-label="다음 배너" onClick={() => move(1)}><HallIcon name="next" /></HallButton>
            </div>}
        </div>
    );
}

const winter_characters = import.meta.glob("../assets/images/skin/winter/lobby_character_*_winter.png", {
    eager: true,
    import: "default",
    query: "?url"
});

const notices = [
    {
        id: "2026-12-04-winter-paired-art",
        date: "2026.12.04",
        title: "겨울 스킨과 로비 연출 업데이트",
        items: [
            "크리스마스 스킨 13명의 전신과 프로필을 같은 일러스트로 맞췄습니다. 히요리의 프로필과 전신은 그대로 유지했습니다.",
            "기본 프로필 14장은 기본 로비의 전신 일러스트를 사용해 다시 만들었습니다.",
            "크리스마스 프로필을 장착하면 로비 배경 선택과 무관하게 해당 캐릭터의 겨울 전신이 표시됩니다.",
            "로비 영문 로고, 캐릭터별 터치 반응, 메인 배너 페이드와 매칭 대기 연출을 적용했습니다.",
            "선택 메뉴·입문 가이드·오시 선택·칭호·마이페이지의 조작과 가독성을 개선했습니다."
        ]
    },
    {
        id: "2026-12-04-starlight-hall",
        date: "2026.12.04",
        title: "별빛이 드는 새 로비",
        items: [
            "타이틀과 로비를 새 일러스트와 화면 구조로 교체했습니다.",
            "온라인 대국과 별빛공방은 아래쪽 양 끝에서 바로 시작할 수 있습니다. 친선·연습 대국과 스킨 보관함은 가운데에 모았습니다.",
            "메뉴의 탭 버튼을 없애고 설정 목차와 보관함 분류 방식, 공방과 대기실을 다시 구성했습니다.",
            "대국 화면과 판정 규칙은 변경하지 않았습니다."
        ]
    },
    {
        id: "2026-12-04-pastel-scene-renewal",
        date: "2026.12.04",
        title: "파스텔 마작 · 화면과 연출 개편",
        items: [
            "타이틀에서 장식용 마작패를 제거하고 제목과 시작 버튼을 화면 중앙에 배치했습니다.",
            "로비에서 온라인 대국과 별빛공방을 큰 버튼으로 나란히 배치했습니다. 이벤트 배너의 폭을 맞추고 캐릭터 조작 버튼의 대비를 높였습니다.",
            "로비 캐릭터를 누르면 멤버마다 다른 모양과 궤도의 반응이 나타납니다. 게이지는 밝은 물결이 차오르는 모양으로 바꿨습니다.",
            "환경설정, 스킨 보관함, 별빛공방, 마이페이지와 대기실의 화면 구조를 정리했습니다.",
            "로비 전신과 같은 캐릭터 디자인을 기준으로 기본·크리스마스 프로필 28장을 다시 제작했습니다."
        ]
    },
    {
        id: "2026-12-04-pastel-winter-renewal",
        date: "2026.12.04",
        title: "파스텔 마작 화면 개편 · 크리스마스 스킨",
        items: [
            "로비, 환경설정, 마이페이지, 별빛공방, 스킨 보관함과 대국 화면을 개편했습니다.",
            "별빛공방과 스킨 보관함에서 보유 중, 미보유, 장착 중을 구분해 표시합니다.",
            "겨울 로비에 새 일러스트 배경을 적용했습니다. 배경이 준비되면 부드럽게 나타납니다.",
            "기본 프로필과 프레임 14종씩을 새로 그렸습니다. 기존 보유와 장착 상태는 유지됩니다.",
            "크리스마스 전신·프로필·프레임·패 뒷면 14세트를 추가했습니다. 수령은 운영자가 시작한 기간에만 가능합니다.",
            "크리스마스 프로필을 장착하고 겨울 로비를 켜면 해당 멤버의 겨울 의상이 표시됩니다.",
            "1삭의 그림을 히요리 이미지로 변경했습니다. 패 종류와 판정은 바뀌지 않습니다."
        ]
    },
    {
        id: "2026-12-04-reframed-lobby",
        date: "2026.12.04",
        title: "로비와 대기실 화면 개편",
        items: [
            "로비에 온라인 대국과 별빛공방을 나란히 배치하고, 친선·연습 대국과 스킨 보관함을 바로 찾을 수 있게 정리했습니다.",
            "로비의 전신 일러스트는 기존 기본 이미지로 되돌렸습니다. 기존 프로필 장식과 장착 상태는 바뀌지 않습니다.",
            "친선 대기실에 네 좌석과 준비 상태를 따로 표시합니다.",
            "마이페이지의 순위 분포와 최근 대국을 분리하고, 환경설정의 항목을 상단 탭으로 모았습니다."
        ]
    },
    {
        id: "2026-12-04-christmas-lobby",
        date: "2026.12.04",
        title: "크리스마스 로비 테마",
        items: [
            "멤버 14명의 프로필과 로비 일러스트를 새로 그렸습니다. 기존 겨울 로비와 배경음악 설정은 유지됩니다.",
            "환경설정 → 화면 및 연출의 첫 번째 항목인 로비 배경에서 기본 또는 크리스마스를 고를 수 있습니다.",
            "로그인 후 로비에서는 새 BGM 별빛의 겨울이 재생됩니다. 환경설정 → 사운드에서 기본 BGM으로 바꿀 수 있습니다.",
            "배경을 전환해도 멤버 일러스트는 바뀌지 않으며, 밝은 모드와 다크 모드에서 모두 사용할 수 있습니다.",
            "별빛공방의 기간 한정 뽑기 탭에서 크리스마스 시즌을 체험할 수 있습니다. 별빛과 실제 보유 스킨은 변경되지 않습니다.",
            "공지 목록과 본문이 따로 스크롤되며, 다른 공지를 골라도 팝업의 위치와 크기가 유지됩니다.",
            "모바일 로비의 이벤트 배너 번호 표시를 작게 정리하고, 이전·다음 버튼의 터치 영역은 유지했습니다.",
            "론·쯔모 선언 시 사선이 양쪽에서 제자리로 차오르고, 캐릭터가 짧게 나타나도록 연출을 바꿨습니다.",
            "모바일 가로 대국에서 판을 키우고, 좌석 카드와 타패 영역을 분리했습니다. 판 중앙에는 국과 남은 패만 표시합니다.",
            "처음 로비에 올 때 경험을 고르고, 처음인 분은 실제 화면으로 배우는 첫 대국 모험을 시작할 수 있습니다. 설정 → 도움말에서 언제든 다시 볼 수 있습니다.",
            "대국 우측 상단의 빠른 설정에서 다크 모드, 패 숫자·문자 표시, 위험패 안내를 바로 바꿀 수 있습니다.",
            "대국의 빠른 설정에 전체화면 버튼을 추가했습니다. 높이가 낮은 가로 화면에서는 여백을 줄이고, 너무 작은 화면에서는 회전·펼치기 안내를 표시합니다.",
            "STAR TRAIL의 별빛과 따뜻한 무대 조명을 참고해 밝은·어두운 화면의 배경, 글자, 버튼 톤을 함께 손봤습니다.",
            "환경설정 → 문의하기에서 기능 문의와 버그 제보를 보낼 수 있고, 버그 제보에는 화면 캡처 한 장을 첨부할 수 있습니다."
        ]
    },
    {
        id: "2026-12-04-standard-art",
        date: "2026.12.04",
        title: "STAR TRAIL 베타 · 기본 일러스트 및 화면 업데이트",
        items: [
            "멤버 14명의 로비 전신과 프로필을 기존 기본 일러스트로 되돌렸습니다. 로비와 별빛공방의 조명에는 멤버별 포인트색을 사용합니다.",
            "마이페이지를 프로필과 전적 영역으로 재구성하고, 칭호의 장착 상태·조건·조작 버튼을 분리했습니다.",
            "대국 화면의 국 표시와 플레이어 카드를 정리했습니다. 리치봉은 선언한 좌석에 놓이고, 이모티콘 창은 다른 카드에 가리지 않습니다.",
            "온라인 매칭, 친선 대국, 별빛공방 팝업의 가독성과 조작을 개선했습니다. 라이트 로비와 로딩 연출, 출석 게이지도 손봤습니다."
        ]
    },
    {
        id: "2026-12-06-room-profile-workshop",
        date: "2026.12.06",
        title: "친선 대기실 · 마이페이지 · 별빛공방 개선",
        items: [
            "친선 대기실: 로비와 배경을 맞추고, 초대 코드는 화면에 표시하지 않고 복사할 수 있게 했습니다.",
            "친선 대기실: 빈 좌석과 준비 상태를 구분하고, 내 카드에 장착한 칭호를 표시합니다.",
            "마이페이지: 주요 전적, 순위 분포, 최근 대국을 한곳에서 확인할 수 있도록 정리했습니다.",
            "프로필 관리: 칭호·오시·스킨 메뉴와 환경설정을 구분했습니다.",
            "별빛공방: 일반·크리스마스와 스킨 종류의 선택 상태를 더 또렷하게 표시합니다."
        ]
    },
    {
        id: "2026-12-04-stage-ui-beta",
        date: "2026.12.04",
        title: "STAR TRAIL 베타 · 화면 재설계",
        items: [
            "타이틀, 로그인·가입, 로비를 새 화면 구조로 나누고 대국 선택을 한곳에 모았습니다.",
            "온라인·친선 대국, 대기실 좌석, 공지와 출석부를 쓰는 순서에 맞춰 재구성했습니다.",
            "스킨 보관함·별빛공방·내 프로필·환경설정의 탐색 위치와 정보 순서를 바꿨습니다.",
            "대국에서 대기패를 독립 영역에 표시하고, 판을 정리할 때 점수판이 비치지 않도록 했습니다.",
            "국별 결과와 최종 결과의 레이아웃을 분리하고, 최종 대국 결과에서 표시 캐릭터의 보이스를 재생합니다.",
            "더블리치·론·쯔모 선언 연출은 유지했습니다.",
            "타이틀을 중앙에 배치하고 주요 버튼을 하늘색으로 통일했습니다. 별빛공방은 온라인 대국 바로 아래로 올렸습니다.",
            "공방과 보관함은 상단 탐색과 하단 조작을 분리했고, 주요 페이지 헤더 및 결과판 여백을 정리했습니다.",
            "밝은 로비와 로딩 원 연출을 정리했습니다. 온라인 매칭과 친선 대국 팝업을 다듬고, 공방의 수집 현황·획득 확률·뽑기 내역에 독립 스크롤을 적용했습니다.",
            "마이페이지를 프로필과 전적 영역으로 나누고 칭호 변경 화면에 장착 상태·조건·조작 영역을 분리했습니다. 대국에서는 플레이어 카드, 이모티콘 위치와 리치봉 표시를 정리했습니다."
        ]
    },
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
        dialog.querySelector("#notice_title")?.focus({ preventScroll: true });
        return () => dialog.close();
    }, []);

    useEffect(() => {
        if (detail_ref.current) {
            detail_ref.current.scrollTop = 0;
        }
    }, [selected_id]);

    return (
        <dialog className="hall_notice hall_archive_dialog ui_stage_popup" ref={dialog_ref} onClick={dialog_backdrop(() => on_close(hide_notice))} onCancel={(event) => {
            event.preventDefault();
            on_close(hide_notice);
        }} aria-labelledby="notice_title">
            <header className="notice_header ui_stage_popup_heading">
                <div>
                    <h2 id="notice_title" tabIndex={-1}>공지사항</h2>
                </div>
                <UiClose onClick={() => on_close(hide_notice)} />
            </header>
            <div className="notice_body">
                <nav className="notice_list" aria-label="공지 목록">
                    {notices.map((notice) => (
                        <button className="notice_archive_entry" type="button" key={notice.id} aria-current={selected_id === notice.id ? "true" : undefined} onClick={() => set_selected_id(notice.id)}>
                            <span><small>{notice.date}</small><strong>{notice.title}</strong></span>
                        </button>
                    ))}
                </nav>
                <article className="notice_detail" ref={detail_ref} tabIndex={0} aria-labelledby="notice_article_title">
                    <div key={selected.id}>
                        <header className="notice_article_header">
                            <time dateTime={selected.date.replaceAll(".", "-")}>{selected.date}</time>
                            <h3 id="notice_article_title">{selected.title}</h3>
                        </header>
                        <ul className="notice_article_updates">
                            {selected.items.map((item) => <li key={item}>{item}</li>)}
                        </ul>
                    </div>
                </article>
            </div>
            <footer className="notice_footer">
                <UiCheckbox className="notice_check" checked={hide_notice} onChange={(event) => set_hide_notice(event.target.checked)}>하루 동안 보지 않기</UiCheckbox>
            </footer>
        </dialog>
    );
}

export default function Lobby({ on_online_open, online_waiting = false, on_cancel_waiting }) {
    const winter_enabled = get_settings().christmas_lobby;
    const [winter_art, set_winter_art] = useState(() => winter_enabled ? "pending" : "idle");
    useEffect(() => {
        if (!winter_enabled) return undefined;
        let active = true;
        const delay = window.setTimeout(() => {
            if (active) set_winter_art("loading");
        }, 180);
        const background = new Image();
        background.src = winter_lounge;
        background.decode().then(() => {
            if (active) set_winter_art("ready");
        }).catch(() => {
            if (active) set_winter_art("unavailable");
        }).finally(() => window.clearTimeout(delay));
        return () => {
            active = false;
            window.clearTimeout(delay);
        };
    }, [winter_enabled]);
    const [online_count, set_online_count] = useState(null);
    const queue_counts = use_queue_counts();

    const [admin_players, set_admin_players] = useState(null);
    const [admin_open, set_admin_open] = useState(false);
    const admin_dialog = useRef(null);

    useEffect(() => {
        if (admin_open && !admin_dialog.current?.open) {
            admin_dialog.current?.showModal();
        }
    }, [admin_open]);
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
    const [is_result_preview_open, set_is_result_preview_open] = useState(false);
    const [is_online_preview_open, set_is_online_preview_open] = useState(false);
    const [is_ron_preview_open, set_is_ron_preview_open] = useState(false);
    const [is_dev_console_open, set_is_dev_console_open] = useState(false);
    const profile = useSyncExternalStore(subscribe_auth, get_player, get_token) || get_profile();
    const profile_skin = get_display_profile(profile);
    const profile_frame = profile_frame_attributes(profile_skin);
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
    useEffect(() => {
        if (profile_skin?.season !== "christmas_2026") return;
        const next = lobby_characters.findIndex((item) => item.id === profile_skin.member);
        if (next >= 0) set_character_index(next);
    }, [profile_skin?.id, profile_skin?.member, profile_skin?.season]);
    const [is_paused, set_is_paused] = useState(() => !get_settings().character_auto);
    const character = lobby_characters[character_index];
    const [actor_outgoing, set_actor_outgoing] = useState("");
    const actor_request = useRef(0);
    const actor_rolling = useRef(false);
    const actor_next_direction = useRef(0);
    const actor_move_ref = useRef(null);
    useEffect(() => () => { actor_request.current++; }, []);
    const [stage_color, set_stage_color] = useState(stage_blue);

    useEffect(() => {
        if (character.stage_color) {
            return;
        }

        const image = character_ref.current?.querySelector(".hall_actor_current");
        const source = character.image;
        if (!source || !image) {
            set_stage_color(stage_blue);
            return;
        }

        function update_stage_color() {
            set_stage_color(image.naturalWidth ? get_stage_color(image, source) : stage_blue);
        }

        if (image.complete) {
            update_stage_color();
            return;
        }

        image.addEventListener("load", update_stage_color);
        image.addEventListener("error", update_stage_color);
        return () => {
            image.removeEventListener("load", update_stage_color);
            image.removeEventListener("error", update_stage_color);
        };
    }, [character.image, character.stage_color]);

    useEffect(() => {
        refresh_skins().catch(console.error);
    }, []);

    function play_character_motion(image, client_x, client_y) {
        const stage = character_ref.current;
        // A tap is anchored to the interactive stage, not to the current image\'s decode state.
        if (!stage || !get_settings().motion || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            return;
        }

        const rect = stage.getBoundingClientRect();
        if (client_x < rect.left || client_x > rect.right || client_y < rect.top || client_y > rect.bottom) {
            return;
        }

        const active_reactions = stage.querySelectorAll(".hall_reaction");
        if (active_reactions.length >= 3) active_reactions[0].remove();
        const layer = document.createElement("span");
        layer.className = "hall_reaction";
        layer.setAttribute("aria-hidden", "true");
        layer.style.left = `${client_x - rect.left}px`;
        layer.style.top = `${client_y - rect.top}px`;
        layer.style.color = character.stage_color ?? stage_color;
        const response_by_member = {
            hina: ["❄", "✧", -.42, 4],
            hiyori: ["✿", "❀", .38, 5],
            huya: ["☾", "✧", -.68, 4],
            lize: ["✦", "◇", .22, 5],
            mary: ["✶", "✧", -.29, 5],
            mashiro: ["✹", "☆", .52, 5],
            nana: ["♡", "✦", -.23, 5],
            rang: ["✹", "✶", .64, 5],
            riko: ["♪", "♫", .91, 4],
            rin: ["◇", "❅", -.36, 4],
            shibuki: ["ϟ", "✦", -.76, 5],
            tabi: ["◦", "❋", .78, 4],
            toa: ["✧", "◇", -.50, 4],
            yuni: ["✧", "♡", .33, 5]
        };
        const [mark, secondary, bias, member_count] = response_by_member[character.id] ?? ["✦", "✧", .2, 4];
        if (image?.isConnected && image.naturalWidth && typeof image.animate === "function") {
            image.getAnimations().filter((animation) => animation.id === "hall_actor_tap").forEach((animation) => animation.cancel());
            const reaction = image.animate([
                { translate: "0 0", rotate: "0deg", scale: 1 },
                { translate: "0 1px", rotate: (bias * -.28) + "deg", scale: .994, offset: .12 },
                { translate: (bias * 6) + "px -12px", rotate: (bias * 1.9) + "deg", scale: 1.024, offset: .39 },
                { translate: (bias * 1.5) + "px -2px", rotate: (bias * .38) + "deg", scale: 1.005, offset: .74 },
                { translate: "0 0", rotate: "0deg", scale: 1 }
            ], { duration: 680 + member_count * 14, easing: "cubic-bezier(.36,.08,.25,1)" });
            reaction.id = "hall_actor_tap";
        }
        const count = member_count + 6;
        const radius = Math.max(62, Math.min(166, Math.min(rect.width, rect.height) * .29));
        stage.appendChild(layer);

        for (let index = 0; index < 2; index += 1) {
            const ring = document.createElement("span");
            ring.className = "hall_reaction_ring";
            ring.style.width = `${2 * radius}px`;
            ring.style.height = `${2 * radius}px`;
            ring.style.boxSizing = "border-box";
            ring.style.borderWidth = `${index === 0 ? 3 : 2}px`;
            ring.style.boxShadow = "none";
            layer.appendChild(ring);
            ring.animate([
                { opacity: 0, transform: "translate(-50%, -50%) scale(.18)" },
                { opacity: .40 - index * .10, transform: "translate(-50%, -50%) scale(.53)", offset: .21 },
                { opacity: 0, transform: `translate(-50%, -50%) scale(${1.22 + index * .18})` }
            ], { duration: 670 + index * 90, delay: index * 62, easing: "cubic-bezier(.18,.62,.35,1)", fill: "both" });
        }

        for (let index = 0; index < count; index += 1) {
            const spark = document.createElement("i");
            const angle = index / count * Math.PI * 2 + bias;
            const distance = radius * (.62 + (index % 4) * .15);
            const x = Math.round(Math.cos(angle) * distance);
            const y = Math.round(Math.sin(angle) * distance - 8);
            const size = index % 4 === 0 ? 29 : index % 2 === 0 ? 23 : 17;
            spark.textContent = index % 2 === 0 ? mark : secondary;
            spark.style.fontSize = `${size}px`;
            spark.style.color = "inherit";
            spark.style.textShadow = "0 0 2px #fff, 0 0 8px currentColor";
            layer.appendChild(spark);
            spark.animate([
                { opacity: 0, transform: "translate(-50%, -50%) scale(.32)" },
                { opacity: 1, transform: `translate(calc(-50% + ${x * .48}px), calc(-50% + ${y * .48}px)) scale(1.15)`, offset: .31 },
                { opacity: 0, transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) scale(.72)` }
            ], { duration: 560 + (index % 3) * 48, delay: (index % 4) * 16, easing: "cubic-bezier(.2,.65,.32,1)", fill: "both" });
        }

        const lifetime = layer.animate([{ opacity: 1 }, { opacity: 1 }], { duration: 760 });
        lifetime.onfinish = () => layer.remove();
    }

    function actor_source(member) {
        if (!winter_enabled && profile_skin?.id !== "christmas_profile_" + member.id) return member.image;
        return winter_characters["../assets/images/skin/winter/lobby_character_" + member.id + "_winter.png"] || member.image;
    }

    const actor_image = actor_source(character);

    function finish_actor_change() {
        set_actor_outgoing("");
        actor_rolling.current = false;
        const next = actor_next_direction.current;
        actor_next_direction.current = 0;
        if (next) actor_move_ref.current?.(next);
    }

    function change_character(direction) {
        if (actor_rolling.current) {
            actor_next_direction.current = direction;
            return;
        }
        const current = character_ref.current?.querySelector(".hall_actor_current");
        const next = (character_index + direction + lobby_characters.length) % lobby_characters.length;
        const source = actor_source(lobby_characters[next]);
        const smooth = current?.naturalWidth && source &&
            !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        character_ref.current?.querySelector(".hall_reaction")?.remove();
        if (!smooth) {
            set_character_index(next);
            return;
        }
        actor_rolling.current = true;
        const request = ++actor_request.current;
        const image = new Image();
        image.src = source;
        const ready = typeof image.decode === "function" ? image.decode() : Promise.resolve();
        ready.then(() => {
            if (request !== actor_request.current) return;
            set_actor_outgoing(current.currentSrc || current.src);
            set_character_index(next);
        }).catch(() => {
            if (request !== actor_request.current) return;
            finish_actor_change();
        });
    }

    actor_move_ref.current = change_character;

    useLayoutEffect(() => {
        if (!actor_outgoing) return;
        const stage = character_ref.current;
        const before = stage?.querySelector(".hall_actor_previous");
        const after = stage?.querySelector(".hall_actor_current");
        if (!before?.animate || !after?.animate) {
            finish_actor_change();
            return;
        }
        const timing = { duration: 430, easing: "cubic-bezier(.32,.12,.26,1)", fill: "both" };
        const outgoing = before.animate([{ opacity: 1 }, { opacity: 0 }], timing);
        const incoming = after.animate([{ opacity: 0 }, { opacity: 1 }], timing);
        incoming.finished.then(finish_actor_change).catch(() => {});
        return () => {
            outgoing.cancel();
            incoming.cancel();
        };
    }, [actor_outgoing, character_index]);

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
                    actor_move_ref.current?.(1);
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
            gsap.from(".hall_hud, .hall_dock", {
                opacity: 0,
                stagger: 0.065,
                duration: 0.55,
                ease: "power2.out",
                clearProps: "opacity,transform"
            });
        }, lobby_ref);
        return () => context.revert();
    }, []);

    return (
        <section className="hall_lobby" data-winter={winter_enabled ? winter_art : undefined} ref={lobby_ref} style={{ "--hall_actor_color": character.stage_color ?? stage_color }}>
            <div className="hall_stage_meteors" aria-hidden="true">
                <i />
                <i />
                <i />
            </div>
            {winter_enabled && winter_art === "loading" && (
                <div className="hall_waiting" role="status">겨울 풍경을 불러오는 중</div>
            )}
            <header className="hall_hud">
                <HallButton className="hall_player" aria-label="마이페이지" onClick={() => navigate("/mypage")}>
                    <span className="hall_player_portrait" aria-hidden="true" {...profile_frame}>
                        <ProfileFrame kind={profile_frame["data-profile-frame"]} member={profile_frame["data-profile-member"]} />
                        {profile_skin?.image ? <img src={profile_skin.image} alt="" draggable={false} /> : (profile_skin?.symbol || "✦")}
                    </span>
                    <span className="hall_player_lines">
                        <span className="hall_player_title_slot"><PlayerTitle title={equipped_title} /></span>
                        <strong className="hall_player_name">
                            {profile.oshi?.oshi_mark && <span className="hall_player_oshi">{profile.oshi.oshi_mark}</span>}
                            <span className="hall_player_nickname">{profile.nickname || "플레이어"}</span>
                        </strong>
                    </span>
                </HallButton>
                <div className="hall_hud_tools" aria-label="로비 바로가기">
                    <span className="hall_presence" data-ready={online_count !== null} role="status" aria-atomic="true">
                        <span>현재 접속</span>
                        <strong>{online_count === null ? "—" : online_count.toLocaleString() + "명"}</strong>
                    </span>
                    <HallButton className="hall_balance" onClick={() => navigate("/gacha")} aria-label="별빛공방으로 이동">
                        <span>별빛 <strong>{get_rewards().balance.toLocaleString()}</strong></span>
                    </HallButton>
                    {admin_players !== null && <HallButton onClick={() => set_admin_open(true)}>접속 관리</HallButton>}
                    {(import.meta.env.DEV || admin_players !== null) && <HallButton onClick={() => set_is_dev_console_open(true)}>DEV</HallButton>}
                    <HallButton className="hall_glyph_button hall_settings_entry" aria-label="환경설정" onClick={() => navigate("/settings")}><HallIcon name="settings" /></HallButton>
                </div>
            </header>
            {admin_open && admin_players !== null && (
                <dialog
                    ref={admin_dialog}
                    className="lobby_admin_panel ui_stage_popup"
                    aria-labelledby="lobby_admin_title"
                    onClick={dialog_backdrop(() => set_admin_open(false))}
                    onClose={() => set_admin_open(false)}
                >
                    <header>
                        <h2 id="lobby_admin_title">접속 관리 · {admin_players.length}명</h2>
                        <UiClose onClick={() => set_admin_open(false)} />
                    </header>
                    <div className="lobby_admin_list">
                        {admin_players.length === 0 && <p>접속 중인 플레이어가 없습니다.</p>}
                        {admin_players.map((player, index) => (
                            <div key={index}><strong>{player.nickname}</strong><span>{player.status}</span></div>
                        ))}
                    </div>
                </dialog>
            )}
            {profile.oshi_selected_at == null && <OshiPicker on_close={() => {}} />}
            <div className="hall_gallery">
                <div className="hall_banner_name">
                    <h1 aria-label="파스텔 마작"><img className="hall_wordmark" src={logo_wordmark} alt="PASTEL MAHJONG" /></h1>
                </div>
                <div className="hall_actor" ref={character_ref} role="button" tabIndex={0} aria-label={character.name + " 터치 반응"}
                    onKeyDown={(event) => {
                        if (event.key !== "Enter" && event.key !== " ") return;
                        event.preventDefault();
                        const image = event.currentTarget.querySelector(".hall_actor_current");
                        const rect = image?.getBoundingClientRect();
                        if (rect) play_character_motion(image, rect.left + rect.width / 2, rect.top + rect.height * .49);
                    }}
                    onPointerDown={(event) => {
                        if (!event.isPrimary || event.button !== 0) return;
                        drag_ref.current = { id: event.pointerId, x: event.clientX, y: event.clientY, image: event.currentTarget.querySelector(".hall_actor_current") };
                        event.currentTarget.setPointerCapture(event.pointerId);
                    }}
                    onPointerUp={(event) => {
                        const drag = drag_ref.current;
                        if (!drag || drag.id !== event.pointerId) return;
                        drag_ref.current = null;
                        const distance = event.clientX - drag.x;
                        const vertical = event.clientY - drag.y;
                        if (Math.abs(distance) > 45 && Math.abs(distance) > Math.abs(vertical)) change_character(distance < 0 ? 1 : -1);
                        else if (Math.abs(distance) < 12 && Math.abs(vertical) < 12) play_character_motion(event.currentTarget.querySelector(".hall_actor_current"), event.clientX, event.clientY);
                    }}
                    onPointerCancel={() => { drag_ref.current = null; }}
                    onLostPointerCapture={() => { drag_ref.current = null; }}>
                    <svg className="hall_actor_orbit" viewBox="0 0 500 500" fill="none" aria-hidden="true" focusable="false">
                        <g className="hall_orbit_wide">
                            <circle cx="250" cy="250" r="228" strokeDasharray="270 65 93 53 252 700" transform="rotate(-65 250 250)" />
                            <path d="M250 17l2.2 5.8 5.8 2.2-5.8 2.2-2.2 5.8-2.2-5.8-5.8-2.2 5.8-2.2Z" fill="currentColor" stroke="none" />
                        </g>
                        <g className="hall_orbit_inner">
                            <circle cx="250" cy="250" r="196" strokeDasharray="335 90 80 450 276" transform="rotate(97 250 250)" />
                            <circle cx="446" cy="250" r="3" fill="currentColor" stroke="none" />
                        </g>
                    </svg>
                    {actor_outgoing && <img key={"out_" + character.id} className="hall_actor_previous" src={actor_outgoing} style={{ "--hall_sprite_scale": lobby_actor_scale(actor_outgoing) }} alt="" aria-hidden="true" draggable={false} />}
                    {character.image && <img
                        key={character.id}
                        className={"hall_actor_current" + (actor_outgoing ? " is_fading" : "")}
                        src={actor_image}
                        style={{ "--hall_sprite_scale": lobby_actor_scale(actor_image) }}
                        alt={character.name}
                        draggable={false}
                    />}
                </div>
                <div className="hall_actor_controls" aria-label="캐릭터 조작">
                    <HallButton className="hall_glyph_button" aria-label="이전 캐릭터" onClick={() => change_character(-1)}><HallIcon name="prev" /></HallButton>
                    <div className="hall_caption" aria-live="polite">
                        <strong>{character.name}</strong>
                        <small>{character_index + 1} / {lobby_characters.length}</small>
                    </div>
                    <HallButton className="hall_glyph_button" aria-label="다음 캐릭터" onClick={() => change_character(1)}><HallIcon name="next" /></HallButton>
                    <HallButton className="hall_glyph_button" aria-label={is_paused ? "자동 전환 재생" : "자동 전환 정지"} onClick={() => set_is_paused(!is_paused)}><HallIcon name={is_paused ? "play" : "pause"} /></HallButton>
                </div>
                <aside className="hall_bulletin" aria-label="이벤트">
                    <div className="hall_bulletin_links" role="group" aria-label="이벤트 바로가기">
                        <HallButton className="hall_text_button" onClick={() => set_notice_open(true)}>공지</HallButton>
                        <PlayerFeatures mode="attendance" lobby automatic={attendance_ready && !notice_open} />
                    </div>
                    <LobbyBanner />
                </aside>
            </div>
            <nav className="hall_dock" aria-label="로비 콘텐츠">
                <HallButton tone="play" onClick={on_online_open}>
                    <span><strong>온라인 대국</strong><small>동풍 {queue_counts?.tonpuu ?? 0}/4 · 반장 {queue_counts?.hanchan ?? 0}/4</small></span>
                </HallButton>
                <HallButton onClick={() => open_mode("friend")}><strong>친선 대국</strong></HallButton>
                <HallButton onClick={() => open_mode("practice")}><strong>연습 대국</strong></HallButton>
                <HallButton onClick={() => navigate("/collection")}><strong>스킨 보관함</strong></HallButton>
                <HallButton tone="reward" onClick={() => navigate("/gacha")}>
                    <span><strong>별빛공방</strong><small>스킨 뽑기</small></span>
                </HallButton>
            </nav>
            <dialog ref={cancel_dialog} className="queue_cancel_dialog match_hall_confirm ui_stage_popup" aria-labelledby="queue_cancel_title" onCancel={(event) => { if (cancel_busy) event.preventDefault(); }}>
                <h2 id="queue_cancel_title" tabIndex={-1} autoFocus className="ui_stage_popup_heading">매칭 대기를 취소하시겠습니까?</h2>
                <p>취소하면 현재 대기를 마치고 선택한 대국으로 이동합니다.</p>
                {cancel_error && <p role="alert">{cancel_error}</p>}
                <div className="queue_cancel_actions">
                    <UiButton ui_kind="action" disabled={cancel_busy} onClick={() => cancel_dialog.current.close()}>계속 대기</UiButton>
                    <UiButton ui_kind="action" className="danger_action" disabled={cancel_busy} onClick={confirm_cancel}>매칭 취소</UiButton>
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
            className="dev_test_console ui_stage_popup"
            aria-labelledby="dev_test_console_title"
            onCancel={(event) => {
                event.preventDefault();
                on_close();
            }}
            onClick={dialog_backdrop(on_close)}
        >
            <header className="dev_test_console_header ui_stage_popup_heading">
                <div>
                    <h2 id="dev_test_console_title">테스트 콘솔</h2>
                </div>
                <UiClose onClick={on_close} aria-label="테스트 콘솔 닫기" />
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
                <UiButton className="ui_close_text" ui_kind="compact" type="button" onClick={on_close}>닫기</UiButton>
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
