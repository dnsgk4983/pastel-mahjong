import socket from "./socket";
import { get_token } from "./auth";

export async function get_mode_statistics() {
    const token = get_token();
    if (!token) throw new Error("로그인이 필요합니다.");
    socket.auth = { token };
    if (!socket.connected) {
        await new Promise((resolve, reject) => {
            const cleanup = () => {
                clearTimeout(timer);
                socket.off("connect", connected);
                socket.off("connect_error", failed);
            };
            const connected = () => {
                cleanup();
                resolve();
            };
            const failed = () => {
                cleanup();
                reject(new Error("서버 연결 실패"));
            };
            const timer = setTimeout(failed, 10000);
            socket.once("connect", connected);
            socket.once("connect_error", failed);
            socket.connect();
        });
    }
    return new Promise((resolve, reject) => {
        socket.timeout(10000).emit("mode_statistics", (error, result) => {
            if (error || !result?.success || token !== get_token()) {
                reject(new Error("전적을 불러오지 못했습니다."));
                return;
            }
            resolve(result);
        });
    });
}
