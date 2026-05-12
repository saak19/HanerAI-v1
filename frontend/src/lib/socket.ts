'use client';

import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket || socket.disconnected) {
    socket = io(process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001', {
      // Start with polling (always works), upgrade to WebSocket automatically.
      // Forcing 'websocket' only causes "closed before connection established"
      // when the upgrade fails during the handshake.
      transports: ['polling', 'websocket'],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });
  }
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
