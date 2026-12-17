// lib/socket.js
let _io = null;

export function setIO(io) {
  _io = io;
}

export function getIO() {
  return _io;
}

/* Broadcast to every admin */
export function emitToAdmins(event, payload) {
  if (!_io) return;
  _io.to("admins").emit(event, payload);
}

/* Target one user (block/delete enforcement) */
export function emitToUser(userId, event, payload) {
  if (!_io) return;
  _io.to(`user:${String(userId)}`).emit(event, payload);
}

/* Force a user out of every socket connection immediately */
export function disconnectUser(userId) {
  if (!_io) return;
  _io.in(`user:${String(userId)}`).disconnectSockets(true);
}