import { Server, Socket } from 'socket.io';

// Track which socket IDs are in each call room
const rooms = new Map<string, Set<string>>();

// Track pending (unanswered) call-requests so we can notify the callee if
// the caller disconnects before the call is answered.
const pendingCalls = new Map<string, { dashboardRoom: string; roomId: string }>();

export function initSocket(io: Server) {
  io.on('connection', (socket: Socket) => {

    // ── Room joining ──────────────────────────────────────────────────────────
    socket.on('join-room', (roomId: string) => {
      socket.join(roomId);

      if (!rooms.has(roomId)) rooms.set(roomId, new Set());
      const room = rooms.get(roomId)!;

      if (room.size > 0) {
        socket.to(roomId).emit('peer-joined');
      }

      room.add(socket.id);
    });

    // ── Dashboard presence ────────────────────────────────────────────────────
    socket.on('join-dashboard', (username: string) => {
      socket.join(`dashboard:${username}`);
    });

    // ── Call signaling ────────────────────────────────────────────────────────
    socket.on('call-request', (data: {
      roomId: string;
      username: string;
      callerName: string;
      callerEmail?: string;
    }) => {
      const dashboardRoom = `dashboard:${data.username}`;
      io.to(dashboardRoom).emit('incoming-call', {
        roomId:      data.roomId,
        callerName:  data.callerName,
        callerEmail: data.callerEmail,
      });
      // Remember so we can cancel if the caller disconnects
      pendingCalls.set(socket.id, { dashboardRoom, roomId: data.roomId });
    });

    // Use socket.to (not io.to) so the sender doesn't receive their own event
    socket.on('call-accepted', (roomId: string) => {
      socket.to(roomId).emit('call-accepted');
      // Call is no longer pending — remove so disconnect doesn't cancel it
      pendingCalls.delete(socket.id);
    });

    socket.on('call-declined', (roomId: string) => {
      socket.to(roomId).emit('call-declined');
      pendingCalls.delete(socket.id);
    });

    socket.on('end-call', (roomId: string) => {
      socket.to(roomId).emit('call-ended');
    });

    // ── WebRTC signaling relay ────────────────────────────────────────────────
    socket.on('webrtc-offer', (data: { roomId: string; offer: unknown }) => {
      socket.to(data.roomId).emit('webrtc-offer', data.offer);
    });

    socket.on('webrtc-answer', (data: { roomId: string; answer: unknown }) => {
      socket.to(data.roomId).emit('webrtc-answer', data.answer);
    });

    socket.on('ice-candidate', (data: { roomId: string; candidate: unknown }) => {
      socket.to(data.roomId).emit('ice-candidate', data.candidate);
    });

    // ── Cleanup on disconnect ─────────────────────────────────────────────────
    socket.on('disconnect', () => {
      // If caller disconnects before the call is answered, tell the callee
      const pending = pendingCalls.get(socket.id);
      if (pending) {
        socket.to(pending.dashboardRoom).emit('call-cancelled', pending.roomId);
        pendingCalls.delete(socket.id);
      }

      // Notify in-call peers that the other side disconnected
      rooms.forEach((members, roomId) => {
        if (members.has(socket.id)) {
          members.delete(socket.id);
          if (members.size === 0) rooms.delete(roomId);
          socket.to(roomId).emit('call-ended');
        }
      });
    });
  });
}
