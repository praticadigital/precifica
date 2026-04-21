import { useState, useEffect } from "react";
import { Navigate, Outlet } from "react-router-dom";

export function AuthGuard() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedUser = localStorage.getItem("precifica_user");
    if (savedUser && savedUser !== "undefined") {
      try {
        setUser(JSON.parse(savedUser));
      } catch (e) {
        console.error("Erro ao fazer parse do usuário local:", e);
        localStorage.removeItem("precifica_user");
      }
    }
    setLoading(false);
  }, []);

  if (loading) return null; // Ou um loading spinner

  if (!user && localStorage.getItem("precifica_demo_active") !== "true") {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}

export function RoleGuard({ allowedRoles }: { allowedRoles: string[] }) {
  const savedUser = localStorage.getItem("precifica_user");
  let user = null;
  try {
    user = (savedUser && savedUser !== "undefined") ? JSON.parse(savedUser) : null;
  } catch (e) {
    user = null;
  }

  if (!user || !allowedRoles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}

export function GuestGuard() {
  const savedUser = localStorage.getItem("precifica_user");
  if (savedUser && savedUser !== "undefined") {
    return <Navigate to="/dashboard" replace />;
  }
  return <Outlet />;
}

