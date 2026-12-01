import { useEffect, useState } from "react";
import { get_token, request } from "../services/auth";
import { lobby_characters } from "../config/lobby_characters";
import { cutin_palettes } from "../config/member_palettes";

const short_names = { yuni: "유니", huya: "후야", hina: "히나", mashiro: "마시로", lize: "리제", tabi: "타비", shibuki: "부키", rin: "린", nana: "나나", riko: "리코", toa: "토아", rang: "랑", hiyori: "히요리", mary: "메리" };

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
                const value = local ? data?.titles?.find(item => item.id === data.equipped_title && item.unlocked)?.name : result.profile?.title;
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

export default function PlayerTitle({ title }) {
    if (!title) return null;
    const member = lobby_characters.find(item => item.name === title || title.includes(short_names[item.id] || "\u0000"));
    const palette = cutin_palettes[member?.id] || ["#795b30", "#d7ae61", "#fff0bb"];
    return <span className="equipped_title_tag" style={{ "--title_dark": palette[0], "--title_mid": palette[1], "--title_light": palette[2] }} title={title}>[{short_names[member?.id] || title}]</span>;
}
