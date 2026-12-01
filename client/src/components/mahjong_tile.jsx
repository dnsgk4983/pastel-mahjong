import { UiButton } from "./ui_controls";
import { useState as use_1sack_state } from "react";
import { get_equipped_skins as get_1sack_skins, use_skin_revision as use_1sack_revision } from "../services/skins";

import {
    get_tile_name
} from "../services/tile";

import "../styles/components/_mahjong_tile.scss";
import "../styles/components/_mahjong_tile_color.scss";

const tile_colors = {
    black: "#202421",
    red: "#b52630",
    green: "#24613d",
    blue: "#253d60"
};

const number_characters = {
    1: "一",
    2: "二",
    3: "三",
    4: "四",
    5: "五",
    6: "六",
    7: "七",
    8: "八",
    9: "九"
};

const honor_characters = {
    east: "東",
    south: "南",
    west: "西",
    north: "北",
    white: "",
    green: "發",
    red: "中"
};

const pin_positions = {
    1: [[30, 37]],
    2: [[30, 20], [30, 54]],
    3: [[17, 17], [30, 37], [43, 57]],
    4: [[17, 20], [43, 20], [17, 54], [43, 54]],
    5: [[17, 17], [43, 17], [30, 37], [17, 57], [43, 57]],
    6: [[17, 15], [43, 15], [17, 37], [43, 37], [17, 59], [43, 59]],
    7: [[13, 12], [30, 23], [47, 34], [17, 49], [43, 49], [17, 65], [43, 65]],
    8: [[17, 10], [43, 10], [17, 28], [43, 28], [17, 46], [43, 46], [17, 64], [43, 64]],
    9: [[13, 15], [30, 15], [47, 15], [13, 37], [30, 37], [47, 37], [13, 59], [30, 59], [47, 59]]
};

const sou_positions = {
    2: [[30, 18], [30, 55]],
    3: [[30, 15], [17, 53], [43, 53]],
    4: [[17, 18], [43, 18], [17, 55], [43, 55]],
    5: [[17, 15], [43, 15], [30, 37], [17, 59], [43, 59]],
    6: [[17, 12], [43, 12], [17, 37], [43, 37], [17, 62], [43, 62]],
    7: [[30, 10], [17, 28], [43, 28], [17, 46], [43, 46], [17, 64], [43, 64]],
    8: [[17, 10], [43, 10], [17, 28], [43, 28], [17, 46], [43, 46], [17, 64], [43, 64]],
    9: [[13, 12], [30, 12], [47, 12], [13, 37], [30, 37], [47, 37], [13, 62], [30, 62], [47, 62]]
};

function get_pin_color(tile, index) {
    if (tile.is_red) {
        return tile_colors.red;
    }

    if (
        tile.number === 3 &&
        index === 1
    ) {
        return tile_colors.red;
    }

    if (
        tile.number === 5 &&
        index === 2
    ) {
        return tile_colors.red;
    }

    if (
        tile.number === 7 &&
        index < 3
    ) {
        return tile_colors.red;
    }

    if (
        tile.number === 9 &&
        index >= 3 &&
        index <= 5
    ) {
        return tile_colors.red;
    }

    return tile_colors.blue;
}

function get_sou_color(tile, index) {
    if (tile.is_red) {
        return tile_colors.red;
    }

    if (
        tile.number === 5 &&
        index === 2
    ) {
        return tile_colors.red;
    }

    if (
        tile.number === 7 &&
        index === 0
    ) {
        return tile_colors.red;
    }

    if (
        tile.number === 9 &&
        index >= 3 &&
        index <= 5
    ) {
        return tile_colors.red;
    }

    return tile_colors.green;
}

function ManFace({ tile }) {
    const number_color = tile.is_red
        ? tile_colors.red
        : tile_colors.black;

    return (
        <g
            textAnchor="middle"
            fontWeight="700"
        >
            <text
                x="30"
                y="31"
                fontSize="29"
                fill={number_color}
            >
                {number_characters[tile.number]}
            </text>

            <text
                x="30"
                y="64"
                fontSize="31"
                fill={tile_colors.red}
            >
                萬
            </text>
        </g>
    );
}

function PinSymbol({
    x,
    y,
    radius,
    color
}) {
    return (
        <g transform={`translate(${x} ${y})`}>
            <circle
                r={radius}
                fill={color}
            />

            <circle
                r={radius * 0.72}
                fill="none"
                stroke="#f9f7ed"
                strokeWidth={radius * 0.13}
            />

            <circle
                r={radius * 0.42}
                fill="none"
                stroke="#f9f7ed"
                strokeWidth={radius * 0.11}
            />

            <circle
                r={radius * 0.17}
                fill="#f9f7ed"
            />
        </g>
    );
}

function PinFace({ tile }) {
    if (tile.number === 1) {
        return (
            <g>
                <circle
                    cx="30"
                    cy="37"
                    r="24"
                    fill={tile_colors.blue}
                />

                <circle
                    cx="30"
                    cy="37"
                    r="20"
                    fill="none"
                    stroke="#f9f7ed"
                    strokeWidth="2"
                />

                <circle
                    cx="30"
                    cy="37"
                    r="15"
                    fill="none"
                    stroke="#f9f7ed"
                    strokeWidth="1.5"
                />

                <circle
                    cx="30"
                    cy="37"
                    r="10"
                    fill={tile_colors.red}
                />

                <circle
                    cx="30"
                    cy="37"
                    r="6"
                    fill="none"
                    stroke="#f9f7ed"
                    strokeWidth="1.5"
                />

                <circle
                    cx="30"
                    cy="37"
                    r="2"
                    fill="#f9f7ed"
                />
            </g>
        );
    }

    const radius =
        tile.number <= 3
            ? 11
            : tile.number <= 6
                ? 9.5
                : 7.2;

    const positions =
        pin_positions[tile.number] || [];

    return (
        <g>
            {positions.map(([x, y], index) => (
                <PinSymbol
                    key={index}
                    x={x}
                    y={y}
                    radius={radius}
                    color={get_pin_color(tile, index)}
                />
            ))}
        </g>
    );
}

// member_1sack_skin
const member_1sack_images = import.meta.glob([
    "../assets/images/skins/*/tile_1sack_*.png",
    "../assets/images/skin/*/tile_1sack_*.png"
], {
    eager: true,
    query: "?url",
    import: "default"
});

function MemberBirdFace() {
    use_1sack_revision();
    const [failed_source, set_failed_source] = use_1sack_state(null);
    const skin = get_1sack_skins().tile_back;
    const image_path = String(skin?.image_path || "").replace(/\\/g, "/");
    const member = image_path.match(/(?:^|\/)(?:skins|skin)\/([^/]+)\/[^/]+$/)?.[1]
        || String(skin?.id || "").match(/^tile_back_(.+)$/)?.[1];
    const source = skin && !skin.is_default && member && member !== "default"
        ? member_1sack_images[`../assets/images/skins/${member}/tile_1sack_${member}.png`]
            || member_1sack_images[`../assets/images/skin/${member}/tile_1sack_${member}.png`]
        : null;

    if (!source || failed_source === source) {
        return <BirdFace />;
    }

    return (
        <image
            href={source}
            x="2"
            y="2"
            width="56"
            height="70"
            preserveAspectRatio="xMidYMid meet"
            onError={() => set_failed_source(source)}
        />
    );
}

function BirdFace() {
    return (
        <g>
            <path
                d="M27 45 C10 40 8 23 13 12 C19 27 26 28 31 34 Z"
                fill={tile_colors.green}
            />

            <path
                d="M29 45 C46 39 52 23 47 10 C40 26 34 29 28 35 Z"
                fill={tile_colors.green}
            />

            <path
                d="M25 30 C19 39 21 52 31 56 C42 49 41 36 34 30 Z"
                fill={tile_colors.green}
            />

            <path
                d="M27 48 L17 66 L30 58 L43 66 L34 48 Z"
                fill={tile_colors.green}
            />

            <path
                d="M29 33 C25 41 27 48 32 50 C36 43 36 37 33 33 Z"
                fill={tile_colors.blue}
            />

            <circle
                cx="32"
                cy="25"
                r="8"
                fill={tile_colors.green}
            />

            <path
                d="M36 18 L41 10 L33 15 Z"
                fill={tile_colors.red}
            />

            <path
                d="M39 24 L49 28 L39 31 Z"
                fill={tile_colors.red}
            />

            <circle
                cx="35"
                cy="23"
                r="1.8"
                fill="#f9f7ed"
            />

            <path
                d="M25 56 L23 63 M34 56 L36 63"
                stroke={tile_colors.red}
                strokeWidth="2"
                strokeLinecap="round"
            />
        </g>
    );
}

function BambooSymbol({
    x,
    y,
    color,
    height
}) {
    return (
        <g
            transform={`translate(${x} ${y})`}
            fill={color}
        >
            <rect
                x="-2.5"
                y={-height / 2}
                width="5"
                height={height}
                rx="2"
            />

            <rect
                x="-5"
                y={-height / 2 + 2}
                width="10"
                height="3.5"
                rx="1.5"
            />

            <rect
                x="-5"
                y="-1.75"
                width="10"
                height="3.5"
                rx="1.5"
            />

            <rect
                x="-5"
                y={height / 2 - 5.5}
                width="10"
                height="3.5"
                rx="1.5"
            />
        </g>
    );
}

function SouFace({ tile }) {
    if (tile.number === 1) {
        return <MemberBirdFace />;
    }

    const positions =
        sou_positions[tile.number] || [];

    const height =
        tile.number <= 4
            ? 27
            : tile.number <= 6
                ? 21
                : 15;

    return (
        <g>
            {positions.map(([x, y], index) => (
                <BambooSymbol
                    key={index}
                    x={x}
                    y={y}
                    height={height}
                    color={get_sou_color(tile, index)}
                />
            ))}
        </g>
    );
}

function HonorFace({ tile }) {
    if (tile.type === "white") {
        return null;
    }

    const color =
        tile.type === "green"
            ? tile_colors.green
            : tile.type === "red"
                ? tile_colors.red
                : tile_colors.black;

    return (
        <text
            x="30"
            y="39"
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="45"
            fontWeight="700"
            fill={color}
        >
            {honor_characters[tile.type]}
        </text>
    );
}

function TileFace({ tile }) {
    return (
        <svg
            className="mahjong_tile_face"
            viewBox="0 0 60 74"
            aria-hidden="true"
        >
            {tile.type === "man" && (
                <ManFace tile={tile} />
            )}

            {tile.type === "pin" && (
                <PinFace tile={tile} />
            )}

            {tile.type === "sou" && (
                <SouFace tile={tile} />
            )}

            {Object.hasOwn(
                honor_characters,
                tile.type
            ) && (
                <HonorFace tile={tile} />
            )}
        </svg>
    );
}

export default function MahjongTile({
    tile = null,
    is_back = false,
    is_dora = false,
    is_drawn = false,
    is_selected = false,
    is_call_candidate = false,
    is_danger = false,
    is_disabled = false,
    size = "normal",
    on_click
}) {
    const is_hidden =
        is_back || !tile;

    const class_name = [
        "mahjong_tile",
        `mahjong_tile_${size}`,
        is_hidden ? "is_back" : "is_front",
        is_drawn ? "is_drawn" : "",
        is_selected ? "is_selected" : "",
        is_call_candidate ? "is_call_candidate" : "",
        !is_hidden && is_dora ? "is_dora" : "",
        !is_hidden && tile.is_red ? "is_red" : "",
        on_click ? "is_interactive" : ""
    ].filter(Boolean).join(" ");

    const tile_name = is_hidden
        ? "뒤집힌 패"
        : `${get_tile_name(tile)}${is_dora ? " · 도라" : ""}${is_danger ? " · 위험패 주의" : ""}`;

    const content = !is_hidden && (
        <>
            {is_danger && <span className="mahjong_tile_danger" aria-hidden="true">!</span>}
            <TileFace tile={tile} />
            <span className="mahjong_tile_label" aria-hidden="true">
                {tile.number || ({ east: "E", south: "S", west: "W", north: "N", white: "Wh", green: "G", red: "R" })[tile.type]}
            </span>
        </>
    );

    if (on_click) {
        return (
            <UiButton ui_kind="surface"
                type="button"
                className={class_name}
                disabled={is_disabled}
                aria-label={tile_name}
                data-tile-kind={is_hidden ? undefined : `${tile.type}_${tile.number ?? ""}`}
                aria-pressed={is_selected}
                onClick={() => {
                    on_click(tile);
                }}
            >
                {content}
            </UiButton>
        );
    }

    return (
        <div
            className={class_name}
            role="img"
            data-tile-kind={is_hidden ? undefined : `${tile.type}_${tile.number ?? ""}`}
            aria-label={tile_name}
        >
            {content}
        </div>
    );
}