import { useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { get_settings } from "../services/settings";
import { get_equipped_skins, skin_catalog } from "../services/skins";
import "../styles/components/_winner_art.scss";

const character_images = import.meta.glob([
    "../assets/images/skin/*/lobby_character_*.png",
    "../assets/images/skin/*/loby_character_*.png"
], { eager: true, query: "?url", import: "default" });

const ai_character_pool = [...new Map(
    Object.entries(character_images).map(([path, image]) => [path.split("/").at(-2), image])
).values()];

export default function WinnerArt({ player }) {
    const [ai_character] = useState(() => {
        return ai_character_pool[Math.floor(Math.random() * ai_character_pool.length)] || null;
    });
    const skin_id = player?.profile_skin_id || (player?.is_local ? get_equipped_skins().profile?.id : null);
    const skin = skin_catalog.find((item) => item.category === "profile" && item.id === skin_id);
    const member = skin?.image_path?.split("/").at(-2) || skin_id?.replace(/^profile_/, "");
    const character = Object.entries(character_images).find(([path]) => path.split("/").at(-2) === member)?.[1];
    const preferred_image = player?.is_ai || player?.is_bot ? ai_character : character || skin?.image;
    const [failed_images, set_failed_images] = useState([]);
    const winner_image = [preferred_image, skin?.image].find((image) => image && !failed_images.includes(image));

    const art_ref = useRef(null);

    useLayoutEffect(() => {
        if (!art_ref.current || !get_settings().motion || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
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
    }, [winner_image]);

    if (!winner_image) return null;

    return (
        <div className="winner_art" ref={art_ref} aria-hidden="true">
            <img className="winner_art_image" src={winner_image} alt="" onError={() => set_failed_images((images) => [...images, winner_image])} />
            <span className="winner_art_star winner_art_star_one">✦</span>
            <span className="winner_art_star winner_art_star_two">✧</span>
            <span className="winner_art_star winner_art_star_three">✦</span>
        </div>
    );
}
