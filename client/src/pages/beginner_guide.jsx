import "../styles/pages/pastel_control_scenes.scss";
import "../styles/pages/_guided_table.scss";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Entry from "./entry";
import SceneTrails from "../components/scene_trails";
import MahjongTile from "../components/mahjong_tile";
import { WinDeclaration } from "../components/game_table";
import use_game_sounds from "../hooks/use_game_sounds";
import { LobbyReturnButton, UiButton, UiClose } from "../components/ui_controls";
import board from "../assets/images/guide/board.jpg";
import quick from "../assets/images/guide/quick.jpg";
import board_dark from "../assets/images/guide/board_dark.jpg";
import quick_dark from "../assets/images/guide/quick_dark.jpg";
import { get_settings } from "../services/settings";
import { finish_signup_onboarding, has_signup_onboarding } from "../services/auth";

const onboarding_choices = new Set();

function onboarding_key(player_id) {
    return `pastel_beginner_v1:${player_id}`;
}

function has_onboarded(player_id) {
    if (!player_id) return false;
    if (onboarding_choices.has(player_id)) return true;

    return ["localStorage", "sessionStorage"].some((storage) => {
        try {
            return window[storage].getItem(onboarding_key(player_id)) === "done";
        } catch {
            return false;
        }
    });
}

function remember_onboarding(player_id) {
    if (!player_id) return;

    finish_signup_onboarding(player_id);
    onboarding_choices.add(player_id);
    for (const storage of ["localStorage", "sessionStorage"]) {
        try {
            window[storage].setItem(onboarding_key(player_id), "done");
        } catch {
            // The other storage or the in-memory flag can still keep the choice.
        }
    }
}
export function LobbyOnboarding({ player_id, children }) {
    const navigate = useNavigate();
    const dialog_ref = useRef(null);
    const [complete, set_complete] = useState(() => !has_signup_onboarding(player_id) || has_onboarded(player_id));
    const [choice, set_choice] = useState(null);

    useEffect(() => {
        const dialog = dialog_ref.current;
        if (dialog && !dialog.open) {
            dialog.showModal();
        }
    }, [complete, choice]);

    useEffect(() => {
        if (!choice) {
            return;
        }
        const timer = window.setTimeout(() => {
            if (choice === "guide") {
                navigate("/guide", { replace: true });
            } else {
                set_complete(true);
            }
        }, 420);
        return () => window.clearTimeout(timer);
    }, [choice, navigate]);

    function choose(destination) {
        remember_onboarding(player_id);
        set_choice(destination);
    }

    if (complete) {
        return children;
    }

    if (choice) {
        return <Entry loading loading_message={choice === "guide" ? "첫 대국 모험을 준비하고 있어요…" : "로비로 이동하고 있어요…"} />;
    }

    return (
        <>
            <div className="beginner_gate_bg" aria-hidden="true" />
            <dialog className="beginner_gate hall_onboard" ref={dialog_ref} aria-labelledby="beginner_gate_title" onCancel={(event) => event.preventDefault()}>
                <p className="beginner_kicker">첫 대국 준비</p>
                <h1 id="beginner_gate_title" autoFocus tabIndex={-1}>리치마작 해보셨나요?</h1>
                <p>처음이라면 패 한 장부터 같이 시작해요.</p>
                <div className="beginner_gate_choices">
                    <UiButton ui_kind="primary" onClick={() => choose("guide")}>처음이에요</UiButton>
                    <UiButton ui_kind="action" onClick={() => choose("lobby")}>해봤어요</UiButton>
                </div>
                <p className="beginner_gate_replay">나중에도 설정 → 도움말에서 다시 볼 수 있어요.</p>
            </dialog>
        </>
    );
}

const lessons = [
    ["한 장 버리기", "내 차례에는 패를 한 장 버려요. 먼저 아래 패 중 하나를 골라보세요."],
    ["같은 패로 짝 만들기", "같은 패 두 장을 ‘머리’라고 해요. 5만과 똑같은 패를 찾아보세요."],
    ["쯔모와 론 고르기", "마지막 패를 어디서 얻었는지에 따라 버튼이 달라요."]
];
const tiles = [
    ["man:2", "2만"], ["man:3", "3만"], ["man:4", "4만"],
    ["pin:5", "5통"], ["sou:7", "7삭"]
];
const answers = [["pin:5", "5통"], ["man:4", "4만"], ["man:5", "5만"]];
const melds = [
    ["man:2", "man:3", "man:4"], ["pin:4", "pin:5", "pin:6"],
    ["sou:6", "sou:7", "sou:8"], ["red", "red", "red"]
];
const map_points = [
    { label: "내 손패", x: 50, y: 83.07, w: 30.22, h: 5.64, note: "아래 줄이 내 패예요. 내 차례에 버릴 패를 여기서 골라요." },
    { label: "국과 남은 패", x: 50, y: 53.27, w: 9.37, h: 17.93, note: "판 가운데에는 진행 중인 국과 남은 패 수가 나와요." },
    { label: "타패 버튼", x: 78.43, y: 94.38, w: 15.77, h: 6, note: "패를 고른 뒤 화면 오른쪽 아래의 ‘타패’를 누르면 그 패를 버려요." },
    { label: "빠른 설정", x: 89.89, y: 3.36, w: 5.91, h: 4.57, note: "대국 중에도 패의 문자 표시나 어두운 테마를 바꿀 수 있어요." }
];

function GuideTile({ code }) {
    const [type, number] = code.split(":");
    return <MahjongTile tile={{ type, number: number ? Number(number) : null }} size="small" />;
}

export default function BeginnerGuide({ player_id }) {
    useEffect(() => {
        remember_onboarding(player_id);
    }, [player_id]);

    const navigate = useNavigate();
    const heading = useRef(null);
    const overview = useRef(null);
    const overview_launch = useRef(null);
    const [step, set_step] = useState(0);
    const [selected, set_selected] = useState(null);
    const [discarded, set_discarded] = useState(false);
    const [paired, set_paired] = useState(false);
    const [wins, set_wins] = useState(0);
    const [declaration, set_declaration] = useState(null);
    const guide_declaration = { players: [], status: "playing", last_action: declaration ? { type: declaration, turn_number: wins } : null };
    use_game_sounds(guide_declaration, wins === 1 ? "guide_ron" : "guide_tsumo", null, 0);
    useEffect(() => {
        if (!declaration) return;
        const time = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 620 : 1750;
        const timer = window.setTimeout(() => {
            set_declaration(null);
            set_wins((value) => value + 1);
        }, time);
        return () => window.clearTimeout(timer);
    }, [declaration]);
    const [hint, set_hint] = useState("");
    const [point, set_point] = useState(0);
    const active = map_points[point];
    const dark = get_settings().dark_mode;
    const passed = [discarded, paired, wins === 2];
    const done = passed[step];
    const [title, instructions] = lessons[step];
    const first_match = step === lessons.length - 1 && done;

    useEffect(() => {
        heading.current?.focus({ preventScroll: true });
    }, [step]);

    function go(next) {
        set_hint("");
        set_step(next);
    }

    function pick_pair(code, label) {
        if (code === "man:5") {
            set_paired(true);
            set_hint("");
        } else {
            set_hint(`${label}은 5만과 다른 패예요. 같은 무늬와 숫자를 찾아보세요.`);
        }
    }

    function answer(kind) {
        if (declaration || wins === 2) return;
        const correct = wins === 0 ? "쯔모" : "론";
        if (kind !== correct) {
            set_hint(wins === 0 ? "이번엔 내 손으로 뽑았어요. ‘쯔모’를 눌러보세요." : "이번엔 상대가 버렸어요. ‘론’을 눌러보세요.");
            return;
        }
        set_hint(wins === 0 ? "맞아요. 직접 뽑으면 쯔모예요. 이번엔 상대가 버린 패로 해볼게요." : "");
        set_declaration(kind === "론" ? "ron" : "tsumo");
    }

    let feedback = "패를 하나 고르면 ‘이 패 버리기’가 켜져요.";
    if (step === 0 && selected) feedback = discarded ? `${selected[1]}을 버렸어요. 이제 상대 차례예요.` : `${selected[1]}을 골랐어요. ‘이 패 버리기’를 눌러보세요.`;
    if (step === 1) feedback = paired ? "5만 두 장이 짝을 이뤘어요. 이 짝을 ‘머리’라고 해요." : "숫자가 같아도 종류가 다르면 짝이 아니에요.";
    if (step === 2) feedback = wins === 2 ? "완료! 직접 뽑으면 쯔모, 상대가 버린 패로 이기면 론이에요." : "여기서는 이길 수 있는 손패가 이미 준비돼 있어요.";

    return (
        <section className="learning_arena" aria-labelledby="guided_title" data-motion={get_settings().motion !== false}>
            <SceneTrails studio />
            <header className="learning_header">
                <LobbyReturnButton className="learning_exit" onClick={() => navigate("/lobby")} />
                <strong className="learning_guide_title">첫 대국 가이드</strong>
                            </header>

            <main className="learning_sheet" data-step={step}>
                <aside className="learning_brief">
                    <ol className="learning_progress" aria-label="연습 단계">
                        {lessons.map(([label], i) => (
                            <li key={label} aria-current={i === step ? "step" : undefined} data-past={passed[i]}>
                                <span aria-hidden="true">{passed[i] ? "✓" : `0${i + 1}`}</span>
                                <span>{label}</span>
                            </li>
                        ))}
                    </ol>
                    <div className="learning_intro" key={step}>
                        <p className="learning_kicker">{first_match ? "모든 연습 완료" : `연습 0${step + 1}`}</p>
                        <h1 id="guided_title" ref={heading} tabIndex={-1}>{title}</h1>
                        <p>{instructions}</p>
                    </div>
                    <p className="learning_feedback" role="status" data-complete={done}>{hint || feedback}</p>
                </aside>
                <section className="learning_board" key={step} data-step={step} aria-label="연습판">
                    <div className="learning_table_badge" aria-hidden="true">{step === 0 ? (discarded ? "상대 차례" : "내 차례") : step === 1 ? "손패 연습" : "화료 연습"}</div>
                        <span className="learning_count" aria-label={`총 ${lessons.length}단계 중 ${step + 1}단계`}>0{step + 1} / 0{lessons.length}</span>
                    {step === 0 && <>
                        <div className="learning_river">
                            <span>버린 패가 놓이는 곳</span>
                            <div className="learning_slot">
                                {discarded ? <span className="learning_land"><GuideTile code={selected[0]} /></span> : null}
                            </div>
                        </div>
                        <div className="learning_hand" role="group" aria-label="연습 손패">
                            {tiles.map(tile => (
                                <button key={tile[0]} className="learning_tile" type="button" aria-label={tile[1]} aria-pressed={selected === tile && !discarded}
                                    data-empty={discarded && selected === tile} disabled={discarded} onClick={() => set_selected(tile)}>
                                    {discarded && selected === tile ? null : <GuideTile code={tile[0]} />}
                                </button>
                            ))}
                        </div>
                        <UiButton ui_kind="primary" className="learning_action" disabled={!selected || discarded} onClick={() => set_discarded(true)}>
                            {discarded ? "버리기 완료" : "이 패 버리기"}
                        </UiButton>
                    </>}
                    {step === 1 && <>
                        <div className="learning_melds" aria-label="이미 완성된 세 장짜리 묶음 네 개">
                            {melds.map((meld, i) => <div key={i}>{meld.map((code, j) => <GuideTile key={j} code={code} />)}</div>)}
                        </div>
                        <div className="learning_pair" aria-label="머리 한 쌍">
                            <GuideTile code="man:5" />
                            <div className="learning_slot">{paired ? <span className="learning_land"><GuideTile code="man:5" /></span> : <span aria-hidden="true">?</span>}</div>
                        </div>
                        <div className="learning_hand" role="group" aria-label="짝 후보">
                            {answers.map(([code, label]) => <button className="learning_tile" key={code} type="button" aria-label={label} disabled={paired} onClick={() => pick_pair(code, label)}><GuideTile code={code} /></button>)}
                        </div>
                    </>}
                    {step === 2 && <>
                        <p className="learning_scenario" key={wins}>{["내가 마지막 5만을 뽑았어요.", "상대가 마지막 5만을 버렸어요.", "두 상황 모두 맞혔어요!"][wins]}</p>
                        <div className="learning_melds learning_winning_hand" aria-label="이미 완성된 세 장짜리 묶음 네 개와 머리 한 쌍">
                            {melds.map((meld, i) => <div key={i}>{meld.map((code, j) => <GuideTile key={j} code={code} />)}</div>)}
                            <div className="learning_winning_pair"><GuideTile code="man:5" /><span className="learning_land" key={wins}><GuideTile code="man:5" /></span></div>
                        </div>
                        <div className="learning_answer" role="group" aria-label="화료 버튼">
                            {["쯔모", "론"].map(kind => <UiButton key={kind} ui_kind="surface" className={`game_action_button game_action_button_${kind === "론" ? "ron" : "tsumo"}`} data-claim={kind === "론" ? "ron" : "tsumo"} disabled={done || Boolean(declaration)} onClick={() => answer(kind)}>{kind}</UiButton>)}
                        </div>
                    </>}
                </section>
            </main>
            <footer className="learning_footer">
                <UiButton ui_kind="compact" className="learning_text_button" ref={overview_launch} onClick={() => overview.current.showModal()}>실제 대국 화면 보기</UiButton>
                <div>
                    {step > 0 && <UiButton ui_kind="action" onClick={() => go(step - 1)}>이전 단계</UiButton>}
                    <UiButton ui_kind="primary" className="learning_next" disabled={!done} onClick={() => step < 2 ? go(step + 1) : navigate("/game/practice")}>
                        {step < 2 ? "다음 단계" : "AI 연습 대국 시작"}
                    </UiButton>
                </div>
            </footer>

            {declaration && <WinDeclaration type={declaration} player={{ nickname: "연습 대국" }} label={declaration === "ron" ? "론" : "쯔모"} />}
            <dialog className="learning_overview" ref={overview} aria-labelledby="learning_overview_title" onClose={() => overview_launch.current?.focus({ preventScroll: true })}>
                <header><h2 id="learning_overview_title">대국 화면에서 어디에 있나요?</h2><UiClose onClick={() => overview.current.close()} /></header>
                <div className="learning_overview_options" aria-label="화면 안내 항목">
                    {map_points.map(({ label }, i) => <button key={label} type="button" aria-pressed={point === i} onClick={() => set_point(i)}>{label}</button>)}
                </div>
                <p role="status">{active.note}</p>
                <figure className="learning_overview_image" data-quick={point === 3}>
                    <img src={point === 3 ? (dark ? quick_dark : quick) : (dark ? board_dark : board)} alt={point === 3 ? "대국 중 빠른 설정 화면" : "실제 대국 화면"} />
                    {point !== 3 && <span aria-hidden="true" style={{ left: `${active.x}%`, top: `${active.y}%`, width: `${active.w}%`, height: `${active.h}%` }} />}
                </figure>
            </dialog>
        </section>
    );
}
