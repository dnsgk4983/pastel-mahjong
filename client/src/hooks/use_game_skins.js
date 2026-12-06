import { get_frame_layout } from "../config/frame_layout";
import { useEffect, useState } from "react";
import {
    get_equipped_skins,
    refresh_skins,
    use_skin_revision
} from "../services/skins";

const frame_cache = new Map();

function analyze_frame(source) {
    if (frame_cache.has(source)) {
        return frame_cache.get(source);
    }

    const pending = new Promise((resolve) => {
        const image = new Image();

        image.onload = () => {
            try {
                const canvas = document.createElement("canvas");
                const size = 256;

                canvas.width = size;
                canvas.height = size;

                const context = canvas.getContext("2d", {
                    willReadFrequently: true
                });

                context.drawImage(image, 0, 0, size, size);

                const pixels = context.getImageData(
                    0,
                    0,
                    size,
                    size
                ).data;

                let red = 0;
                let green = 0;
                let blue = 0;
                let weight = 0;

                for (let y = 0; y < size; y += 1) {
                    for (let x = 0; x < size; x += 1) {
                        const offset = (y * size + x) * 4;
                        const alpha = pixels[offset + 3];

                        if (alpha < 64) {
                            continue;
                        }

                        const channels = [
                            pixels[offset],
                            pixels[offset + 1],
                            pixels[offset + 2]
                        ];

                        const saturation =
                            Math.max(...channels) -
                            Math.min(...channels);

                        const sample_weight =
                            (saturation + 12) * (alpha / 255);

                        red += channels[0] * sample_weight;
                        green += channels[1] * sample_weight;
                        blue += channels[2] * sample_weight;

                        weight += sample_weight;
                    }
                }

                if (!weight) {
                    resolve(null);
                    return;
                }

                const color = [
                    red / weight,
                    green / weight,
                    blue / weight
                ];

                function shade(factor, lift = 0) {
                    const channels = color.map((channel) => {
                        return Math.round(
                            Math.min(255, channel * factor + lift)
                        );
                    });

                    return `rgb(${channels.join(", ")})`;
                }

                resolve({
                    "--frame_edge": shade(0.85, 18),
                    "--frame_field": shade(0.42, 12),
                    "--frame_field_light": shade(0.58, 18),
                    "--frame_center": shade(0.22, 8)
                });
            } catch {
                resolve(null);
            }
        };

        image.onerror = () => {
            resolve(null);
        };

        image.src = source;
    });

    frame_cache.set(source, pending);

    return pending;
}

export function use_game_skins() {
    use_skin_revision();

    const skins = get_equipped_skins();

    const frame_source =
        skins.table?.image && !skins.table.is_default
            ? skins.table.image
            : null;

    const [frame_theme, set_frame_theme] = useState(null);

    useEffect(() => {
        refresh_skins().catch(console.error);
    }, []);

    useEffect(() => {
        let active = true;

        if (frame_source) {
            analyze_frame(frame_source).then((theme) => {
                if (active) {
                    set_frame_theme({
                        source: frame_source,
                        theme
                    });
                }
            });
        } else {
            set_frame_theme(null);
        }

        return () => {
            active = false;
        };
    }, [frame_source]);

    const active_theme =
        frame_source &&
        frame_theme?.source === frame_source
            ? frame_theme.theme
            : null;

    return {
        "--table_surface": frame_source ? skins.table?.surface : "var(--pastel_board_felt)",
        "--table_edge": frame_source ? skins.table?.color : "var(--pastel_board_edge)",
        "--tile_back": skins.tile_back?.image && !skins.tile_back.is_default ? skins.tile_back.color : "var(--pastel_tile_back)",
        "--tile_back_edge": skins.tile_back?.image && !skins.tile_back.is_default ? skins.tile_back.edge : "var(--pastel_tile_edge)",

        "--frame_display": frame_source
            ? "block"
            : "none",

        "--table_skin_image": frame_source
            ? `url("${frame_source}")`
            : "none",

        "--tile_skin_image":
            skins.tile_back?.image &&
            !skins.tile_back.is_default
                ? `url("${skins.tile_back.image}")`
                : "none",

        ...get_frame_layout(frame_source),
        ...(active_theme || {})
    };
}