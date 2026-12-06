const terms = "씨발 시발 쉬발 씨팔 시팔 씹팔 ㅅㅂ ㅆㅂ 병신 븅신 빙신 ㅂㅅ 개새끼 개세끼 좆 좃 존나 지랄 ㅈㄹ 느금마 자지 보지 섹스 쎅스 섹쓰 성교 딸딸이 자위 강간 야동 포르노 창녀 fuck shit bitch cunt porn sex dick pussy".split(" ");
function normalize_status(value) {
    return value.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}
const normalized_terms = terms.map(normalize_status);
function blocked_status(value) {
    if (typeof value !== "string") return false;
    const normalized = normalize_status(value);
    const compact = normalized.replace(/(.)\1+/gu, "$1");
    return normalized_terms.some(term => normalized.includes(term) || compact.includes(term));
}
module.exports = { blocked_status };
