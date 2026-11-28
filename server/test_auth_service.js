const assert = require("node:assert/strict");
const crypto = require("node:crypto");

const supabase = require("./src/config/supabase");

const {
    hash_password
} = require("./src/utils/password");

const {
    login,
    authenticate,
    change_password,
    logout
} = require("./src/services/auth");

const random_id = crypto.randomBytes(5).toString("hex");

const account_id = "test" + random_id
    .replace(/([0-9])\1{2,}/g, "$1$1") + "a1";

const nickname = "테스트" + random_id.slice(0, 8);

const temporary_password = "PastelTemp2026!";
const new_password = "PastelNew2026!";

let player_id = null;
let initial_token = null;
let changed_token = null;

let passed = 0;
let failed = 0;

async function test(name, callback) {
    try {
        await callback();

        passed += 1;

        console.log(`[PASS] ${name}`);
    } catch (error) {
        failed += 1;

        console.error(`[FAIL] ${name}`);
        console.error(error.message);
    }
}

async function create_test_player() {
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
        throw error;
    }

    player_id = data;
}

async function remove_test_player() {
    if (!player_id) {
        return;
    }

    const { error } = await supabase
        .from("players")
        .delete()
        .eq("id", player_id)
        .eq("account_id", account_id);

    if (error) {
        throw error;
    }

    console.log("\n테스트 계정 삭제 완료");
}

async function run_tests() {
    try {
        console.log("\n=== 인증 서비스 통합 테스트 ===\n");

        await create_test_player();

        await test("정상 로그인", async () => {
            const result = await login(
                account_id,
                temporary_password
            );

            assert.equal(result.player.id, player_id);
            assert.equal(typeof result.token, "string");

            initial_token = result.token;
        });

        await test("잘못된 비밀번호 차단", async () => {
            await assert.rejects(
                login(account_id, "WrongPassword!"),
                { status: 401 }
            );
        });

        await test("존재하지 않는 계정 차단", async () => {
            await assert.rejects(
                login("missing" + random_id, temporary_password),
                { status: 401 }
            );
        });

        await test("최초 비밀번호 변경 상태 확인", async () => {
            const player = await authenticate(
                initial_token,
                true
            );

            assert.equal(
                player.must_change_password,
                true
            );
        });

        await test("비밀번호 변경 전 일반 접근 차단", async () => {
            await assert.rejects(
                authenticate(initial_token),
                { status: 403 }
            );
        });

        await test("잘못된 현재 비밀번호 차단", async () => {
            await assert.rejects(
                change_password(
                    initial_token,
                    "WrongPassword!",
                    new_password
                ),
                { status: 401 }
            );
        });

        await test("특수문자 없는 비밀번호 차단", async () => {
            await assert.rejects(
                change_password(
                    initial_token,
                    temporary_password,
                    "Pastel2026"
                ),
                { status: 400 }
            );
        });

        await test("동일한 비밀번호 변경 차단", async () => {
            await assert.rejects(
                change_password(
                    initial_token,
                    temporary_password,
                    temporary_password
                ),
                { status: 400 }
            );
        });

        await test("최초 비밀번호 변경 성공", async () => {
            const result = await change_password(
                initial_token,
                temporary_password,
                new_password
            );

            assert.equal(
                result.player.must_change_password,
                false
            );

            changed_token = result.token;
        });

        await test("기존 토큰 무효화", async () => {
            await assert.rejects(
                authenticate(initial_token, true),
                { status: 401 }
            );
        });

        await test("변경된 토큰 정상 인증", async () => {
            const player = await authenticate(
                changed_token
            );

            assert.equal(player.id, player_id);
        });

        await test("이전 비밀번호 로그인 차단", async () => {
            await assert.rejects(
                login(account_id, temporary_password),
                { status: 401 }
            );
        });

        await test("새 비밀번호 로그인 성공", async () => {
            const result = await login(
                account_id,
                new_password
            );

            changed_token = result.token;

            assert.equal(result.player.id, player_id);
        });

        await test("민감한 계정 정보 노출 방지", async () => {
            const result = await login(
                account_id,
                new_password
            );

            assert.equal(
                "password_hash" in result.player,
                false
            );

            assert.equal(
                "token_version" in result.player,
                false
            );
        });

        await test("마지막 로그인 시간 기록", async () => {
            const player = await authenticate(
                changed_token
            );

            assert.ok(player.last_login_at);

            assert.ok(
                Number.isFinite(
                    Date.parse(player.last_login_at)
                )
            );
        });

        await test("로그아웃 성공", async () => {
            const result = await logout(changed_token);

            assert.equal(result.success, true);
        });

        await test("로그아웃 토큰 재사용 차단", async () => {
            await assert.rejects(
                authenticate(changed_token),
                { status: 401 }
            );
        });

        await test("비활성화 계정 로그인 차단", async () => {
            const { error } = await supabase
                .from("players")
                .update({
                    is_active: false
                })
                .eq("id", player_id);

            if (error) {
                throw error;
            }

            await assert.rejects(
                login(account_id, new_password),
                { status: 401 }
            );
        });

    } catch (error) {
        failed += 1;

        console.error("\n테스트 실행 오류:");
        console.error(error.message);
    } finally {
        try {
            await remove_test_player();
        } catch (error) {
            failed += 1;

            console.error("\n테스트 계정 삭제 실패:");
            console.error(error.message);
            console.error(`테스트 계정 ID: ${player_id}`);
        }

        console.log("\n=== 테스트 결과 ===");
        console.log(`성공: ${passed}`);
        console.log(`실패: ${failed}`);
        console.log(`전체: ${passed + failed}`);

        if (failed > 0) {
            process.exitCode = 1;
        }
    }
}

run_tests();