const bcrypt = require("bcryptjs");

const salt_rounds = 12;

function validate_password(password) {
    if (typeof password !== "string") {
        return "유효하지 않은 비밀번호입니다.";
    }

    if (Array.from(password).length < 8) {
        return "비밀번호는 최소 8자 이상이어야 합니다.";
    }

    if (Buffer.byteLength(password, "utf8") > 72) {
        return "비밀번호는 최대 72바이트까지 사용할 수 있습니다.";
    }

    if (!/[\p{P}\p{S}]/u.test(password)) {
        return "특수문자를 최소 1개 이상 포함해주세요.";
    }

    return null;
}

async function hash_password(password) {
    const validation = validate_password(password);

    if (validation) {
        throw new Error(validation);
    }

    return await bcrypt.hash(password, salt_rounds);
}

async function verify_password(password, password_hash) {
    if (
        typeof password !== "string" ||
        Buffer.byteLength(password, "utf8") > 72
    ) {
        return false;
    }

    return await bcrypt.compare(password, password_hash);
}

module.exports = {
    validate_password,
    hash_password,
    verify_password
};