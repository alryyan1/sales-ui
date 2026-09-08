// src/lib/realtimeSocket.ts
import { io, Socket } from "socket.io-client";
import { realtimeUrl } from "@/constants";

let socket: Socket | null = null;

/**
 * Lazily creates a single shared Socket.IO connection to the standalone realtime relay
 * server (see sales-api/realtime-server). Returns null — a safe no-op for callers — when
 * VITE_REALTIME_PORT isn't configured, so the feature is simply off until that server is
 * set up and running.
 */
export function getRealtimeSocket(): Socket | null {
  if (!realtimeUrl) return null;
  if (!socket) {
    socket = io(realtimeUrl, { transports: ["websocket", "polling"] });
  }
  return socket;
}
