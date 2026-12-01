import ToastHost from "./components/toast_host";
import { refresh_skins, use_skin_revision } from "./services/skins";
import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { get_player, subscribe_auth, restore_auth, get_token } from "./services/auth";
import { Routes, Route, Navigate } from "react-router-dom";

import Announcements from "./components/announcements";
import OnlineMatch from "./components/online_match";
import LobbyBgm from "./components/lobby_bgm";
import Entry from "./pages/entry";

const Gacha = lazy(() => import("./pages/gacha"));
const Collection = lazy(() => import("./pages/collection"));
const Settings = lazy(() => import("./pages/settings"));
const Mypage = lazy(() => import("./pages/mypage"));
const Lobby = lazy(() => import("./pages/lobby"));
const Room = lazy(() => import("./pages/room"));
import Game from "./pages/game";

export default function App() {
    const player = useSyncExternalStore(subscribe_auth, get_player);
    use_skin_revision();
    const online_cancel_ref = useRef(null);
    const [online_open, set_online_open] = useState(false);
    const [online_waiting, set_online_waiting] = useState(false);
    const [ready, set_ready] = useState(false);
    const [error, set_error] = useState("");

    useEffect(() => {
        restore_auth().catch((error) => {
            if (get_token()) {
                set_error(error.message);
            }
        }).finally(() => set_ready(true));
    }, []);

    useEffect(() => {
        if (player && !player.must_change_password) {
            refresh_skins().catch(() => {});
        }
    }, [player?.id, player?.must_change_password]);

    useEffect(() => {
        set_online_open(false);
        set_online_waiting(false);
    }, [player?.id]);

    const pending = !ready || Boolean(error);
    const loading_screen = <Entry loading={!ready} error={error} />;
    const protect = (element) => pending ? loading_screen : player && !player.must_change_password ? element : <Navigate to="/" replace />;
    const entry = pending ? loading_screen : player && !player.must_change_password ? <Navigate to="/lobby" replace /> : <Entry />;
    return (
        <main className="app">
            <ToastHost />
            <Announcements />
            <LobbyBgm enabled={!pending && Boolean(player) && !player.must_change_password} />
            <Suspense fallback={<Entry loading={true} error="" />}>
                <Routes>
                    <Route path="/" element={<Entry loading={!ready} error={error} />} />
                    <Route path="/login" element={entry} />
                    <Route path="/register" element={entry} />
                    <Route path="/gacha" element={protect(<Gacha />)} />
                    <Route path="/collection" element={protect(<Collection />)} />
                    <Route path="/settings" element={protect(<Settings />)} />
                    <Route path="/mypage" element={protect(<Mypage />)} />
                    <Route path="/lobby" element={protect(<Lobby on_online_open={() => set_online_open(true)} online_waiting={online_waiting} on_cancel_waiting={() => online_cancel_ref.current?.()} />)} />
                    <Route path="/room/:room_id" element={protect(<Room />)} />
                    <Route path="/game/:room_id" element={protect(<Game />)} />
                    <Route path="*" element={pending ? loading_screen : <Navigate to="/" replace />} />
                </Routes>
            </Suspense>
            {!pending && player && !player.must_change_password && (online_open || online_waiting) && (
                <OnlineMatch cancel_ref={online_cancel_ref} key={player.id} visible={online_open} on_expand={() => set_online_open(true)} on_minimize={() => set_online_open(false)} on_waiting={set_online_waiting} on_close={() => { set_online_open(false); set_online_waiting(false); }} />
            )}
        </main>
    );
}
