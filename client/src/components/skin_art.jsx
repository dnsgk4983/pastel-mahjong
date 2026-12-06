import { ProfileFrame, profile_frame_attributes } from "./profile_frame";

export default function SkinArt({ skin }) {
    const frame = skin.category === "profile" ? profile_frame_attributes(skin) : null;

    return (
        <div className={`atelier_art atelier_art_${skin.category}`} {...frame}>
            {frame && <ProfileFrame kind={frame["data-profile-frame"]} member={frame["data-profile-member"]} />}
            {skin.image ? <img src={skin.image} alt={skin.name} draggable={false} /> : <span>{skin.symbol || "✦"}</span>}
        </div>
    );
}
