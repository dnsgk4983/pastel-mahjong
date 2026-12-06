import { useId } from "react";
import { get_member_palette } from "../config/member_palettes";
import "../styles/components/_member_profile_rim.scss";

// Member ornaments are aligned to the rim rather than hung over the portrait.
const details = {
    yuni: ["wings", -30, "moon"],
    huya: ["moon", 29, "spire"],
    hina: ["petals", -32, "petals"],
    mashiro: ["moon", 34, "star"],
    lize: ["heart", 28, "spire"],
    tabi: ["compass", -29, "water"],
    shibuki: ["fox", -28, "knot"],
    rin: ["cloud", 33, "wings"],
    nana: ["heart", -31, "petals"],
    riko: ["leaf", 32, "water"],
    toa: ["knot", -30, "star"],
    rang: ["flame", 31, "knot"],
    hiyori: ["flame", -33, "spire"],
    mary: ["button", 28, "button"]
};

const marks = {
    star: "M0-3.9Q.8-.8 3.9 0Q.8.8 0 3.9Q-.8.8-3.9 0Q-.8-.8 0-3.9Z",
    spire: "M0-4.3Q1.1-1.7 3.1 0Q1.1 1.6 0 4.3Q-1.1 1.6-3.1 0Q-1.1-1.7 0-4.3Z",
    moon: "M1-4C-2.9-4.1-4.5-1.4-3.4 1.3C-2.2 4 1.5 4.9 3.5 2.3C1.3 2.8-.5 1.9-.9.4C-1.3-1.2-.5-3 1-4Z",
    water: "M0-4C2.2-.4 3.3.9 3.1 2.1C2.8 5-2.8 5-3.1 2.1C-3.3.9-2.2-.4 0-4Z",
    leaf: "M-3.4 3.4C-4.4-.4-1.6-3.2 3.8-3.8C3.4 1.8.7 4.4-3.4 3.4Z",
    flame: "M1-4.4C-.2-1.5 4.2-.9 3.4 2C2.8 4.6-2.6 4.5-3.2 1.8C-3.6.2-2.6-.9-1.8-1.7C-1.8-.8-1.3-.2-.7-.2C-.8-2 .5-3.6 1-4.4Z",
    heart: "M0 3.8C-8.7-1.7-2.3-6.4 0-2.6C2.3-6.4 8.7-1.7 0 3.8Z",
    wings: "M0 3.5C-3.1 2.6-4.5 1-4.5-2.9C-2.7-1.3-1.2-1.6 0 1.2C1.2-1.6 2.7-1.3 4.5-2.9C4.5 1 3.1 2.6 0 3.5Z",
    cloud: "M-4 1.2C-4-1-2.6-1.5-1.6-1.5C-1.1-3.5 1.8-4 2.5-1.4C4.6-1.4 4.9 2.5 2.7 2.7L-2.5 2.7C-3.4 2.7-4 2-4 1.2Z",
    fox: "M-4-3.8L-1.9-1.9Q0-2.5 1.9-1.9L4-3.8L3.6 1.3Q2.9 3.6 0 4.1Q-2.9 3.6-3.6 1.3Z",
    petals: "M0-1.3C.9-6.1 5-2.9 2-.9C6.3.2 2.4 4.9 1.3 2.3C.1 6-4.3 3.3-2.2 1.3C-6.3-.5-2.4-4.3 0-1.3Z",
    knot: "M0 .1C-7.1-5.4-6.4 2.9 0 .1C7.1-5.4 6.4 2.9 0 .1L2.4 3.9L0 2.7L-2.5 4Z",
    compass: "M0-4.7L1.5-1.55L4.6 0L1.5 1.55L0 4.7L-1.5 1.55L-4.6 0L-1.5-1.55Z"
};

function Charm({ motif, x = 0, y = 0, scale = 1, glaze }) {
    return (
        <g transform={`translate(${x} ${y}) scale(${scale})`} strokeLinejoin="round">
            {motif === "button" ? (
                <>
                    <circle r="3.5" fill={glaze} stroke="#f8e4bb" strokeWidth=".7" />
                    <circle r="2.5" fill="none" stroke="#fff2d2" strokeOpacity=".7" strokeWidth=".35" />
                    {[-1, 1].flatMap((a) => [-1, 1].map((b) => <circle key={`${a}_${b}`} cx={a} cy={b} r=".43" fill="#654d68" />))}
                </>
            ) : (
                <>
                    <path d={marks[motif]} fill={glaze} stroke="#f9e6bd" strokeWidth=".56" />
                    {motif === "fox" && <path d="M-2.2.6l1 .3M2.2.6l-1 .3M0 2.25v.15" fill="none" stroke="#694073" strokeWidth=".57" strokeLinecap="round" />}
                    {motif === "petals" && <circle r=".63" fill="#fff6db" />}
                    {motif === "leaf" && <path d="M-2.2 2.1L2-1.8" fill="none" stroke="#fff1cd" strokeWidth=".5" strokeLinecap="round" />}
                </>
            )}
        </g>
    );
}

export default function WinterProfileRim({ member, season = "winter" }) {
    const uid = useId().replace(/[^\w-]/g, "");
    const member_id = typeof member === "string" ? member.toLowerCase() : "";
    const [motif, turn, counter_motif] = details[member_id] || ["star", -32, "moon"];
    const palette = get_member_palette(member_id);
    const winter = season === "winter";
    const crest = `url(#crest_${uid})`;
    const wire = `url(#wire_${uid})`;
    const metal = `url(#metal_${uid})`;
    const style = {
        "--member_rim_accent": palette?.accent || "#91aab6",
        "--member_rim_pearl": palette?.pale || "#e8f1f6",
        "--member_rim_shadow": palette?.dark || "#456071"
    };

    return (
        <svg className="profile_frame_rim member_profile_rim" data-rim-season={winter ? "winter" : "classic"} data-rim-member={member_id || undefined} viewBox="0 0 100 100" style={style} aria-hidden="true" focusable="false">
            <defs>
                <linearGradient id={`metal_${uid}`} x1="13%" y1="12%" x2="82%" y2="92%">
                    <stop offset="0" stopColor="var(--member_rim_shadow)" />
                    <stop offset=".27" stopColor="var(--member_rim_pearl)" />
                    <stop offset=".52" stopColor="var(--member_rim_accent)" />
                    <stop offset=".79" stopColor="var(--member_rim_pearl)" />
                    <stop offset="1" stopColor="var(--member_rim_shadow)" />
                </linearGradient>
                <linearGradient id={`wire_${uid}`} x1="6%" y1="17%" x2="92%" y2="100%">
                    <stop offset="0" stopColor="#fff0ca" />
                    <stop offset=".35" stopColor="#dec395" />
                    <stop offset=".55" stopColor="#fff3d7" />
                    <stop offset="1" stopColor="#d6ae77" />
                </linearGradient>
                <linearGradient id={`crest_${uid}`} x1="8%" y1="0%" x2="78%" y2="100%">
                    <stop offset="0" stopColor="var(--member_rim_pearl)" />
                    <stop offset=".55" stopColor="var(--member_rim_accent)" />
                    <stop offset="1" stopColor="var(--member_rim_shadow)" />
                </linearGradient>
            </defs>

            <circle cx="50" cy="50" r="45.2" fill="none" stroke="var(--member_rim_shadow)" strokeWidth="1.7" />
            <circle cx="50" cy="50" r="45.65" fill="none" stroke={metal} strokeWidth={winter ? "2.35" : "1.9"} />
            <circle cx="50" cy="50" r="46.8" fill="none" stroke={wire} strokeWidth=".85" />
            <path d="M15.6 20.05A45.6 45.6 0 0 1 36.2 6.48M64.2 93.35A45.6 45.6 0 0 0 84.6 79.7" fill="none" stroke="#fff9e9" strokeOpacity=".74" strokeWidth=".46" strokeLinecap="round" />

            {winter ? (
                <>
                    <g transform={`rotate(${turn} 50 50)`} className="rim_edge_crest">
                        <path d="M39.6 5C44 4.05 47.3 1.8 50 2.1C54.2 2.4 56.8 4.9 61.2 5.1C56.7 6.15 54.4 8.6 50 8.6C46.4 8.6 44.65 6.6 39.6 5Z" fill={metal} stroke={wire} strokeWidth=".65" />
                        <Charm motif={motif} x={50} y={4.9} glaze={crest} />
                        <circle cx="61.7" cy="5.5" r=".64" fill="#f7e8bc" />
                    </g>
                    <g transform={`rotate(${turn + 180} 50 50)`} className="rim_edge_echo">
                        <path d="M44.5 4.8Q50 .8 55.5 4.8Q50 8.4 44.5 4.8Z" fill={metal} stroke={wire} strokeWidth=".55" />
                        <Charm motif={counter_motif} x={50} y={4.7} scale={.55} glaze={crest} />
                    </g>
                    <g fill="#fbedd1">
                        <circle cx="7.8" cy="32.4" r=".63" />
                        <circle cx="7" cy="34.7" r=".39" />
                        <circle cx="92.2" cy="67.6" r=".63" />
                        <circle cx="93" cy="65.3" r=".39" />
                    </g>
                </>
            ) : (
                <g transform={`rotate(${turn + 180} 50 50)`}>
                    <Charm motif={motif} x={50} y={4.6} scale={.73} glaze={crest} />
                </g>
            )}
        </svg>
    );
}
