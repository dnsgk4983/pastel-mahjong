const {
    check_moderation
} = require("./src/utils/moderation");

const test_nicknames = [
    "파스텔마작",
    "우나우나다",
    "HappyCat",
    "씨발",
    "병신",
    "ㅅㅂ",
    "시_발",
    "FUCK",
    "F_U_C_K",
    "FUCKYOU",
    "B1TCH",
    "야동",
    "섹스",
    "PORN",
    "SEX"
];

async function test_moderation() {
    try {
        const results = [];

        console.log("\n=== AI 닉네임 검사 테스트 ===\n");

        for (const nickname of test_nicknames) {
            const result = await check_moderation(nickname);

            results.push({
                닉네임: nickname,
                검사결과: result.valid ? "허용" : "차단"
            });
        }

        console.table(results);

        console.log("\nAI 검사 API 연결 성공!");
    } catch (error) {
        console.error(
            "AI 검사 실패:",
            error.status || "",
            error.message
        );

        process.exitCode = 1;
    }
}

test_moderation();