export default function StageOrbit({ className = "" }) {
    return (
        <svg className={["stage_orbit_svg", className].filter(Boolean).join(" ")} aria-hidden="true" focusable="false" viewBox="0 0 800 800" fill="none" xmlns="http://www.w3.org/2000/svg">
            <g className="stage_orbit_outer" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" d="M 400 30 A 370 370 0 0 1 720 215 M 756 300 A 370 370 0 0 1 585 720 M 500 756 A 370 370 0 0 1 80 585 M 44 500 A 370 370 0 0 1 215 80" />
                <circle cx="400" cy="30" r="5" />
                <circle cx="585" cy="720" r="5" />
                <circle cx="80" cy="585" r="4" fill="currentColor" />
                <circle cx="215" cy="80" r="4" fill="currentColor" />
            </g>
            <g className="stage_orbit_inner" stroke="currentColor" strokeWidth="1.65">
                <path strokeLinecap="round" d="M 400 85 A 315 315 0 0 1 673 242 M 704 482 A 315 315 0 0 1 400 715 M 242 673 A 315 315 0 0 1 96 318 M 177 177 A 315 315 0 0 1 318 96" />
                <circle cx="673" cy="242" r="4" />
                <circle cx="400" cy="715" r="5" />
                <circle cx="96" cy="318" r="3" fill="currentColor" />
            </g>
        </svg>
    );
}
