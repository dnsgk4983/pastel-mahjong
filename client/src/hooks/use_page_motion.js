import { useLayoutEffect } from "react";
import gsap from "gsap";
import { get_settings } from "../services/settings";

export function use_page_motion(page_ref, selector) {
    useLayoutEffect(() => {
        if (!get_settings().motion || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            return;
        }
        const context = gsap.context(() => {
            gsap.from(selector, {
                opacity: 0,
                y: 18,
                duration: 0.5,
                stagger: 0.09,
                ease: "power2.out",
                clearProps: "opacity,transform"
            });
        }, page_ref);
        return () => context.revert();
    }, [page_ref, selector]);
}
