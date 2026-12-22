import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '@aether/shared';

export type TypedSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export function createAetherSocket(): TypedSocket {
  const serverUrl = import.meta.env.VITE_SERVER_URL || undefined;
  return io(serverUrl, {
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 600,
  });
}
