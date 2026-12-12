const crypto = require("node:crypto");
const supabase = require("../config/supabase");

const {
    validate_password,
    hash_password,
    verify_password
} = require("../utils/password");

const {
    create_token,
    verify_token
} = require("../utils/token");

const dummy_password_hash = hash_password(
    crypto.randomBytes(24).toString("hex") + "!"
);

const player_fields = [
    "id",
    "account_id",
    "nickname",
    "balance",
    "must_change_password",
    "is_active",
    "token_version",
    "last_login_at",
    "oshi_id",
    "oshi_selected_at",
    "starter_oshi_pending",
    "oshi:oshi_members!players_oshi_id_fkey(id, name, generation, group_name, oshi_mark, twitter_handle)"
].join(", ");

function create_auth_error(message, status = 401) {
    const error = new Error(message);

    error.status = status;

    return error;
}

function sanitize_player(player) {
    return {
        id: player.id,
        account_id: player.account_id,
        nickname: player.nickname,
        balance: player.balance,
        must_change_password: player.must_change_password,
        last_login_at: player.last_login_at,
        oshi_id: player.oshi_id,
        oshi_selected_at: player.oshi_selected_at,
        starter_oshi_pending: player.starter_oshi_pending === true,
        oshi: player.oshi || null
    };
}

async function login(account_id, password) {
    if (
        typeof account_id !== "string" ||
        typeof password !== "string" ||
        account_id.length > 20 ||
        Buffer.byteLength(password, "utf8") > 72
    ) {
        throw create_auth_error(
            "아이디 또는 비밀번호가 올바르지 않습니다."
        );
    }

    const normalized_account_id = account_id.toLowerCase();

    const { data: player, error } = await supabase
        .from("players")
        .select(`${player_fields}, password_hash`)
        .eq("account_id", normalized_account_id)
        .maybeSingle();

    if (error) {
        throw error;
    }

    const password_hash = player
        ? player.password_hash
        : await dummy_password_hash;

    const password_valid = await verify_password(
        password,
        password_hash
    );

    if (!player || !password_valid || !player.is_active) {
        throw create_auth_error(
            "아이디 또는 비밀번호가 올바르지 않습니다."
        );
    }

    const {
        data: updated_player,
        error: update_error
    } = await supabase
        .from("players")
        .update({
            last_login_at: new Date().toISOString()
        })
        .eq("id", player.id)
        .eq("token_version", player.token_version)
        .eq("is_active", true)
        .select(player_fields)
        .maybeSingle();

    if (update_error) {
        throw update_error;
    }

    if (!updated_player) {
        throw create_auth_error(
            "계정 상태가 변경되었습니다. 다시 로그인해주세요."
        );
    }

    const token = create_token(
        updated_player.id,
        updated_player.token_version
    );

    return {
        token,
        player: sanitize_player(updated_player)
    };
}

async function authenticate(token, allow_password_change = false) {
    let payload;

    try {
        payload = verify_token(token);
    } catch {
        throw create_auth_error(
            "로그인이 만료되었거나 유효하지 않습니다."
        );
    }

    const { data: player, error } = await supabase
        .from("players")
        .select(player_fields)
        .eq("id", payload.sub)
        .maybeSingle();

    if (error) {
        throw error;
    }

    if (
        !player ||
        !player.is_active ||
        player.token_version !== payload.token_version
    ) {
        throw create_auth_error("다시 로그인해주세요.");
    }

    if (
        player.must_change_password &&
        !allow_password_change
    ) {
        throw create_auth_error(
            "최초 비밀번호 변경이 필요합니다.",
            403
        );
    }

    return player;
}

async function change_password(
    token,
    current_password,
    new_password
) {
    const player = await authenticate(token, true);

    const validation = validate_password(new_password);

    if (validation) {
        throw create_auth_error(validation, 400);
    }

    const { data: credentials, error } = await supabase
        .from("players")
        .select("password_hash")
        .eq("id", player.id)
        .eq("token_version", player.token_version)
        .eq("is_active", true)
        .maybeSingle();

    if (error) {
        throw error;
    }

    if (!credentials) {
        throw create_auth_error("다시 로그인해주세요.");
    }

    const current_password_valid = await verify_password(
        current_password,
        credentials.password_hash
    );

    if (!current_password_valid) {
        throw create_auth_error(
            "현재 비밀번호가 올바르지 않습니다."
        );
    }

    const same_password = await verify_password(
        new_password,
        credentials.password_hash
    );

    if (same_password) {
        throw create_auth_error(
            "기존 비밀번호와 다른 비밀번호를 사용해주세요.",
            400
        );
    }

    const password_hash = await hash_password(new_password);

    const {
        data: updated_player,
        error: update_error
    } = await supabase
        .from("players")
        .update({
            password_hash,
            must_change_password: false
        })
        .eq("id", player.id)
        .eq("token_version", player.token_version)
        .eq("password_hash", credentials.password_hash)
        .eq("is_active", true)
        .select(player_fields)
        .maybeSingle();

    if (update_error) {
        throw update_error;
    }

    if (!updated_player) {
        throw create_auth_error(
            "계정 상태가 변경되었습니다. 다시 로그인해주세요."
        );
    }

    return {
        token: create_token(
            updated_player.id,
            updated_player.token_version
        ),
        player: sanitize_player(updated_player)
    };
}

async function logout(token) {
    const player = await authenticate(token, true);

    const { data, error } = await supabase
        .from("players")
        .update({
            token_version: player.token_version + 1
        })
        .eq("id", player.id)
        .eq("token_version", player.token_version)
        .select("id")
        .maybeSingle();

    if (error) {
        throw error;
    }

    if (!data) {
        throw create_auth_error(
            "이미 만료된 로그인입니다."
        );
    }

    return {
        success: true
    };
}

module.exports = {
    login,
    authenticate,
    change_password,
    logout,
    sanitize_player
};