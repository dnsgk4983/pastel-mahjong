import { useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { get_settings } from "../services/settings";
import { lobby_characters } from "../config/lobby_characters";
import { get_equipped_skins } from "../services/skins";
import "../styles/components/_winner_art.scss";

export default function WinnerArt({ player }) {
    const skin_id = player?.is_local ? get_equipped_skins().profile?.id : player?.profile_skin_id;
    const member = skin_id?.replace(/^profile_/, "");
    const winner_image = lobby_characters.find((item) => item.id === member)?.image;

    const art_ref = useRef(null);

    useLayoutEffect(() => {
        if (!get_settings().motion || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            return;
        }

        const context = gsap.context(() => {
            const timeline = gsap.timeline();

            timeline.from(".winner_art_image", {
                opacity: 0,
                x: -40,
                scale: 0.96,
                duration: 0.85,
                ease: "power3.out"
            });

            timeline.from(".winner_art_star", {
                opacity: 0,
                scale: 0,
                duration: 0.55,
                stagger: 0.12,
                ease: "back.out(1.5)"
            }, "-=0.4");
        }, art_ref);

        return () => context.revert();
    }, []);

    if (!winner_image) return null;

    return (
        <div className="winner_art" ref={art_ref} aria-hidden="true">
            <img className="winner_art_image" src={winner_image} alt="" />
            <span className="winner_art_star winner_art_star_one">✦</span>
            <span className="winner_art_star winner_art_star_two">✧</span>
            <span className="winner_art_star winner_art_star_three">✦</span>
        </div>
    );
}
