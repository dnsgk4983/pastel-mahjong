import { forwardRef } from "react";

export const HallButton = forwardRef(function HallButton({ tone = "quiet", className = "", children, ...props }, ref) {
    return (
        <button type="button" ref={ref} className={`hall_button ${className}`.trim()} data-tone={tone} {...props}>
            {children}
        </button>
    );
});

const symbols = {
    match: "m12 1.8 2.9 7.3 7.3 2.9-7.3 2.9-2.9 7.3-2.9-7.3L1.8 12l7.3-2.9L12 1.8Z",
    workshop: "M12 2 22 8v8l-10 6-10-6V8l10-6Zm0 0v7m10-1-10 6L2 8m10 6v8",
    friend: "M4 16v-2a3 3 0 0 1 3-3h2a3 3 0 0 1 3 3v2m1-4h3a3 3 0 0 1 3 3v1M11 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm7 1a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z",
    practice: "M5 20V4h14v16H5Zm4-12h6m-6 4h6m-6 4h4",
    case: "M4 8h16v13H4V8Zm-1-4h18v4H3V4Zm7 8h4",
    settings: "M5 3v18m7-18v18m7-18v18M2.5 8H7.5m2 8h5m2-7h5",
    prev: "m14.5 6-6 6 6 6",
    next: "m9.5 6 6 6-6 6",
    pause: "M9 6v12m6-12v12",
    play: "m9 6 9 6-9 6Z",
    news: "M5 3h14v18H5V3Zm4 5h6m-6 4h6m-6 4h4"
};

export function HallIcon({ name, className }) {
    const shape = symbols[name];
    if (!shape) return null;
    return (
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true" focusable="false">
            <path d={shape} />
        </svg>
    );
}
