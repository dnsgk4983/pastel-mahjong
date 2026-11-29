import { refresh_skins, use_skin_revision } from "./services/skins";
import { lazy, Suspense, useEffect, useState, useSyncExternalStore } from "react";
import { get_player, subscribe_auth, restore_auth, get_token } from "./services/auth";
import { Routes, Route, Navigate } from "react-router-dom";

import LobbyBgm from "./components/lobby_bgm";
import Entry from "./pages/entry";

const Gacha = lazy(() => import("./pages/gacha"));
const Collection = lazy(() => import("./pages/collection"));
const Settings = lazy(() => import("./pages/settings"));
const Mypage = lazy(() => import("./pages/mypage"));
const Lobby = lazy(() => import("./pages/lobby"));
const Room = lazy(() => import("./pages/room"));
const Game = lazy(() => import("./pages/game"));

export default function App() {
    const player = useSyncExternalStore(subscribe_auth, get_player);
    use_skin_revision();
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

    const pending = !ready || Boolean(error);
    const loading_screen = <Entry loading={!ready} error={error} />;
    const protect = (element) => pending ? loading_screen : player && !player.must_change_password ? element : <Navigate to="/" replace />;
    const entry = pending ? loading_screen : player && !player.must_change_password ? <Navigate to="/lobby" replace /> : <Entry />;
    return (
        <main className="app">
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
                    <Route path="/lobby" element={protect(<Lobby />)} />
                    <Route path="/room/:room_id" element={protect(<Room />)} />
                    <Route path="/game/:room_id" element={protect(<Game />)} />
                    <Route path="*" element={pending ? loading_screen : <Navigate to="/" replace />} />
                </Routes>
            </Suspense>
        </main>
    );
}
