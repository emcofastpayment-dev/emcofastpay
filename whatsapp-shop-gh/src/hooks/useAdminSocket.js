// src/hooks/useAdminSocket.js
import { useEffect } from "react";
import { connectSocket } from "../lib/socket";

export function useAdminSocket(handlers = {}) {
  useEffect(() => {
    const token = localStorage.getItem("emco_token") || localStorage.getItem("token");
    if (!token) return;
    const sock = connectSocket(token);
    if (!sock) return;

    const {
      onUserUpdated,
      onUserDeleted,
      onBlocked,
      onRoleChanged,
      onPlanChanged,
    } = handlers;

    const wrapUpdated = (p) => onUserUpdated?.(p);
    const wrapDeleted = (p) => onUserDeleted?.(p);
    const wrapBlocked = (p) => onBlocked?.(p);
    const wrapRole = (p) => onRoleChanged?.(p);
    const wrapPlan = (p) => onPlanChanged?.(p);

    sock.on("admin:user-updated", wrapUpdated);
    sock.on("admin:user-deleted", wrapDeleted);
    sock.on("user:blocked", wrapBlocked);
    sock.on("user:role-changed", wrapRole);
    sock.on("user:plan-changed", wrapPlan);

    return () => {
      sock.off("admin:user-updated", wrapUpdated);
      sock.off("admin:user-deleted", wrapDeleted);
      sock.off("user:blocked", wrapBlocked);
      sock.off("user:role-changed", wrapRole);
      sock.off("user:plan-changed", wrapPlan);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}