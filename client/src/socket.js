import { io } from "socket.io-client";

// Unset VITE_SERVER_URL connects to the page's own origin, which Vite proxies to the API.
export const socket = io(import.meta.env.VITE_SERVER_URL || undefined, {
  autoConnect: false,
});
