import { useEffect, useState } from "react";
import { get_token, request } from "../services/auth";
import { lobby_characters } from "../config/lobby_characters";
import { get_member_palette } from "../config/member_palettes";

const short_names = { yuni: "아르냥", huya: "바쿠", hina: "해둥이", mashiro: "마로", lize: "엥나", tabi: "뿡댕이", shibuki: "이나리", rin: "쿠리미", nana: "페토", riko: "치코", toa: "부마", rang: "호치", hiyori: "도리", mary: "단추" };

// Title inks use the member's emblem hue with separate readable light/dark values.
const title_member_ink = {
    yuni: ["#57529c", "#cbc8ff"],
    huya: ["#743a9d", "#dfb3ff"],
    hina: ["#a54c2d", "#ffbf90"],
    mashiro: ["#455365", "#cbd8e7"],
    lize: ["#8f1832", "#ff929e"],
    tabi: ["#166888", "#9ae2fb"],
    shibuki: ["#804ba9", "#e3c1ff"],
    rin: ["#1959aa", "#98caff"],
    nana: ["#aa217d", "#ff9cde"],
    riko: ["#16735d", "#a0f2d0"],
    toa: ["#6244a6", "#d1abff"],
    rang: ["#8d5c05", "#ffd587"],
    hiyori: ["#9c3768", "#ffacce"],
    mary: ["#815833", "#ebcca8"]
};

export function use_player_title(id, local = false, disabled = false) {
    const [title, set_title] = useState(null);
    useEffect(() => {
        set_title(null);
        if (disabled || !get_token() || (!local && !id)) return;
        let active = true;
        let revision = 0;
        const load = async () => {
            const current = ++revision;
            try {
                const result = await request(local ? "features" : `public-profile/${encodeURIComponent(id)}`);
                const data = result.features;
                const value = local ? data?.titles?.find(item => item.id === data.equipped_title && item.unlocked) : result.profile?.title;
                if (active && current === revision) set_title(value || null);
            } catch (error) {
                if (active && current === revision) set_title(null);
            }
        };
        load();
        window.addEventListener("pastel_title_changed", load);
        return () => {
            active = false;
            window.removeEventListener("pastel_title_changed", load);
        };
    }, [id, local, disabled]);
    return title;
}

export function title_identity(title) {
    const details = typeof title === "object" && title ? title : {};
    const name = typeof title === "string" ? title : details.name || "";
    const label = name.trim().replace(/^\[|\]$/g, "");
    const member = [
        details.member,
        details.member_id,
        lobby_characters.find(item => item.name === label)?.id,
        Object.keys(short_names).find(id => short_names[id] === label)
    ].find(id => get_member_palette(id));
    const palette = get_member_palette(member);
    const has_color = typeof details.color === "string" && /^#[0-9a-f]{6}$/i.test(details.color);
    const accent = palette?.accent || (has_color ? details.color : null);
    const member_ink = title_member_ink[member];
    const style = accent ? {
        "--title_dark": member_ink?.[0] || `color-mix(in srgb, ${palette?.dark || accent} 62%, #2b2526)`,
        "--title_mid": accent,
        "--title_light": member_ink?.[1] || palette?.pale || `color-mix(in srgb, ${accent} 45%, #fff7f0)`
    } : undefined;
    return { name, member, style };
}

export default function PlayerTitle({ title, archive = false }) {
    const { name, member, style } = title_identity(title);
    if (!name) return null;
    if (archive && !style && !name.includes("포테땅")) return name;
    const is_potato = name.includes("포테땅");
    const content = is_potato ? (archive ? name : "포테땅") : `[${short_names[member] || name}]`;
    return (
        <span
            className={is_potato && archive ? "equipped_title_tag identity_title_name" : "equipped_title_tag"}
            data-title-member={member}
            data-title-kind={is_potato ? "potato" : undefined}
            style={style || (archive ? undefined : { "--title_dark": "#795b30", "--title_mid": "#d7ae61", "--title_light": "#fff0bb" })}
            title={name}
        >
            {is_potato ? <><span aria-hidden="true">🥔</span>{archive ? <span>{content}</span> : ` ${content}`}</> : content}
        </span>
    );
}
