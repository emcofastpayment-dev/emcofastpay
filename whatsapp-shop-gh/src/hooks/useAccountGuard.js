// frontend/src/hooks/useAccountGuard.js
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { connectSocket } from "../lib/socket";
import { logout } from "../lib/store";

export default function useAccountGuard() {
  const navigate = useNavigate();

  useEffect(() => {
    const s = connectSocket();

    const kick = (message) => {
      try {
        if (message) sessionStorage.setItem("blockedNotice", message);
      } catch { /* ignore */ }
      logout();
      navigate("/login", { replace: true });
    };

    const onSocketBlocked = (payload) =>
      kick(
        payload?.message ||
          "Your account has been blocked by an administrator."
      );

    const onHttpBlocked = (e) =>
      kick(e?.detail?.message || "Your account has been blocked.");

    const onUnauthorized = () => kick(""); // silent — just re-login

    s.on("account:blocked", onSocketBlocked);
    window.addEventListener("sikashop:blocked", onHttpBlocked);
    window.addEventListener("sikashop:unauthorized", onUnauthorized);

    return () => {
      s.off("account:blocked", onSocketBlocked);
      window.removeEventListener("sikashop:blocked", onHttpBlocked);
      window.removeEventListener("sikashop:unauthorized", onUnauthorized);
    };
  }, [navigate]);
}