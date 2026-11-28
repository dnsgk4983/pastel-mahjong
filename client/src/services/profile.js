import { get_player } from "./auth";

export function get_profile() {
    return get_player() || { nickname: "" };
}
