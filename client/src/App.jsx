import { refresh_skins, use_skin_revision } from "./services/skins";
import { useEffect, useState, useSyncExternalStore } from "react";
import { get_player, subscribe_auth, restore_auth, get_token } from "./services/auth";
import { Routes, Route, Navigate } from "react-router-dom";

import Gacha from "./pages/gacha";
import Collection from "./pages/collection";
import Entry from "./pages/entry";
import Settings from "./pages/settings";
import Mypage from "./pages/mypage";
import Lobby from "./pages/lobby";
import Room from "./pages/room";
import Game from "./pages/game";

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

    if (!ready) {
        return <main className="app" role="status">계정 확인 중...</main>;
    }
    if (error) {
        return <main className="app">{error}<button onClick={() => window.location.reload()}>재시도</button></main>;
    }
    const protect = (element) => player && !player.must_change_password ? element : <Navigate to="/" replace />;
    const entry = player && !player.must_change_password ? <Navigate to="/lobby" replace /> : <Entry />;
    return (
        <main className="app">
            <Routes>
                <Route path="/" element={<Entry />} />
                <Route path="/login" element={entry} />
                <Route path="/register" element={entry} />
                <Route path="/gacha" element={protect(<Gacha />)} />
                <Route path="/collection" element={protect(<Collection />)} />
                <Route path="/settings" element={protect(<Settings />)} />
                <Route path="/mypage" element={protect(<Mypage />)} />
                <Route path="/lobby" element={protect(<Lobby />)} />
                <Route path="/room/:room_id" element={protect(<Room />)} />
                <Route path="/game/:room_id" element={protect(<Game />)} />
                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </main>
    );
}