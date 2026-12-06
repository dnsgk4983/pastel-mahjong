import { useLayoutEffect, useRef } from "react";

export default function StarGauge({ label, value, max = 1, duration, variant = "loading", complete = false, on_complete }) {
    const measured = Number.isFinite(value) && Number.isFinite(max) && max > 0;
    const progress = measured ? Math.min(max, Math.max(0, value)) : undefined;
    const ratio = measured ? progress / max : undefined;
    const timed = Number.isFinite(duration) && duration > 0;
    const finish_duration = variant === "loading" ? 620 : 285;

    const fill = useRef(null);
    const complete_callback = useRef(on_complete);
    useLayoutEffect(() => {
        complete_callback.current = on_complete;
    }, [on_complete]);

    useLayoutEffect(() => {
        if (!complete || !fill.current) return;
        const el = fill.current;
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            complete_callback.current?.();
            return;
        }

        const width = getComputedStyle(el).width;
        el.getAnimations?.().forEach((animation) => animation.cancel());
        const anim = el.animate?.([{ width }, { width: "100%" }], {
            duration: finish_duration,
            easing: "cubic-bezier(.34,.62,.33,1)",
            fill: "forwards"
        });
        const timer = window.setTimeout(() => complete_callback.current?.(), finish_duration + 100);
        return () => {
            window.clearTimeout(timer);
            anim?.cancel();
        };
    }, [complete, finish_duration]);

    return (
        <div
            className="star_gauge"
            data-size={variant === "attendance" ? "compact" : variant === "inline" ? "micro" : "regular"}
            data-kind={measured ? "measured" : timed ? "timed" : "pending"}
            role="progressbar"
            aria-label={label}
            aria-valuemin={0}
            aria-valuemax={measured || complete ? max : undefined}
            aria-valuenow={complete ? max : progress}
            data-complete={complete || undefined}
            style={measured ? { "--gauge_target": ratio } : timed ? { "--gauge_duration": duration + "ms" } : undefined}
        >
            <span ref={fill} className="star_gauge_fill" aria-hidden="true" />
        </div>
    );
}
