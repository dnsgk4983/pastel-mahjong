const crypto = require("node:crypto");
const readline = require("node:readline/promises");

const supabase = require("../src/config/supabase");

const {
    hash_password
} = require("../src/utils/password");

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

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

async function reset_password() {
    try {
        console.log("\n=== PASTEL MAHJONG 비밀번호 초기화 ===\n");

        const account_id = (
            await rl.question("계정 아이디: ")
        ).trim().toLowerCase();

        const { data: player, error } = await supabase
            .from("players")
            .select("id, account_id, nickname, is_active, token_version")
            .eq("account_id", account_id)
            .maybeSingle();

        if (error) {
            throw error;
        }

        if (!player) {
            throw new Error("존재하지 않는 계정입니다.");
        }

        console.log(`계정 아이디: ${player.account_id}`);
        console.log(`닉네임: ${player.nickname}`);
        console.log(`활성 상태: ${player.is_active}`);

        const confirm = (
            await rl.question(
                "비밀번호를 초기화하시겠습니까? (Y/N): "
            )
        ).trim().toLowerCase();

        if (confirm !== "y") {
            console.log("비밀번호 초기화가 취소되었습니다.");

            return;
        }

        const temporary_password =
            generate_temporary_password();

        const password_hash = await hash_password(
            temporary_password
        );

        const { data: updated_player, error: update_error } =
            await supabase
                .from("players")
                .update({
                    password_hash,
                    must_change_password: true
                })
                .eq("id", player.id)
                .eq("token_version", player.token_version)
                .select("id, token_version")
                .maybeSingle();

        if (update_error) {
            throw update_error;
        }

        if (!updated_player) {
            throw new Error(
                "계정 상태가 변경되었습니다. 다시 시도해주세요."
            );
        }

        console.log("\n=== 비밀번호 초기화 완료 ===\n");
        console.log(`계정 아이디: ${player.account_id}`);
        console.log(`닉네임: ${player.nickname}`);
        console.log(`임시 비밀번호: ${temporary_password}`);
        console.log("최초 비밀번호 변경: 필수");
        console.log("기존 로그인 토큰: 무효화");

    } catch (error) {
        console.error(
            "\n비밀번호 초기화 실패:",
            error.message
        );

        process.exitCode = 1;
    } finally {
        rl.close();
    }
}

reset_password();