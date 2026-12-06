import { get_member_palette, get_skin_member_palette } from "../config/member_palettes";
import "../styles/components/_profile_frame.scss";
import WinterProfileRim from "./winter_profile_rim";

export function profile_frame_attributes(skin) {
    const image = String(skin?.image || "");
    const image_path = String(skin?.image_path ?? "");
    const source = `${image_path} ${image}`.toLowerCase();
    const winter = /(?:winter|christmas)/.test(`${skin?.season ?? ""} ${skin?.skin_id ?? skin?.id ?? ""} ${source}`.toLowerCase());
    // Canonical winter profile PNGs are finished medallions; render their own rim only.
    const matched_winter = /(?:^|\/)profile_[a-z]+_winter(?:_medallion)?(?:-[a-z0-9_-]+)?\.png(?:[?#]|\s|$)/i.test(source);
    const composed = matched_winter || skin?.composed_portrait || /(?:_medallion|_classic)(?:[.\s-]|$)/.test(source);
    const raw = !image || (!composed && (winter || /_2(?:[.\s-]|$)/.test(source)));
    const member = `${skin?.member ?? ""}/${skin?.image_path ?? ""}/${skin?.skin_id ?? ""}/${skin?.id ?? ""}/${image}`
        .toLowerCase()
        .split(/[^a-z]+/)
        .find((token) => get_member_palette(token));
    const palette = get_member_palette(member) || get_skin_member_palette(skin);
    return {
        "data-profile-frame": raw ? (winter ? "winter" : "standard") : "native",
        "data-profile-member": member || undefined,
        style: {
            "--profile_rim_color": palette?.accent || skin?.color || "#9db9cf",
            "--profile_rim_light": palette?.pale || "#e8f2f4",
            "--profile_rim_dark": palette?.dark || "#456071"
        }
    };
}

export function ProfileFrame({ kind, member }) {
    if (!kind || kind === "native") return null;
    return <WinterProfileRim member={member} season={kind === "winter" ? "winter" : "classic"} />;
}

export function ProfilePortrait({ skin }) {
    if (!skin?.image) return null;
    const frame = profile_frame_attributes(skin);
    return (
        <span className="shared_profile_portrait" {...frame} aria-hidden="true">
            <img src={skin.image} alt="" draggable={false} />
            <ProfileFrame kind={frame["data-profile-frame"]} member={frame["data-profile-member"]} />
        </span>
    );
}
