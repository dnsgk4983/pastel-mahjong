const { get_tile_index, create_tile_counts } = require("../rules/hand");
const { get_riichi_candidates } = require("../rules/riichi");

function hand_value(tiles) {
    const counts = create_tile_counts(tiles);
    let value = 0;
    for (let index = 0; index < 34; index++) {
        const count = counts[index];
        value += Math.min(count, 3) * (count >= 3 ? 4 : count === 2 ? 3 : 0);
        if (index < 27) {
            if (index % 9 < 8) {
                value += Math.min(count, counts[index + 1]) * 3;
            }
            if (index % 9 < 7) {
                value += Math.min(count, counts[index + 2]) * 2;
                value += Math.min(count, counts[index + 1], counts[index + 2]) * 8;
            }
        }
    }
    return value + tiles.filter(function(tile) {
        return tile.is_red;
    }).length * 3;
}

function choose_discard(game, player) {
    const tiles = [player.drawn_tile, ...player.hand].filter(Boolean);
    const legal = tiles.filter(function(tile) {
        return (!player.is_riichi || tile.id === player.drawn_tile?.id) &&
            !(player.forbidden_discard_indices ?? []).includes(get_tile_index(tile));
    });
    const riichi = get_riichi_candidates(game, player.id).filter(function(candidate) {
        return legal.some(function(tile) {
            return tile.id === candidate.tile_id;
        });
    });
    if (riichi.length) {
        riichi.sort(function(a, b) {
            return b.waiting_tiles.length - a.waiting_tiles.length;
        });
        return { type: "riichi", tile_id: riichi[0].tile_id };
    }
    let best = null;
    let best_value = -Infinity;
    for (const tile of legal) {
        const value = hand_value(tiles.filter(function(item) {
            return item.id !== tile.id;
        }));
        if (value > best_value) {
            best = tile;
            best_value = value;
        }
    }
    if (!best) {
        throw new Error("NO_LEGAL_DISCARD");
    }
    return { type: "discard", tile_id: best.id };
}

module.exports = { choose_discard };
