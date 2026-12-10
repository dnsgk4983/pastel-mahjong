import greet_image from "../assets/images/emotes/rin/greet.png";
import laugh_image from "../assets/images/emotes/rin/laugh.png";
import pout_image from "../assets/images/emotes/rin/pout.png";
import surprise_image from "../assets/images/emotes/rin/surprised.png";

export const rin_emotes = {
    hurry: { image: greet_image, label: "인사", motion: "greet" },
    laugh: { image: laugh_image, label: "웃음", motion: "laugh" },
    sad: { image: pout_image, label: "삐죽", motion: "pout" },
    angry: { image: surprise_image, label: "화들짝", motion: "surprised" }
};

export function get_emote_member(profile, player) {
    if (player?.is_bot || player?.is_ai) return null;
    const member = profile?.member;
    if (member) return member === "rin" ? "rin" : null;
    const art = String(profile?.image_path ?? "").toLowerCase();
    const portrait_member = art.match(/(?:^|[\/])profile_([^_./]+)(?:[_.]|$)/)?.[1];
    if (portrait_member && portrait_member !== "default") return portrait_member === "rin" ? "rin" : null;
    if (profile?.id && profile.id !== "profile_default") {
        return /^profile_rin(?:_|$)/.test(profile.id) ? "rin" : null;
    }
    const values = [player?.oshi?.id, player?.oshi_id, player?.oshi?.name, player?.oshi_name];
    return values.some((value) => ["rin", "린", "아오쿠모린"].includes(String(value ?? "").trim().toLowerCase().replace(/[ _-]+/g, ""))) ? "rin" : null;
}
