const crypto = require("node:crypto");
const readline = require("node:readline/promises");

const supabase = require("../src/config/supabase");

const {
    hash_password
} = require("../src/utils/password");

const {
    validate_nickname
} = require("../src/utils/nickname");

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

function validate_account_id(account_id) {
    if (
        account_id.length < 4 ||
        account_id.length > 20
    ) {
        return "아이디는 4~20자로 입력해주세요.";
    }

    if (!/^[a-z0-9]+$/.test(account_id)) {
        return "아이디는 영문과 숫자만 사용할 수 있습니다.";
    }

    if (
        !/[a-z]/.test(account_id) ||
        !/[0-9]/.test(account_id)
    ) {
        return "아이디에는 영문과 숫자가 모두 포함되어야 합니다.";
    }

    if (/([0-9])\1{2,}/.test(account_id)) {
        return "동일한 숫자를 3회 이상 연속으로 사용할 수 없습니다.";
    }

    return null;
}

function generate_temporary_password() {
    const special_characters = "!@#$%^&*()_+-=";

    const random_password = crypto
        .randomBytes(12)
        .toString("base64url");

    const special_character = special_characters[
        crypto.randomInt(special_characters.length)
    ];

    const position = crypto.randomInt(
        random_password.length + 1
    );

    return (
        random_password.slice(0, position) +
        special_character +
        random_password.slice(position)
    );
}

async function check_account_id(account_id) {
    const { data, error } = await supabase
        .from("players")
        .select("id")
        .eq("account_id", account_id)
        .limit(1);

    if (error) {
        throw error;
    }

    return data.length > 0;
}

async function check_nickname(nickname) {
    const escaped_nickname = nickname.replace(
        /[\\%_*]/g,
        "\\$&"
    );

    const { data, error } = await supabase
        .from("players")
        .select("id")
        .ilike("nickname", escaped_nickname)
        .limit(1);

    if (error) {
        throw error;
    }

    return data.length > 0;
}

async function input_account_id() {
    while (true) {
        const account_id = (
            await rl.question("계정 아이디: ")
        ).toLowerCase();

        const validation = validate_account_id(account_id);

        if (validation) {
            console.log(`[오류] ${validation}\n`);

            continue;
        }

        if (await check_account_id(account_id)) {
            console.log(
                "[중복] 이미 사용 중인 계정 아이디입니다.\n"
            );

            continue;
        }

        console.log(
            "[확인] 사용 가능한 계정 아이디입니다.\n"
        );

        return account_id;
    }
}

async function input_nickname() {
    while (true) {
        const nickname = (
            await rl.question("닉네임: ")
        ).trim();

        const validation = await validate_nickname(
            nickname
        );

        if (!validation.valid) {
            console.log(
                `[오류] ${validation.message}\n`
            );

            continue;
        }

        if (await check_nickname(nickname)) {
            console.log(
                "[중복] 이미 사용 중인 닉네임입니다.\n"
            );

            continue;
        }

        console.log(
            "[확인] 사용 가능한 닉네임입니다.\n"
        );

        return nickname;
    }
}

async function create_player() {
    try {
        console.log("\n=== PASTEL MAHJONG 계정 발급 ===\n");

        const account_id = await input_account_id();
        const nickname = await input_nickname();

        console.log("=== 계정 발급 정보 ===");
        console.log(`계정 아이디: ${account_id}`);
        console.log(`닉네임: ${nickname}`);
        console.log("기본 재화: 1,000");
        console.log("기본 스킨: 3종\n");

        const confirm = (
            await rl.question(
                "계정을 발급하시겠습니까? (Y/N): "
            )
        ).trim().toLowerCase();

        if (confirm !== "y") {
            console.log("\n계정 발급이 취소되었습니다.");

            return;
        }

        const temporary_password =
            generate_temporary_password();

        const password_hash = await hash_password(
            temporary_password
        );

        const { data, error } = await supabase.rpc(
            "create_player",
            {
                p_account_id: account_id,
                p_password_hash: password_hash,
                p_nickname: nickname
            }
        );

        if (error) {
            if (error.code === "23505") {
                if (
                    error.message.includes(
                        "players_account_id_key"
                    )
                ) {
                    throw new Error(
                        "이미 사용 중인 계정 아이디입니다."
                    );
                }

                if (
                    error.message.includes(
                        "players_nickname_unique"
                    )
                ) {
                    throw new Error(
                        "이미 사용 중인 닉네임입니다."
                    );
                }
            }

            throw error;
        }

        console.log("\n=== 계정 발급 완료 ===\n");
        console.log(`고유 ID: ${data}`);
        console.log(`계정 아이디: ${account_id}`);
        console.log(`닉네임: ${nickname}`);
        console.log(`임시 비밀번호: ${temporary_password}`);
        console.log("기본 재화: 1,000");
        console.log("기본 스킨: 3종");
        console.log("최초 비밀번호 변경: 필수");
    } catch (error) {
        console.error(
            "\n계정 발급 실패:",
            error.message
        );

        process.exitCode = 1;
    } finally {
        rl.close();
    }
}

create_player();