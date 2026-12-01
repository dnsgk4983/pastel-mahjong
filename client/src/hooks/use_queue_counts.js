import { useEffect, useState } from "react";
import socket from "../services/socket";

export default function use_queue_counts() {
    const [counts, set_counts] = useState(null);
    useEffect(() => {
        let active = true;
        function update(value) {
            if (active && socket.connected && ["tonpuu", "hanchan"].every((mode) => Number.isInteger(value?.[mode]) && value[mode] >= 0)) {
                set_counts(value);
            }
        }
        function refresh() {
            socket.timeout(5000).emit("online_queue_counts_get", (error, value) => {
                if (!error) update(value);
            });
        }
        function clear() {
            set_counts(null);
        }
        socket.on("online_queue_counts", update);
        socket.on("connect", refresh);
        socket.on("disconnect", clear);
        if (socket.connected) refresh();
        return () => {
            active = false;
            socket.off("online_queue_counts", update);
            socket.off("connect", refresh);
            socket.off("disconnect", clear);
        };
    }, []);
    return counts;
}
