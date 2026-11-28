function validate_nickname_length(nickname) {
    if (typeof nickname !== "string") {
        return "유효하지 않은 닉네임입니다.";
    }

    const normalized = nickname.trim();

    if (/[\u1100-\u11ff\u3130-\u318f\ua960-\ua97f\ud7b0-\ud7ff\uffa0-\uffdc]/u.test(normalized)) {
        return "닉네임에 단독 자음이나 모음을 사용할 수 없습니다.";
    }

    if (!/^[가-힣a-zA-Z0-9_]{2,12}$/.test(normalized)) {
        return "닉네임은 허용된 문자로 2자 이상 입력해주세요.";
    }

    let length = 0;

    for (const character of normalized) {
        length += /[가-힣]/.test(character) ? 2 : 1;
    }

    if (length > 12) {
        return "닉네임은 한글 6자, 영문 12자 이내로 입력해주세요.";
    }

    return null;
}

module.exports = {
    validate_nickname_length
};
