const supabase = require("../config/supabase");
const { validate_account_id } = require("../utils/account_id");
const { validate_password, hash_password } = require("../utils/password");
const { validate_nickname } = require("../utils/nickname");
const { validate_nickname_length } = require("../utils/nickname_length");

function create_register_error(message, status = 400) {
    const error = new Error(message);

    error.status = status;

    return error;
}

async function register(account_id, password, nickname) {
    const account_validation = validate_account_id(account_id);

    if (account_validation) {
        throw create_register_error(account_validation);
    }

    const password_validation = validate_password(password);

    if (password_validation) {
        throw create_register_error(password_validation);
    }

    const length_validation = validate_nickname_length(nickname);

    if (length_validation) {
        throw create_register_error(length_validation);
    }

    const normalized_account_id = account_id.toLowerCase();
    const normalized_nickname = nickname.trim();

    const { data: existing_account, error: account_error } = await supabase
        .from("players")
        .select("id")
        .eq("account_id", normalized_account_id)
        .maybeSingle();

    if (account_error) {
        throw account_error;
    }

    if (existing_account) {
        throw create_register_error("이미 사용 중인 아이디입니다.", 409);
    }

    const nickname_validation = await validate_nickname(normalized_nickname);

    if (!nickname_validation.valid) {
        throw create_register_error(nickname_validation.message);
    }

    const password_hash = await hash_password(password);

    const { data, error } = await supabase.rpc("register_player", {
        p_account_id: normalized_account_id,
        p_password_hash: password_hash,
        p_nickname: normalized_nickname
    });

    if (error) {
        if (error.code === "23505") {
            if (error.message.includes("players_account_id_key")) {
                throw create_register_error("이미 사용 중인 아이디입니다.", 409);
            }

            if (error.message.includes("players_nickname_unique")) {
                throw create_register_error("이미 사용 중인 닉네임입니다.", 409);
            }
        }

        throw error;
    }

    return {
        success: true,
        message: "회원가입이 완료되었습니다.",
        player_id: data
    };
}

module.exports = {
    register
};
