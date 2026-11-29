import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import socket from "../services/socket";
import "../styles/components/_online_match.scss";

function request(event, payload = {}) {
    return new Promise((resolve, reject) => {
        socket.timeout(8000).emit(event, payload, (error, result) => {
            if (error || !result?.success) reject(new Error(result?.code || "서버 응답 지연"));
            else resolve(result);
        });
    });
}

export default function OnlineMatch({ on_close }) {
    const navigate = useNavigate();
    const dialog = useRef(null);
    const [mode, set_mode] = useState("tonpuu");
    const [waiting, set_waiting] = useState(false);
    const [busy, set_busy] = useState(false);
    const [count, set_count] = useState(0);
    const [elapsed, set_elapsed] = useState(0);
    const [error, set_error] = useState("");
    const [matched_room, set_matched_room] = useState(null);
    const [countdown, set_countdown] = useState(3);
    const matched_ref = useRef(null);
    function enter(result) {
        if (!result.room) return false;
        if (!matched_ref.current) {
            matched_ref.current = result.room.room_id;
            set_matched_room(result.room.room_id);
            set_waiting(false);
            set_error("");
        }
        return true;
    }
    useEffect(() => {
        const element = dialog.current;
        element.showModal();
        return () => element.close();
    }, []);
    useEffect(() => {
        if (!waiting) return;
        let active = true;
        let pending = false;
        const start = Date.now();
        async function poll() {
            if (pending || !socket.connected) return;
            pending = true;
            try {
                const result = await request("online_status");
                if (!active || enter(result)) return;
                set_count(result.count);
                if (!result.count) {
                    set_waiting(false);
                    set_error("매칭이 종료되었습니다. 다시 시작해주세요.");
                }
            } catch (failure) {
                if (active) set_error(failure.message);
            } finally {
                pending = false;
            }
        }
        const timer = window.setInterval(() => {
            set_elapsed(Math.floor((Date.now() - start) / 1000));
            poll();
        }, 1000);
        poll();
        return () => { active = false; window.clearInterval(timer); };
    }, [waiting]);
    useEffect(() => {
        if (!matched_room) return;
        const deadline = Date.now() + 3000;
        const timer = window.setInterval(() => {
            const remaining = Math.ceil((deadline - Date.now()) / 1000);
            if (remaining <= 0) {
                window.clearInterval(timer);
                navigate(`/game/${matched_room}`, { replace: true });
            } else {
                set_countdown(remaining);
            }
        }, 100);
        return () => window.clearInterval(timer);
    }, [matched_room, navigate]);
    async function join() {
        set_busy(true);
        set_error("");
        try {
            const result = await request("online_join", {
                game_mode: mode,
                leave_waiting_room: true
            });
            if (!enter(result)) {
                set_count(result.count);
                set_elapsed(0);
                set_waiting(true);
            }
        } catch (failure) {
            const messages = {
                ACTIVE_MATCH_IN_ROOM: "진행 중인 대국이 있습니다. 기존 대국을 종료한 후 다시 시도해주세요.",
                ALREADY_IN_ROOM: "기존 대국방에 연결되어 있습니다. 방에서 나간 후 다시 시도해주세요.",
                UNREADY_IN_ROOM: "대국방 준비 상태를 확인할 수 없습니다. 다시 접속해주세요.",
                REWARD_PENDING: "이전 대국의 보상을 처리하고 있습니다. 잠시 후 다시 시도해주세요."
            };
            if (failure.message.startsWith("ONLINE_PENALTY:")) {
                const seconds = Number(failure.message.split(":")[1]);
                set_error(`탈주 패널티: ${Math.floor(seconds / 60)}분 ${seconds % 60}초 후 매칭할 수 있습니다.`);
            } else {
                set_error(messages[failure.message] || failure.message);
            }
        } finally {
            set_busy(false);
        }
    }
    async function cancel() {
        if (busy || matched_ref.current) return;
        set_busy(true);
        try {
            if (!enter(await request("online_cancel"))) on_close();
        } catch (failure) {
            set_error(failure.message);
        } finally {
            set_busy(false);
        }
    }
    return (
        <dialog ref={dialog} className="online_match_panel" onCancel={(event) => { event.preventDefault(); cancel(); }}>
            {matched_room ? (
                <section className="online_match_complete" role="status">
                    <div className="online_complete_orbit" aria-hidden="true"><span>東</span></div>
                    <small>✦ PASTEL MAHJONG</small>
                    <h2>매칭 완료되었습니다!</h2>
                    <p>대국 준비 중</p>
                    <strong key={countdown} className="online_complete_number">{countdown}</strong>
                    <div className="online_complete_progress" aria-hidden="true" />
                </section>
            ) : (<>
            <small className="online_match_eyebrow">✦ PASTEL MAHJONG / ONLINE</small>
            <h2>{waiting ? "상대방을 찾고 있습니다" : "온라인 대국"}</h2>
            <div className="online_match_modes">
                <button disabled={waiting || busy} aria-pressed={mode === "tonpuu"} onClick={() => set_mode("tonpuu")}>동풍전</button>
                <button disabled={waiting || busy} aria-pressed={mode === "hanchan"} onClick={() => set_mode("hanchan")}>반장전</button>
            </div>
            {waiting && <><div className="online_match_slots">{[0, 1, 2, 3].map((index) => <span key={index} className={index < count ? "is_ready" : ""}>{index < count ? "✓" : "···"}</span>)}</div><strong role="status">{count} / 4명</strong><p>대기 시간 {Math.floor(elapsed / 60)}분 {elapsed % 60}초</p></>}
            {error && <p role="alert">{error}</p>}
            <div className="online_match_hint">실제 플레이어 4명이 모이면 자동으로 시작됩니다.</div>
            <div className="online_match_modes online_match_actions">
                {!waiting && <button disabled={busy} onClick={join}>매칭 시작</button>}
                <button disabled={busy} onClick={cancel}>{waiting ? "매칭 취소" : "닫기"}</button>
            </div>
            </>)}
        </dialog>
    );
}
