import { UiButton } from "../components/ui_controls";
import { dialog_backdrop } from "../services/dialog_backdrop";
import { useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import gsap from "gsap";
import { login, register, change_password, logout, check_availability } from "../services/auth";

const remembered_account_key = "pastel_remembered_account_id";

function read_remembered_account() {
    try {
        return localStorage.getItem(remembered_account_key) || "";
    } catch {
        return "";
    }
}

function save_remembered_account(value) {
    try {
        if (value) {
            localStorage.setItem(remembered_account_key, value);
        } else {
            localStorage.removeItem(remembered_account_key);
        }
    } catch {
        // Storage may be unavailable in private or restricted browsers.
    }
}

function validate_nickname_jamo(value) {
    return /[\u1100-\u11ff\u3130-\u318f\ua960-\ua97f\ud7b0-\ud7ff\uffa0-\uffdc]/u.test(value)
        ? "닉네임에 단독 자음이나 모음을 사용할 수 없습니다."
        : null;
}

function limit_nickname(value) {
    let result = "";
    let length = 0;

    for (const character of value) {
        if (!/^[가-힣a-zA-Z0-9_]$/.test(character) && !validate_nickname_jamo(character)) {
            continue;
        }

        const weight = /[가-힣]/.test(character) || validate_nickname_jamo(character) ? 2 : 1;

        if (length + weight > 12) {
            break;
        }

        result += character;
        length += weight;
    }

    return result;
}

export default function Auth({ mode, on_login_pending }) {
    const navigate = useNavigate();
    const panel_ref = useRef(null);
    const policy_ref = useRef(null);
    const nickname_composing = useRef(false);
    const [accepted, set_accepted] = useState(false);
    const [nickname, set_nickname] = useState("");
    const [new_password, set_new_password] = useState("");
    const [busy, set_busy] = useState(false);
    const submit_lock = useRef(false);
    const login_pending = mode === "login" && busy;
    const [account_id, set_account_id] = useState(() => mode === "login" ? read_remembered_account() : "");
    const [remember_account, set_remember_account] = useState(() => Boolean(read_remembered_account()));
    const [password, set_password] = useState("");
    const [show_password, set_show_password] = useState(false);
    const [notice, set_notice] = useState("");
    const [checks, set_checks] = useState({});
    const check_sequence = useRef({ account_id: 0, nickname: 0 });

    function update_field(field, value) {
        check_sequence.current[field] += 1;
        set_checks(previous => ({ ...previous, [field]: null }));
        if (field === "account_id") {
            set_account_id(value);
            set_notice("");
        } else {
            set_nickname(value);
        }
    }

    async function check_field(field, value) {
        const sequence = ++check_sequence.current[field];
        const validation = field === "nickname" ? validate_nickname_jamo(value) : null;
        if (validation) {
            set_checks(previous => ({ ...previous, [field]: { value, available: false, message: validation } }));
            return;
        }
        set_checks(previous => ({ ...previous, [field]: { pending: true, value } }));
        try {
            const result = await check_availability(field, value);
            if (sequence === check_sequence.current[field]) {
                set_checks(previous => ({ ...previous, [field]: { value, available: result.available, message: result.available ? (field === "account_id" ? "사용 가능한 ID입니다." : "사용 가능한 닉네임입니다.") : result.message } }));
            }
        } catch (error) {
            if (sequence === check_sequence.current[field]) {
                set_checks(previous => ({ ...previous, [field]: { value, available: false, message: error.message } }));
            }
        }
    }

    const is_register = mode === "register";
    const is_change = mode === "change";

    useLayoutEffect(() => {
        if (mode === "login") {
            const remembered_account = read_remembered_account();
            set_account_id(remembered_account);
            set_remember_account(Boolean(remembered_account));
        } else {
            set_account_id("");
        }
    }, [mode]);

    useLayoutEffect(() => {
        const modal = panel_ref.current;
        if (login_pending) {
            modal.close();
        } else if (!modal.open) {
            modal.showModal();
        }
        return () => modal.close();
    }, [login_pending]);

    useLayoutEffect(() => {
        if (!is_register || login_pending) {
            return;
        }

        const modal = panel_ref.current;
        const viewport = window.visualViewport;

        function update_viewport() {
            modal.style.setProperty("--auth_viewport_height", `${viewport?.height ?? window.innerHeight}px`);
            modal.style.setProperty("--auth_viewport_top", `${viewport?.offsetTop ?? 0}px`);
        }

        update_viewport();
        viewport?.addEventListener("resize", update_viewport);
        viewport?.addEventListener("scroll", update_viewport);
        window.addEventListener("resize", update_viewport);

        return () => {
            viewport?.removeEventListener("resize", update_viewport);
            viewport?.removeEventListener("scroll", update_viewport);
            window.removeEventListener("resize", update_viewport);
            modal.style.removeProperty("--auth_viewport_height");
            modal.style.removeProperty("--auth_viewport_top");
        };
    }, [is_register, login_pending]);

    useLayoutEffect(() => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            return;
        }

        const context = gsap.context(() => {
            gsap.from(".auth_panel", {
                opacity: 0,
                y: 20,
                duration: 0.5,
                ease: "power2.out"
            });
        }, panel_ref);

        return () => context.revert();
    }, []);

    async function submit_form(event) {
        event.preventDefault();
        if (submit_lock.current || busy || nickname_composing.current) {
            return;
        }
        if (is_register && !accepted) {
            set_notice("가입 안내를 확인해주세요.");
            return;
        }
        if (is_register && validate_nickname_jamo(nickname)) {
            set_checks(previous => ({ ...previous, nickname: { value: nickname, available: false, message: validate_nickname_jamo(nickname) } }));
            return;
        }
        if (is_register && (!checks.account_id?.available || checks.account_id.value !== account_id || !checks.nickname?.available || checks.nickname.value !== nickname)) {
            set_notice("아이디와 닉네임 중복 확인을 완료해주세요.");
            return;
        }
        submit_lock.current = true;
        set_busy(true);
        if (mode === "login") {
            on_login_pending?.(true);
        }
        set_notice("");
        try {
            if (is_change) {
                await change_password(password, new_password);
            } else if (is_register) {
                await register(account_id, password, nickname);
            } else {
                await login(account_id, password);
                save_remembered_account(remember_account ? account_id : "");
            }
        } catch (error) {
            set_notice(error.message);
        } finally {
            set_password("");
            set_new_password("");
            submit_lock.current = false;
            set_busy(false);
            if (mode === "login") {
                on_login_pending?.(false);
            }
        }
    }

    async function close_auth() {
        if (busy) {
            return;
        }
        try {
            if (is_change) {
                await logout();
            }
            navigate("/", { replace: true });
        } catch (error) {
            set_notice(error.message);
        }
    }

    return (
        <dialog className={`auth auth_compact ${is_register ? "auth_register_dialog" : ""}`} ref={panel_ref} onClick={dialog_backdrop(close_auth)} aria-label="계정 인증" onCancel={(event) => {
            event.preventDefault();
            close_auth();
        }}>
            <div className="auth_layout">
                <UiButton ui_kind="icon" className="auth_close" type="button" aria-label="닫기" onClick={close_auth}>×</UiButton>
                <div className="auth_panel">
                    {!is_change && <nav className="auth_tabs" aria-label="계정 메뉴">
                        <Link to="/login" aria-current={!is_register ? "page" : undefined} onClick={() => set_notice("")}>로그인</Link>
                        <Link to="/register" aria-current={is_register ? "page" : undefined} onClick={() => set_notice("")}>회원가입</Link>
                    </nav>}
                    <header className="auth_header">
                        <span className="auth_brand">✦ PASTEL MAHJONG</span>
                        <h1>{is_change ? "최초 비밀번호 변경" : is_register ? "회원가입" : "로그인"}</h1>
                        <p>{is_change ? "새 비밀번호를 설정해 주세요." : is_register ? "아이디와 닉네임, 비밀번호를 설정해 주세요." : "계정으로 로그인해 주세요."}</p>
                    </header>
                    <form className={`auth_form ${is_register ? "auth_form_register" : ""}`} onSubmit={submit_form} key={mode}>
                        {(
                            <>
                                {!is_change && <>
                                <div className="auth_account_heading">
                                    <label htmlFor="auth_account_id">계정 ID</label>
                                    {!is_register && !is_change && <label className="auth_remember_account">
                                        <input
                                            type="checkbox"
                                            checked={remember_account}
                                            disabled={busy}
                                            onChange={(event) => {
                                                const checked = event.target.checked;
                                                set_remember_account(checked);
                                                if (!checked) {
                                                    save_remembered_account("");
                                                }
                                            }}
                                        />
                                        <span>아이디 기억하기</span>
                                    </label>}
                                </div>
                                <div className="auth_check_row">
                                <input id="auth_account_id" value={account_id} onChange={(event) => update_field("account_id", event.target.value)} autoComplete="username" required placeholder={is_register ? "영문과 숫자 조합 4~20자" : "아이디 입력"} />
                                {is_register && <UiButton ui_kind="action" type="button" disabled={busy || checks.account_id?.pending || !account_id} onClick={() => check_field("account_id", account_id)}>{checks.account_id?.pending ? "확인 중" : "중복 확인"}</UiButton>}
                                </div>
                                {is_register && checks.account_id?.message && <p className="auth_check_message" data-available={checks.account_id.available} role="status">{checks.account_id.message}</p>}
                                </>}
                                {is_register && <>
                                    <label htmlFor="auth_nickname">닉네임</label>
                                    <div className="auth_check_row">
                                    <input id="auth_nickname" placeholder="한글 6자 / 영문 12자 이내" value={nickname} onCompositionStart={() => {
                                        nickname_composing.current = true;
                                    }} onCompositionEnd={(event) => {
                                        nickname_composing.current = false;
                                        update_field("nickname", limit_nickname(event.currentTarget.value));
                                    }} onChange={(event) => {
                                        const value = event.target.value;
                                        update_field("nickname", nickname_composing.current ? value : limit_nickname(value));
                                    }} required />
                                    <UiButton ui_kind="action" type="button" disabled={busy || checks.nickname?.pending || !nickname} onClick={() => {
                                        if (!nickname_composing.current) {
                                            check_field("nickname", nickname);
                                        }
                                    }}>{checks.nickname?.pending ? "확인 중" : "중복 확인"}</UiButton>
                                    </div>
                                    {checks.nickname?.message && <p className="auth_check_message" data-available={checks.nickname.available} role="status">{checks.nickname.message}</p>}
                                </>}
                                <label htmlFor="auth_password">{is_change ? "현재 임시 비밀번호" : "비밀번호"}</label>
                                <div className="auth_password">
                                    <input id="auth_password" type={show_password ? "text" : "password"} value={password} onChange={(event) => {
                                        set_password(event.target.value);
                                        set_notice("");
                                    }} aria-invalid={!is_register && !is_change && !!notice} autoComplete={is_register ? "new-password" : "current-password"} required placeholder="비밀번호를 입력해 주세요." aria-describedby={is_register ? "auth_password_rules" : undefined} />
                                    <UiButton ui_kind="action" type="button" onClick={() => set_show_password(!show_password)} aria-pressed={show_password}>{show_password ? "숨기기" : "보기"}</UiButton>
                                </div>
                                {is_register && <p className="auth_password_rules" id="auth_password_rules">※ 8자 이상, 특수문자 1개 이상 포함</p>}
                                {is_change && <>
                                    <label htmlFor="auth_new_password">새 비밀번호</label>
                                    <input id="auth_new_password" type="password" autoComplete="new-password" required value={new_password} onChange={(event) => set_new_password(event.target.value)} aria-describedby="auth_password_rules" />
                                    <p className="auth_password_rules" id="auth_password_rules">※ 8자 이상, 특수문자 1개 이상 포함</p>
                                </>}
                            </>
                        )}
                        {is_register && <div className="auth_join_notice">
                            <UiButton ui_kind="action" className="auth_policy_open" type="button" onClick={() => policy_ref.current.showModal()}>가입 및 개인정보 안내 보기 ›</UiButton>
                            <dialog className="auth_policy_dialog" ref={policy_ref} onClick={dialog_backdrop()} aria-label="가입 및 개인정보 안내" onCancel={(event) => {
                                event.stopPropagation();
                            }}>
                                <h2>가입 및 개인정보 안내</h2>
                                <p>스텔라이브 비공식 팬메이드 게임입니다. 이메일·전화번호 인증 및 아이디·비밀번호 찾기를 제공하지 않으며, 운영자에게 요청해도 분실 계정 복구를 지원하지 않습니다.</p>
                                <p>계정 ID, 닉네임, 비밀번호 해시, 게임 기록 및 아이템 정보를 계정 인증과 게임 운영에 사용합니다. 실제 개인정보가 포함된 ID나 닉네임은 피해주세요. 무료 재화와 아이템은 현금으로 교환할 수 없습니다.</p>
                            <UiButton ui_kind="action" className="auth_submit" type="button" onClick={() => policy_ref.current.close()}>닫기</UiButton>
                            </dialog>
                            <label className="auth_join_confirm">
                                <input type="checkbox" checked={accepted} onChange={(event) => set_accepted(event.target.checked)} required />
                                가입 안내를 확인했습니다.
                            </label>
                        </div>}
                        <p className="auth_inline_notice" role="status">{notice}</p>
                        {<UiButton ui_kind="action" className="auth_submit" type="submit" disabled={busy || (is_register && !accepted)} aria-busy={busy}>{is_change ? (busy ? "처리 중..." : "비밀번호 변경") : is_register ? (busy ? "처리 중..." : "회원가입") : "로그인"}</UiButton>}
                    </form>
                    {!is_change && <div className="auth_alternative">
                        <span>{is_register ? "이미 계정이 있으신가요?" : "아직 계정이 없으신가요?"}</span>
                        <Link className="auth_switch" to={is_register ? "/login" : "/register"} onClick={() => set_notice("")}>
                            {is_register ? "로그인" : "회원가입"}
                        </Link>
                    </div>}
                </div>
            </div>
        </dialog>
    );
}
