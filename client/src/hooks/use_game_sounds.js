import { get_riichi_presentation } from "../services/game_riichi";
import { useEffect, useRef } from "react";
import { get_settings } from "../services/settings";
import { choose_declaration_voice } from "../services/declaration_voice";

const assets = import.meta.glob("../assets/sounds/*.{mp3,wav}", {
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
    double_riichi: ["mahjong_double_riichi", "mahjong_riichi"],
    ron: ["mahjong_ron"],
    tsumo: ["mahjong_tsumo"],
    discard: ["mahjong_discard", "mahjong_tile_drop"],
    my_turn: ["mahjong_my_turn"]
};

function resolve_sound(names = []) {
    for (const name of names) {
        const url = assets[`../assets/sounds/${name}.mp3`] || assets[`../assets/sounds/${name}.wav`];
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
        win_declared: false,
        local_turns: new Set(),
        audio: new Set(),
        heartbeat: null
    });
    const current = state.current;
    const can_play = useRef(!document.hidden && document.hasFocus());
    const active = game.status === "playing" && !game.round_loading;
    const heartbeat_needed = active && game.players.some((player) => player.is_riichi);
    const heartbeat_ref = useRef(heartbeat_needed);
    heartbeat_ref.current = heartbeat_needed;

    function play(names, loop = false, declaration = null) {
        const settings = get_settings();
        const fallback = Array.isArray(names) ? resolve_sound(names) : resolve_sound([names]);
        const voice = declaration ? choose_declaration_voice(declaration, (name) => (
            assets[`../assets/sounds/${name}.wav`] || assets[`../assets/sounds/${name}.mp3`]
        )) : null;
        const url = voice ?? fallback;

        if (!can_play.current || document.hidden || !document.hasFocus() || !url || !settings.sfx_enabled || !settings.sfx_volume) {
            return null;
        }

        const audio = new Audio(url);
        audio.volume = settings.sfx_volume / 100;
        audio.loop = loop;
        current.audio.add(audio);
        audio.addEventListener("ended", () => current.audio.delete(audio), { once: true });
        audio.play().then(() => {
            if (!can_play.current || document.hidden || !document.hasFocus() || !current.audio.has(audio)) {
                audio.pause();
            }
        }).catch(() => {
            current.audio.delete(audio);
            if (current.heartbeat === audio) {
                current.heartbeat = null;
            }
        });

        return audio;
    }

    function stop_sounds() {
        for (const audio of current.audio) {
            audio.pause();
        }
        current.audio.clear();
        current.heartbeat = null;
    }

    function sync_heartbeat() {
        window.dispatchEvent(new CustomEvent("mahjong_riichi_bgm", { detail: can_play.current && !document.hidden && document.hasFocus() && heartbeat_ref.current }));
    }

    useEffect(() => {
        function update() {
            const settings = get_settings();

            for (const audio of current.audio) {
                audio.volume = settings.sfx_volume / 100;

                if (!settings.sfx_enabled || settings.sfx_volume <= 0) {
                    audio.pause();
                    current.audio.delete(audio);
                }
            }

            sync_heartbeat();
        }

        function pause_for_background() {
            can_play.current = false;
            stop_sounds();
            sync_heartbeat();
        }

        function sync_foreground() {
            if (document.hidden || !document.hasFocus()) {
                pause_for_background();
                return;
            }
            can_play.current = true;
            sync_heartbeat();
        }

        function test_overlap() {
            if (!is_declaration_test) return;
            play(sound_files.riichi);
            play(sound_files.double_riichi);
        }
        window.addEventListener("mahjong_dev_riichi_overlap", test_overlap);
        window.addEventListener("mahjong_settings_changed", update);
        document.addEventListener("visibilitychange", sync_foreground);
        window.addEventListener("focus", sync_foreground);
        window.addEventListener("blur", pause_for_background);
        window.addEventListener("pagehide", pause_for_background);
        window.addEventListener("pageshow", sync_foreground);
        window.addEventListener("pointerdown", sync_foreground);
        sync_foreground();

        return () => {
            window.removeEventListener("mahjong_dev_riichi_overlap", test_overlap);
            window.removeEventListener("mahjong_settings_changed", update);
            document.removeEventListener("visibilitychange", sync_foreground);
            window.removeEventListener("focus", sync_foreground);
            window.removeEventListener("blur", pause_for_background);
            window.removeEventListener("pagehide", pause_for_background);
            window.removeEventListener("pageshow", sync_foreground);
            window.removeEventListener("pointerdown", sync_foreground);
            pause_for_background();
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
            current.win_declared = false;
            current.local_turns.clear();
            stop_sounds();
        }

        current.initialized = true;

        const action = game.last_action;
        const result_type = game.status === "round_end" ? game.round_result?.type : null;
        const raw_type = result_type || action?.type;
        const is_win = raw_type === "ron" || raw_type === "tsumo";
        if (is_win || current.win_declared) {
            // A declaration action and its settlement snapshot are the same win,
            // even if the actor or turn in last_action changes between them.
            if (is_win && !current.win_declared) {
                current.win_declared = true;
                if (!first && !new_round) {
                    // Prevent the discard/call (or a previous fixture) from mixing with the win cue.
                    stop_sounds();
                    play(sound_files[raw_type], false, raw_type);
                }
            }
            sync_heartbeat();
            return;
        }

        const local_turn = active && !is_declaration_test && game.turn_phase === "discard" &&
            local_player?.id != null && game.players[game.current_player_index]?.id === local_player.id
            ? `${game.turn_number}:${local_player.id}`
            : null;
        if (local_turn !== null && !current.local_turns.has(local_turn)) {
            current.local_turns.add(local_turn);
            play(sound_files.my_turn);
        }

        const type = raw_type === "riichi" && (game.pending_riichi?.is_double_riichi || game.players[action_index]?.is_double_riichi)
            ? "double_riichi"
            : raw_type;
        const sound = sound_files[type];
        const played_meld = new Set();
        const meld_family = (value) => ["kan", "ankan", "kakan", "daiminkan"].includes(value) ? "kan" : value;

        const riichi = get_riichi_presentation(game, action_index);
        if (riichi && !current.riichi_played.has(riichi.player_index)) {
            current.riichi_played.add(riichi.player_index);
            if (!first && !new_round) play(sound_files[riichi.type], false, riichi.type);
        }
        if (sound && !["riichi", "double_riichi"].includes(type)) {
            const key = [type, action?.turn_number ?? game.turn_number, action_index].join(":");
            if (!current.seen.has(key)) {
                current.seen.add(key);
                if (!first && !new_round) {
                    play(sound, false, type);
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
                        play(sound_files[meld_type], false, meld_type);
                    }
                }
            }

            current.melds.set(id, next);

            if (player.is_riichi && !current.riichi.has(id)) {
                current.riichi.add(id);

                if (!first && !new_round && active && !current.riichi_played.has(id)) {
                    current.riichi_played.add(id);
                    const declaration = player.is_double_riichi ? "double_riichi" : "riichi";
                    play(sound_files[declaration], false, declaration);
                }
            }
        }

        sync_heartbeat();
    }, [game, deal_key, action_index, active, heartbeat_needed]);
}
