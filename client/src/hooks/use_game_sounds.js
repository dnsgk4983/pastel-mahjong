import { useEffect, useRef } from "react";
import { get_settings } from "../services/settings";

const assets = import.meta.glob("../assets/sounds/*.mp3", {
    eager: true,
    query: "?url",
    import: "default"
});

const sound_files = {
    chi: ["mahjong_chi_audible", "mahjong_chi"],
    pon: ["mahjong_pon"],
    daiminkan: ["mahjong_kan"],
    ankan: ["mahjong_kan"],
    kakan: ["mahjong_kan"],
    kan: ["mahjong_kan"],
    riichi: ["mahjong_riichi"],
    double_riichi: ["mahjong_double_riichi"],
    ron: ["mahjong_ron"],
    tsumo: ["mahjong_tsumo"],
    discard: ["mahjong_discard", "mahjong_tile_drop"]
};

function resolve_sound(names = []) {
    for (const name of names) {
        const url = assets[`../assets/sounds/${name}.mp3`];
        if (url) {
            return url;
        }
    }

    return null;
}

export default function use_game_sounds(game, deal_key, local_player, action_index, is_declaration_test = false) {
    const state = useRef({
        round: null,
        seen: new Set(),
        riichi: new Set(),
        riichi_played: new Set(),
        melds: new Map(),
        initialized: false,
        audio: new Set(),
        heartbeat: null
    });
    const current = state.current;
    const active = game.status === "playing" && !game.round_loading;
    const heartbeat_needed = active && Boolean(local_player?.is_riichi);
    const heartbeat_ref = useRef(heartbeat_needed);
    heartbeat_ref.current = heartbeat_needed;

    function play(names, loop = false) {
        const settings = get_settings();
        const url = Array.isArray(names) ? resolve_sound(names) : resolve_sound([names]);

        if (!url || !settings.sfx_enabled || !settings.sfx_volume) {
            return null;
        }

        const audio = new Audio(url);
        audio.volume = settings.sfx_volume / 100;
        audio.loop = loop;
        current.audio.add(audio);
        audio.addEventListener("ended", () => current.audio.delete(audio), { once: true });
        audio.play().catch(() => {
            current.audio.delete(audio);
            if (current.heartbeat === audio) {
                current.heartbeat = null;
            }
        });

        return audio;
    }

    function stop_heartbeat() {
        if (current.heartbeat) {
            current.heartbeat.pause();
            current.audio.delete(current.heartbeat);
            current.heartbeat = null;
        }
    }

    function sync_heartbeat() {
        const settings = get_settings();

        if (!heartbeat_ref.current || !settings.sfx_enabled || !settings.sfx_volume) {
            stop_heartbeat();
            return;
        }

        if (!current.heartbeat) {
            current.heartbeat = play(["riichi_silent_heartbeat", "riichi_heartbeat"], true);
        }
    }

    useEffect(() => {
        function update() {
            const settings = get_settings();

            for (const audio of current.audio) {
                audio.volume = settings.sfx_volume / 100;

                if (!settings.sfx_enabled) {
                    audio.pause();
                    current.audio.delete(audio);
                }
            }

            sync_heartbeat();
        }

        function test_overlap() {
            if (!is_declaration_test) return;
            play(sound_files.riichi);
            play(sound_files.double_riichi);
        }
        window.addEventListener("mahjong_dev_riichi_overlap", test_overlap);
        window.addEventListener("mahjong_settings_changed", update);
        window.addEventListener("pointerdown", sync_heartbeat);

        return () => {
            window.removeEventListener("mahjong_dev_riichi_overlap", test_overlap);
            window.removeEventListener("mahjong_settings_changed", update);
            window.removeEventListener("pointerdown", sync_heartbeat);
            stop_heartbeat();

            for (const audio of current.audio) {
                audio.pause();
            }

            current.audio.clear();
        };
    }, []);

    useEffect(() => {
        const round = `${game.room_id ?? "local"}:${deal_key}`;
        const first = !current.initialized;
        const new_round = current.round !== round;

        if (new_round) {
            current.round = round;
            current.seen.clear();
            current.riichi.clear();
            current.riichi_played.clear();
            current.melds.clear();
            stop_heartbeat();
        }

        current.initialized = true;

        const action = game.last_action;
        const result_type = game.status === "round_end" ? game.round_result?.type : null;
        const raw_type = result_type || action?.type;
        const type = raw_type === "riichi" && (game.pending_riichi?.is_double_riichi || game.players[action_index]?.is_double_riichi)
            ? "double_riichi"
            : raw_type;
        const sound = sound_files[type];
        const played_meld = new Set();
        const meld_family = (value) => ["kan", "ankan", "kakan", "daiminkan"].includes(value) ? "kan" : value;

        if (sound) {
            const key = [["riichi", "double_riichi"].includes(type) ? "riichi" : type, action?.turn_number ?? game.turn_number, action_index].join(":");

            if (!current.seen.has(key)) {
                current.seen.add(key);

                if (!first && !new_round) {
                    if (["riichi", "double_riichi"].includes(type)) {
                        const id = action_index;
                        if (action_index != null && action_index >= 0 && !current.riichi_played.has(id)) {
                            current.riichi_played.add(id);
                            play(sound);
                        }
                    } else {
                        play(sound);
                    }
                    played_meld.add(`${action_index}:${meld_family(type)}`);
                }
            }
        }

        for (const [index, player] of game.players.entries()) {
            const id = index;
            const melds = player.melds ?? [];
            const previous = current.melds.get(id) ?? [];
            const next = melds.map((meld) => meld.type);

            if (!first && !new_round && active) {
                for (const [meld_index, meld_type] of next.entries()) {
                    if (previous[meld_index] !== meld_type && sound_files[meld_type] && !played_meld.has(`${index}:${meld_family(meld_type)}`) && !(meld_family(type) === meld_family(meld_type) && action_index === index)) {
                        play(sound_files[meld_type]);
                    }
                }
            }

            current.melds.set(id, next);

            if (player.is_riichi && !current.riichi.has(id)) {
                current.riichi.add(id);

                if (!first && !new_round && active && !current.riichi_played.has(id)) {
                    current.riichi_played.add(id);
                    play(player.is_double_riichi ? sound_files.double_riichi : sound_files.riichi);
                }
            }
        }

        sync_heartbeat();
    }, [game, deal_key, action_index, active, heartbeat_needed]);
}
