export default function SceneTrails({ studio = false }) {
    return (
        <svg className={studio ? "hall_intro_trails studio_backdrop_trails" : "hall_intro_trails"} viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
            <path pathLength="100" d="M-190 624C70 463 198 246 453 194S783 145 1044-32" />
            <path pathLength="100" d="M894 1208C1071 976 1222 911 1492 852S1804 703 2052 510" />
        </svg>
    );
}
