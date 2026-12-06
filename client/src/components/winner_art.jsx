import { useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { lobby_characters } from "../config/lobby_characters";
import { get_player } from "../services/auth";
import { get_settings } from "../services/settings";
import { get_equipped_skins } from "../services/skins";
import "../styles/components/_winner_art.scss";

import { cutin_palettes } from "../config/member_palettes";

const characters = lobby_characters.filter((character) => character.image);

function get_character_index(player) {
    const identity = String(player?.id || player?.player_id || player?.nickname || "pastel");
    let hash = 0;

    for (const letter of identity) {
        hash = (Math.imul(hash, 31) + letter.charCodeAt(0)) >>> 0;
    }

    return hash % Math.max(characters.length, 1);
}

export default function WinnerArt({ player, compact = false, presentation, on_character_ready }) {
    const local_id = get_player()?.id;
    const is_local = player?.is_local || (local_id && (player?.id === local_id || player?.player_id === local_id));
    const is_ai = player?.is_ai || player?.is_bot;
    const skin_id = is_local
        ? get_equipped_skins().profile?.id || player?.profile_skin_id
        : player?.profile_skin_id;
    const member = typeof skin_id === "string" ? skin_id.replace(/^profile_/, "") : "";
    const equipped = characters.find((character) => character.id === member);
    const fallback = characters[get_character_index(player)];
    const [failed_images, set_failed_images] = useState([]);
    const candidates = [is_ai ? fallback : equipped, fallback, ...characters];
    const selected_character = candidates.find((character) => character?.image && !failed_images.includes(character.image));
    const winner_image = selected_character?.image;
    const palette = cutin_palettes[selected_character?.id] || ["#344e76", "#617fa9", "#e5d9ff"];
    const art_ref = useRef(null);

    useLayoutEffect(() => {
        if (!winner_image || !art_ref.current || compact || presentation === "result" || !get_settings().motion || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            return;
        }

        const context = gsap.context(() => {
            gsap.from(art_ref.current.querySelector(".winner_art_image"), {
                opacity: 0,
                x: -24,
                duration: 0.65,
                ease: "power3.out"
            });
        }, art_ref);

        return () => context.revert();
    }, [winner_image, compact, presentation]);

    if (!winner_image) {
        return null;
    }

    return (
        <div
            className="winner_art"
            ref={art_ref}
            aria-hidden="true"
            style={compact ? {
                "--cutin_deep": palette[0],
                "--cutin_mid": palette[1],
                "--cutin_light": palette[2]
            } : undefined}
        >
            <img
                className="winner_art_image"
                src={winner_image}
                alt=""
                draggable={false}
                onLoad={on_character_ready ? () => on_character_ready(selected_character.id) : undefined}
                onError={() => set_failed_images((images) => [...images, winner_image])}
            />
        </div>
    );
}
