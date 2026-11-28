function validate_account_id(account_id) {
    if (typeof account_id !== "string") {
        return "유효하지 않은 아이디입니다.";
    }

    if (account_id.length < 4 || account_id.length > 20) {
        return "아이디는 4~20자로 입력해주세요.";
    }

    if (!/^[a-zA-Z0-9]+$/.test(account_id)) {
        return "아이디는 영문과 숫자만 사용할 수 있습니다.";
    }

    if (!/[a-zA-Z]/.test(account_id) || !/[0-9]/.test(account_id)) {
        return "아이디에는 영문과 숫자가 모두 포함되어야 합니다.";
    }

    if (/([0-9])\1{2,}/.test(account_id)) {
        return "동일한 숫자를 3회 이상 연속으로 사용할 수 없습니다.";
    }

    return null;
}

module.exports = {
    validate_account_id
};