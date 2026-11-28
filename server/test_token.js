const assert = require("node:assert/strict");
const crypto = require("node:crypto");

const {
    create_token,
    verify_token
} = require("./src/utils/token");

const player_id = crypto.randomUUID();
const token_version = 0;

let passed = 0;
let failed = 0;

function test(name, callback) {
    try {
        callback();

        passed += 1;

        console.log(`[PASS] ${name}`);
    } catch (error) {
        failed += 1;

        console.error(`[FAIL] ${name}`);
        console.error(error.message);
    }
}

console.log("\n=== JWT 인증 모듈 테스트 ===\n");

test("정상 토큰 발급", () => {
    const token = create_token(player_id, token_version);

    assert.equal(typeof token, "string");
});

test("플레이어 ID 검증", () => {
    const token = create_token(player_id, token_version);
    const payload = verify_token(token);

    assert.equal(payload.sub, player_id);
});

test("인증 버전 검증", () => {
    const token = create_token(player_id, 3);
    const payload = verify_token(token);

    assert.equal(payload.token_version, 3);
});

test("잘못된 토큰 차단", () => {
    assert.throws(() => {
        verify_token("invalid_token");
    });
});

test("변조된 토큰 차단", () => {
    const token = create_token(player_id, token_version);

    const parts = token.split(".");

    parts[2] = (
        parts[2][0] === "A" ? "B" : "A"
    ) + parts[2].slice(1);

    assert.throws(() => {
        verify_token(parts.join("."));
    });
});

test("인증 버전 누락 차단", () => {
    assert.throws(() => {
        create_token(player_id);
    });
});

test("음수 인증 버전 차단", () => {
    assert.throws(() => {
        create_token(player_id, -1);
    });
});

test("소수 인증 버전 차단", () => {
    assert.throws(() => {
        create_token(player_id, 1.5);
    });
});

test("플레이어 ID 누락 차단", () => {
    assert.throws(() => {
        create_token("", token_version);
    });
});

console.log("\n=== 테스트 결과 ===");
console.log(`성공: ${passed}`);
console.log(`실패: ${failed}`);
console.log(`전체: ${passed + failed}`);

if (failed > 0) {
    process.exitCode = 1;
}