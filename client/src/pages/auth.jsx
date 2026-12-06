import "../styles/pages/pastel_control_scenes.scss";
import { UiButton, UiCheckbox, UiClose } from "../components/ui_controls";
import StageOrbit from "../components/stage_orbit";
import { dialog_backdrop } from "../services/dialog_backdrop";
import { dismiss_popup } from "../services/popup_motion";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import gsap from "gsap";
import { login, register, change_password, logout, check_availability } from "../services/auth";
import { lobby_characters } from "../config/lobby_characters";
import { get_settings } from "../services/settings";

const auth_portraits = ["yuni", "shibuki", "riko", "nana"]
    .map((id) => lobby_characters.find((character) => character.id === id)?.image)
    .filter(Boolean);

function AuthKeyart({ mode }) {
    const portrait_index = useRef(0);
    const [portraits, set_portraits] = useState(() => auth_portraits.slice(0, 1));
    const motion_enabled = get_settings().motion;

    useEffect(() => {
        if (!motion_enabled || window.matchMedia("(prefers-reduced-motion: reduce)").matches || auth_portraits.length < 2) {
            return;
        }

        let pending_image = null;
        const timer = window.setInterval(() => {
            if (document.hidden || pending_image) return;
            const index = (portrait_index.current + 1) % auth_portraits.length;
            portrait_index.current = index;
            const image = new Image();
            pending_image = image;
            image.onload = () => {
                pending_image = null;
                const next_portrait = auth_portraits[index];
                set_portraits((previous) => previous.at(-1) === next_portrait ? previous : [...previous.slice(-1), next_portrait]);
            };
            image.onerror = () => {
                pending_image = null;
            };
            image.src = auth_portraits[index];
        }, 6800);

        return () => {
            window.clearInterval(timer);
            if (pending_image) {
                pending_image.onload = null;
                pending_image.onerror = null;
            }
        };
    }, [motion_enabled, mode]);

    return (
        <aside className="pastel_gate_art" aria-hidden="true">
            <div className="nova_stage_orbit"><StageOrbit /></div>
            <div className="auth_starlight">
                {Array.from({ length: 6 }, (_, index) => <span key={index}>✦</span>)}
            </div>
            {portraits.map((image, index) => (
                <img
                    className={index === portraits.length - 1 ? "auth_portrait auth_portrait_current" : "auth_portrait"}
                    alt=""
                    key={image}
                    src={image}
                    draggable={false}
                />
            ))}
        </aside>
    );
}

function auth_error_message(error) {
    const message = String(error?.message || "");
    if (/[가-힣]/u.test(message)) {
        return message;
    }
    if (error?.status === 401) {
        return "아이디 또는 비밀번호를 확인해 주세요.";
    }
    if (error?.status === 429) {
        return "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.";
    }
    if (error instanceof TypeError) {
        return "서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.";
    }
    return "요청을 처리하지 못했습니다. 다시 시도해 주세요.";
}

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

export default function Auth({ mode }) {
    const navigate = useNavigate();
    const panel_ref = useRef(null);
    const heading_ref = useRef(null);
    const policy_ref = useRef(null);
    const policy_trigger_ref = useRef(null);
    const nickname_composing = useRef(false);
    const [accepted, set_accepted] = useState(false);
    const [nickname, set_nickname] = useState("");
    const [new_password, set_new_password] = useState("");
    const [busy, set_busy] = useState(false);
    const submit_lock = useRef(false);
    const login_pending = mode === "login" && busy;
    const [login_delayed, set_login_delayed] = useState(false);

    useEffect(() => {
        set_login_delayed(false);
        if (!login_pending) return;
        const timer = window.setTimeout(() => set_login_delayed(true), 5000);
        return () => window.clearTimeout(timer);
    }, [login_pending]);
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
                set_checks(previous => ({ ...previous, [field]: { value, available: false, message: auth_error_message(error) } }));
            }
        }
    }

    const is_register = mode === "register";
    const is_change = mode === "change";

    useLayoutEffect(() => {
        check_sequence.current.account_id += 1;
        check_sequence.current.nickname += 1;
        set_checks({});
        set_password("");
        set_new_password("");
        set_nickname("");
        set_show_password(false);
        set_accepted(false);
        set_notice("");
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
        if (!modal.open) modal.showModal();
        return () => modal.close();
    }, []);

    useLayoutEffect(() => {
        if (!login_pending) heading_ref.current?.focus({ preventScroll: true });
    }, [mode, login_pending]);

    useLayoutEffect(() => {
        if (!get_settings().motion || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            return;
        }

        const context = gsap.context(() => {
            gsap.fromTo(".pastel_gate_form", { opacity: 0 }, {
                opacity: 1,
                duration: 0.32,
                ease: "power2.out",
                overwrite: "auto"
            });
        }, panel_ref);

        return () => context.revert();
    }, []);

    function close_policy() {
        return dismiss_popup(policy_ref.current);
    }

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
            set_notice(auth_error_message(error));
        } finally {
            set_password("");
            set_new_password("");
            submit_lock.current = false;
            set_busy(false);
            if (mode === "login") {
            }
        }
    }

    async function close_auth() {
        if (busy || panel_ref.current?.dataset.dismissing === "true") {
            return;
        }
        try {
            if (is_change) {
                await logout();
            }
            await dismiss_popup(panel_ref.current);
            navigate("/", { replace: true });
        } catch (error) {
            set_notice(auth_error_message(error));
        }
    }

    return (
        <dialog className="auth pastel_scene pastel_gate hall_gate" data-mode={mode} ref={panel_ref} onClick={dialog_backdrop(close_auth)} aria-labelledby="auth_heading" onCancel={(event) => {
            event.preventDefault();
            close_auth();
        }}>
            <AuthKeyart mode={mode} />
            <header className="pastel_gate_header">
                <div className="pastel_gate_intro">
                    <h1 id="auth_heading" ref={heading_ref} tabIndex={-1}>{is_change ? "최초 비밀번호 변경" : is_register ? "회원가입" : "로그인"}</h1>
                    <p>{is_change ? "새 비밀번호를 설정해 주세요." : is_register ? "첫 대국에 사용할 계정을 만들어 주세요." : "대국에 입장하려면 계정을 확인해 주세요."}</p>
                </div>
                <UiClose className="auth_close" onClick={close_auth} disabled={busy} />
            </header>
            <form className="pastel_gate_form" onSubmit={submit_form} key={mode}>
                <div className="pastel_gate_fields">
                        {(
                            <>
                                {!is_change && <>
                                <div className="pastel_gate_field">
                                <label htmlFor="auth_account_id">계정 ID</label>
                                <div className="auth_check_row">
                                <div className="auth_textwell">
                                    <svg className="auth_field_icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="7.5" r="3.25" /><path d="M4.8 20v-1.35c0-3.4 2.8-5.65 7.2-5.65s7.2 2.25 7.2 5.65V20" /></svg>
                                    <input id="auth_account_id" value={account_id} onChange={(event) => update_field("account_id", event.target.value)} autoComplete="username" required placeholder={is_register ? "영문·숫자 4~20자" : "아이디 입력"} />
                                </div>
                                {is_register && <UiButton ui_kind="surface" className="auth_availability" type="button" disabled={busy || checks.account_id?.pending || !account_id} onClick={() => check_field("account_id", account_id)}>{checks.account_id?.pending ? "확인 중" : "중복 확인"}</UiButton>}
                                </div>
                                {is_register && checks.account_id?.message && <p className="auth_check_message" data-available={checks.account_id.available} role="status">{checks.account_id.message}</p>}
                                </div>
                                </>}
                                {is_register && <div className="pastel_gate_field">
                                    <label htmlFor="auth_nickname">닉네임</label>
                                    <div className="auth_check_row">
                                    <div className="auth_textwell">
                                    <svg className="auth_field_icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 6h16v11H9l-5 3Z" /><path d="M8 10h8m-8 3h5" /></svg>
                                    <input id="auth_nickname" placeholder="한글 6자 / 영문 12자 이내" value={nickname} onCompositionStart={() => {
                                        nickname_composing.current = true;
                                    }} onCompositionEnd={(event) => {
                                        nickname_composing.current = false;
                                        update_field("nickname", limit_nickname(event.currentTarget.value));
                                    }} onChange={(event) => {
                                        const value = event.target.value;
                                        update_field("nickname", nickname_composing.current ? value : limit_nickname(value));
                                    }} required />
                                    </div>
                                    <UiButton ui_kind="surface" className="auth_availability" type="button" disabled={busy || checks.nickname?.pending || !nickname} onClick={() => {
                                        if (!nickname_composing.current) {
                                            check_field("nickname", nickname);
                                        }
                                    }}>{checks.nickname?.pending ? "확인 중" : "중복 확인"}</UiButton>
                                    </div>
                                    {checks.nickname?.message && <p className="auth_check_message" data-available={checks.nickname.available} role="status">{checks.nickname.message}</p>}
                                </div>}
                                <div className="pastel_gate_field">
                                <label htmlFor="auth_password">{is_change ? "현재 임시 비밀번호" : "비밀번호"}</label>
                                <div className="auth_password auth_textwell" onClick={({ target, currentTarget }) => {
                                    if (!target.closest("button, input")) {
                                        currentTarget.querySelector("#auth_password")?.focus({ preventScroll: true });
                                    }
                                }}>
                                    <svg className="auth_field_icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>
                                    <input id="auth_password" type={show_password ? "text" : "password"} value={password} onChange={(event) => {
                                        set_password(event.target.value);
                                        set_notice("");
                                    }} aria-invalid={!is_register && !is_change && !!notice} autoComplete={is_register ? "new-password" : "current-password"} required placeholder="비밀번호를 입력해 주세요." aria-describedby={is_register ? "auth_password_rules" : undefined} />
                                    <UiButton ui_kind="surface" className="auth_password_toggle" type="button" onClick={() => set_show_password(!show_password)} aria-label="비밀번호 표시" aria-pressed={show_password}>
                                        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                            <path d="M2.5 12s3.4-5.5 9.5-5.5 9.5 5.5 9.5 5.5-3.4 5.5-9.5 5.5S2.5 12 2.5 12Z" />
                                            <circle cx="12" cy="12" r="2.4" />
                                            {show_password && <path d="m4 4 16 16" />}
                                        </svg>
                                    </UiButton>
                                </div>
                                {is_register && <p className="auth_password_rules" id="auth_password_rules">※ 8자 이상, 특수문자 1개 이상 포함</p>}
                                </div>
                                {is_change && <div className="pastel_gate_field">
                                    <label htmlFor="auth_new_password">새 비밀번호</label>
                                    <input id="auth_new_password" type="password" autoComplete="new-password" required value={new_password} onChange={(event) => set_new_password(event.target.value)} aria-describedby="auth_password_rules" />
                                    <p className="auth_password_rules" id="auth_password_rules">※ 8자 이상, 특수문자 1개 이상 포함</p>
                                </div>}
                            </>
                        )}
                </div>
                <footer className="pastel_gate_actions">
                                {!is_register && !is_change && <UiCheckbox className="auth_remember_account auth_choice"
                                    checked={remember_account}
                                    disabled={busy}
                                    onChange={(event) => {
                                        const checked = event.target.checked;
                                        set_remember_account(checked);
                                        if (!checked) {
                                            save_remembered_account("");
                                        }
                                    }}
                                >아이디 기억하기</UiCheckbox>}
                        {is_register && <div className="auth_join_notice">
                            <UiCheckbox className="auth_join_confirm auth_choice" checked={accepted} onChange={(event) => set_accepted(event.target.checked)} required>가입 안내를 확인했습니다.</UiCheckbox>
                            <UiButton ref={policy_trigger_ref} ui_kind="surface" className="auth_policy_open" type="button" aria-label="가입 및 개인정보 안내 보기" onClick={() => {
                                const policy = policy_ref.current;
                                policy.showModal();
                                policy.querySelector("#auth_policy_heading")?.focus({ preventScroll: true });
                            }}>안내 보기</UiButton>
                            <dialog
                                className="auth_policy_dialog ui_popup_card"
                                ref={policy_ref}
                                onClick={dialog_backdrop(close_policy)}
                                onClose={(event) => {
                                    event.stopPropagation();
                                    policy_trigger_ref.current?.focus({ preventScroll: true });
                                }}
                                onCancel={(event) => {
                                    event.preventDefault();
                                    event.stopPropagation();
                                    close_policy();
                                }}
                                aria-labelledby="auth_policy_heading"
                            >
                                <header className="auth_policy_header">
                                    <h2 className="ui_popup_heading" id="auth_policy_heading" tabIndex={-1}>가입 및 개인정보 안내</h2>
                                    <UiClose onClick={close_policy} />
                                </header>
                                <div className="ui_popup_body">
                                    <section className="auth_policy_section">
                                        <h3>계정 및 복구</h3>
                                        <p>스텔라이브 비공식 팬메이드 게임입니다. 이메일·전화번호 인증 및 아이디·비밀번호 찾기를 제공하지 않으며, 운영자에게 요청해도 분실 계정 복구를 지원하지 않습니다.</p>
                                    </section>
                                    <section className="auth_policy_section">
                                        <h3>개인정보와 게임 재화</h3>
                                        <p>계정 ID, 닉네임, 비밀번호 해시, 게임 기록 및 아이템 정보를 계정 인증과 게임 운영에 사용합니다. 실제 개인정보가 포함된 ID나 닉네임은 피해주세요. 무료 재화와 아이템은 현금으로 교환할 수 없습니다.</p>
                                    </section>
                                </div>
                            </dialog>
                        </div>}
                        {<UiButton ui_kind="primary" className="auth_submit" type="submit" disabled={busy || (is_register && !accepted)} aria-busy={busy}>{is_change ? (busy ? "처리 중..." : "비밀번호 변경") : is_register ? (busy ? "처리 중..." : "회원가입") : login_pending ? "로그인 중" : "로그인"}</UiButton>}
                </footer>
                {!is_change && (
                    <div className="hall_gate_signup">
                        <span>{is_register ? "이미 계정이 있어요" : "처음이라면?"}</span>
                        <Link className="hall_gate_link" to={is_register ? "/login" : "/register"} onClick={() => set_notice("")}>{is_register ? "로그인" : "계정 만들기"}</Link>
                    </div>
                )}
                <p className="auth_inline_notice" data-pending={login_pending || undefined} role="status">{login_pending ? (login_delayed ? "응답을 기다리고 있어요." : "계정 확인 중") : notice}</p>
            </form>
        </dialog>
    );
}
