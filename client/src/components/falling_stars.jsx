import "../styles/pages/_lobby_stars.scss";

export default function FallingStars() {
    return (
        <div className="lobby_falling_stars" aria-hidden="true">
            {Array.from({ length: 12 }, (_, index) => (
                <span key={index} style={{
                    "--star_x": -15 + ((index * 37) % 115),
                    "--star_delay": -index * 2.7,
                    "--star_duration": 5 + (index % 4) * 1.4,
                    "--star_size": 2 + (index % 3)
                }} />
            ))}
        </div>
    );
}
