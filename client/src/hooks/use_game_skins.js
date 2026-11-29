import { useEffect } from "react";
import {
    get_equipped_skins,
    refresh_skins,
    use_skin_revision
} from "../services/skins";

export function use_game_skins() {
    use_skin_revision();

    useEffect(() => {
        refresh_skins().catch(console.error);
    }, []);

    const skins = get_equipped_skins();

    return {
        "--table_surface": skins.table?.surface,
        "--table_edge": skins.table?.color,
        "--tile_back": skins.tile_back?.color,
        "--tile_back_edge": skins.tile_back?.edge,
        "--table_skin_image": skins.table?.image && !skins.table.is_default
            ? `url("${skins.table.image}")`
            : "none",
        "--tile_skin_image": skins.tile_back?.image && !skins.tile_back.is_default
            ? `url("${skins.tile_back.image}")`
            : "none"
    };
}
