import { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { currentUser } from "../../lib/store";

export default function ProtectedRoute({ role, children }) {
  const location = useLocation();

  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const u = await currentUser();
        if (alive) setUser(u);
      } catch {
        if (alive) setUser(null);
      } finally {
        if (alive) setBooting(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (booting) {
    return (
      <div className="min-h-[60vh] grid place-items-center">
        <p className="text-xs text-ink-500">Loading…</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (role && user.role !== role) {
    return (
      <Navigate
        to={user.role === "admin" ? "/admin" : "/seller"}
        replace
      />
    );
  }

  return children;
}