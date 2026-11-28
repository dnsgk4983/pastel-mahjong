import {
    io
} from "socket.io-client";

const server_url =
    import.meta.env.VITE_SERVER_URL ||
    "http://localhost:3000";

export const socket = io(server_url, {
    autoConnect: false,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    timeout: 10000
});

export function connect_socket() {
    if (!socket.connected) {
        socket.connect();
    }

    return socket;
}

export function disconnect_socket() {
    socket.disconnect();
}

export function is_socket_connected() {
    return socket.connected;
}

export default socket;