import socket from "./socket";
import { get_token } from "./auth";

export async function room_request(event, payload = {}) {
    if (!socket.connected) {
        socket.auth = { token: get_token() };
        await new Promise((resolve, reject) => {
            function cleanup() {
                clearTimeout(timer);
                socket.off("connect", connected);
                socket.off("connect_error", failed);
            }
            function connected() {
                cleanup();
                resolve();
            }
            function failed(error) {
                cleanup();
                reject(error);
            }
            const timer = setTimeout(() => failed(new Error("서버 연결 시간이 초과되었습니다.")), 10000);
            socket.once("connect", connected);
            socket.once("connect_error", failed);
            socket.connect();
        });
    }
    return new Promise((resolve, reject) => {
        socket.timeout(10000).emit(event, payload, (error, result) => {
            if (error || !result?.success) {
                reject(new Error(result?.code || "서버 응답을 확인하지 못했습니다."));
                return;
            }
            resolve(result);
        });
    });
}
