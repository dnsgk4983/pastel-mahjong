const {
    check_moderation
} = require("./moderation");

const blocked_words = [
    "시발", "씨발", "씨팔", "시팔",
    "씨바", "시바", "씹", "병신",
    "븅신", "빙신", "개새끼", "개세끼",
    "좆", "존나", "지랄", "염병",
    "느금마", "느금", "니미", "창녀",
    "걸레년", "보지", "자지", "섹스",
    "쎅스", "섹쓰", "야동", "딸딸이",
    "성노예", "강간", "변태",
    "한남충", "한녀충", "김치녀", "틀딱",
    "ㅅㅂ", "ㅆㅂ", "ㅂㅅ", "ㅈㄹ",
    "ㅈㄴ", "ㄱㅅㄲ",
    "fuck", "fack", "fuk", "fck",
    "shit", "bullshit", "bitch",
    "bastard", "asshole", "dick",
    "cock", "pussy", "cunt",
    "whore", "slut", "porn",
    "hentai", "sex", "penis",
    "vagina", "boobs", "nude",
    "rape", "rapist", "nigger",
    "nigga", "faggot"
];

const character_map = {
    "0": "o",
    "1": "i",
    "2": "z",
    "3": "e",
    "4": "a",
    "5": "s",
    "6": "g",
    "7": "t",
    "8": "b",
    "9": "g"
};

function normalize_nickname(nickname) {
    return nickname
        .normalize("NFKC")
        .toLowerCase()
        .replace(
            /[0-9]/g,
            (character) => character_map[character]
        )
        .replace(/[^\p{L}\p{N}]/gu, "");
}

const normalized_blocked_words = blocked_words.map(
    (word) => normalize_nickname(word)
);

async function validate_nickname(nickname) {
    if (typeof nickname !== "string") {
        return {
            valid: false,
            message: "유효하지 않은 닉네임입니다."
        };
    }

    const trimmed_nickname = nickname.trim();

    if (
        trimmed_nickname.length < 2 ||
        trimmed_nickname.length > 12
    ) {
        return {
            valid: false,
            message: "닉네임은 2~12자로 입력해주세요."
        };
    }

    if (
        !/^[가-힣ㄱ-ㅎㅏ-ㅣa-zA-Z0-9_]+$/.test(
            trimmed_nickname
        )
    ) {
        return {
            valid: false,
            message: "한글, 영문, 숫자, 언더바만 사용할 수 있습니다."
        };
    }

    const normalized_nickname = normalize_nickname(
        trimmed_nickname
    );

    if (
        normalized_blocked_words.some(
            (word) => normalized_nickname.includes(word)
        )
    ) {
        return {
            valid: false,
            message: "사용할 수 없는 단어가 포함되어 있습니다."
        };
    }

    try {
        console.log("[검사] AI 닉네임 검사 중...");

        return await check_moderation(trimmed_nickname);
    } catch (error) {
        return {
            valid: false,
            message: "AI 검사에 실패했습니다. 잠시 후 다시 시도해주세요."
        };
    }
}

module.exports = {
    validate_nickname
};