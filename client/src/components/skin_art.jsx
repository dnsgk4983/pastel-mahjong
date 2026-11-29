export default function SkinArt({ skin }) {
    return (
        <div className={`atelier_art atelier_art_${skin.category}`}>
            {skin.image ? <img src={skin.image} alt={skin.name} draggable={false} /> : <span>{skin.symbol || "✦"}</span>}
        </div>
    );
}
