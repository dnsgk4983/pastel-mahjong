const token_key = "pastel_auth_token";
const server_url = (import.meta.env.VITE_SERVER_URL || "http://localhost:3000").replace(/\/$/, "");
let player = null;
let signup_onboarding_player_id = null;
const listeners = new Set();

export function get_token() {
    return sessionStorage.getItem(token_key);
}

export function get_player() {
    return player;
}

export function subscribe_auth(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

function publish(next_player) {
    player = next_player;
    listeners.forEach((listener) => listener());
}

export function has_signup_onboarding(player_id) {
    return player_id != null && player_id === signup_onboarding_player_id;
}

export function finish_signup_onboarding(player_id) {
    if (has_signup_onboarding(player_id)) signup_onboarding_player_id = null;
}

export function clear_auth() {
    signup_onboarding_player_id = null;
    sessionStorage.removeItem(token_key);
    publish(null);
}

export async function request(path, body, authenticated = true, namespace = "auth") {
    const token = authenticated ? get_token() : null;
    const headers = { "Content-Type": "application/json" };
    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }
    const response = await fetch(`${server_url}/api/${namespace}${path ? `/${path}` : ""}`, {
        method: body === undefined ? "GET" : "POST",
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        cache: "no-store"
    });
    const result = await response.json();
    if (!response.ok || !result.success) {
        if (response.status === 401 && authenticated && path !== "change-password" && token === get_token()) {
            clear_auth();
        }
        throw Object.assign(new Error(result.message || "요청에 실패했습니다."), {
            status: response.status,
            ...(result.oshi_policy ? { oshi_policy: result.oshi_policy } : {})
        });
    }
    return result;
}

function save_session(result, from_signup = false) {
    sessionStorage.setItem(token_key, result.token);
    signup_onboarding_player_id = from_signup ? (result.player?.id ?? null) : null;
    publish(result.player);
}

export async function login(account_id, password) {
    save_session(await request("login", { account_id, password }, false));
}

export async function restore_auth() {
    const token = get_token();
    if (!token) {
        return;
    }
    const result = await request("me");
    if (token === get_token()) {
        publish(result.player);
    }
}

export async function change_password(current_password, new_password) {
    save_session(await request("change-password", { current_password, new_password }));
}

export async function logout() {
    await request("logout", {});
    clear_auth();
}

export async function register(account_id, password, nickname) {
    await request("register", { account_id, password, nickname }, false);
    save_session(await request("login", { account_id, password }, false), true);
}

export function get_oshi_members() {
    return request("members", undefined, true, "oshi");
}

export async function select_oshi(oshi_id, member) {
    const token = get_token();
    const result = await request("select", { oshi_id }, true, "oshi");
    if (token === get_token() && player) {
        publish({ ...player, oshi_id, oshi_selected_at: result.oshi_selected_at ?? result.player?.oshi_selected_at ?? new Date().toISOString(), oshi: oshi_id == null ? null : result.oshi ?? result.player?.oshi ?? member });
        await restore_auth();
    }
}

export async function check_availability(field, value) {
    return await request("availability", { field, value }, false);
}
