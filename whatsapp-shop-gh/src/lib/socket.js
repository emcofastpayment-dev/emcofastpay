// frontend/src/lib/socket.js
import { io } from "socket.io-client";

let socket = null;

const TOKEN_KEY = "sikashop_token";
const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL ||
  import.meta.env.VITE_API_URL?.replace(/\/api\/?$/, "") ||
  "http://localhost:5000";

function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function getSocket() {
  if (!socket) {
    socket = io(SOCKET_URL, {
      auth: { token: getToken() },
      transports: ["websocket", "polling"],
      autoConnect: false,
    });

    // Instant kick — fired by backend `kickUser()` when a seller is
    // blocked or permanently deleted by an admin.
    socket.on("account:blocked", (payload = {}) => {
      const message =
        payload.message ||
        "Your account has been blocked by an administrator.";

      // Clear auth state immediately
      try {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem("sikashop_user_id");
        localStorage.removeItem("sikashop_user_role");
      } catch {
        /* ignore */
      }

      try {
        sessionStorage.setItem("blockedNotice", message);
      } catch {
        /* ignore */
      }

      // Let the app show a modal / redirect
      try {
        window.dispatchEvent(
          new CustomEvent("sikashop:blocked", {
            detail: {
              message,
              reason: payload.reason || "",
              permanent: !!payload.permanent,
            },
          })
        );
      } catch {
        /* ignore */
      }
    });
  }
  return socket;
}

export function connectSocket() {
  const s = getSocket();
  // Refresh token on every connect — the user might have just logged in.
  s.auth = { token: getToken() };
  if (!s.connected) s.connect();
  return s;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}