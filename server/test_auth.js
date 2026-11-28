const assert = require("node:assert/strict");
const crypto = require("node:crypto");

const {
    hash_password,
    verify_password
} = require("./src/utils/password");

const {
    create_token,
    verify_token
} = require("./src/utils/token");

async function test_auth() {
    try {
        const password = "PastelTest2026!";
        const player_id = crypto.randomUUID();

        const password_hash = await hash_password(password);

        assert.notEqual(password_hash, password);
        console.log("[PASS] 비밀번호 해시 생성");

        assert.equal(
            await verify_password(password, password_hash),
            true
        );
        console.log("[PASS] 정상 비밀번호 인증");

        assert.equal(
            await verify_password("wrong_password", password_hash),
            false
        );
        console.log("[PASS] 잘못된 비밀번호 차단");

        await assert.rejects(
            () => hash_password("1234")
        );
        console.log("[PASS] 짧은 비밀번호 차단");

        const token = create_token(player_id);

        assert.equal(typeof token, "string");
        console.log("[PASS] JWT 토큰 발급");

        const decoded = verify_token(token);

        assert.equal(decoded.sub, player_id);
        console.log("[PASS] JWT 토큰 검증");

        assert.throws(
            () => verify_token("invalid_token")
        );
        console.log("[PASS] 잘못된 토큰 차단");

        console.log("\n전체 인증 테스트 성공: 7/7");
    } catch (error) {
        console.error("인증 테스트 실패:", error.message);
        process.exitCode = 1;
    }
}

test_auth();