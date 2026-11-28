import { get_token, request } from "./auth";

export async function get_matches() {
    const token = get_token();
    const result = await request("", undefined, true, "matches");
    if (token !== get_token()) {
        throw new Error("계정이 변경되었습니다.");
    }
    return result;
}
