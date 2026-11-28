require("dotenv").config();

const OpenAI = require("openai");

const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
    timeout: 10000,
    maxRetries: 1
});

async function check_moderation(nickname) {
    if (
        typeof nickname !== "string" ||
        !nickname.trim()
    ) {
        throw new Error("유효하지 않은 닉네임입니다.");
    }

    const normalized_nickname = nickname
        .normalize("NFKC")
        .replace(/[\s_]/g, "");

    const response = await openai.moderations.create({
        model: "omni-moderation-latest",
        input: [
            nickname,
            normalized_nickname
        ]
    });

    if (response.results.length !== 2) {
        throw new Error("AI 검사 결과가 올바르지 않습니다.");
    }

    const blocked = response.results.some(
        (result) => result.flagged
    );

    return {
        valid: !blocked,
        message: blocked
            ? "부적절한 표현이 포함된 닉네임입니다."
            : ""
    };
}

module.exports = {
    check_moderation
};