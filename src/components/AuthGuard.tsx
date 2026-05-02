import { useState, useEffect } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { startAutoSync, stopAutoSync } from "@/lib/sync";

export function AuthGuard() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const initAuth = async () => {
      const savedUser = localStorage.getItem("precifica_user");
      if (savedUser && savedUser !== "undefined") {
        try {
          const parsed = JSON.parse(savedUser);
          setUser(parsed);

          // Tenta atualizar o perfil em background (Online-First para Assinatura)
          if (navigator.onLine && localStorage.getItem("precifica_demo_active") !== "true" && parsed.role !== "master") {
            try {
              const { supabase } = await import("@/lib/supabase");
              const { data: profile, error: pError } = await supabase
                .from("perfis")
                .select("*")
                .eq("id", parsed.id)
                .single();

              if (profile) {
                const planoF = profile.modulos_custom?.plano || profile.plano;
                const updatedUser = { 
                  ...parsed, 
                  role: profile.role,
                  full_name: profile.full_name,
                  plano: planoF,
                  expiresAt: profile.expiresAt,
                  status: profile.status,
                  subscriptionStart: profile.subscriptionStart || profile.created_at,
                  modulos_custom: profile.modulos_custom
                };
                
                // Se houver qualquer mudança (ex: Admin Master mudou plano), atualiza na hora
                if (JSON.stringify(updatedUser) !== JSON.stringify(parsed)) {
                  localStorage.setItem("precifica_user", JSON.stringify(updatedUser));
                  setUser(updatedUser);
                }
              } else if (pError && pError.code !== 'PGRST116') {
                console.error("AuthGuard: Erro ao buscar perfil", pError);
              }
            } catch (err) {
              console.error("AuthGuard: Falha na conexão com Supabase", err);
            }
          }
          
          const lastUserId = localStorage.getItem("precifica_last_session_user_id");
          if (lastUserId && lastUserId !== parsed.id) {
            const { clearUserData } = await import("@/lib/localReset");
            await clearUserData();
          }
          localStorage.setItem("precifica_last_session_user_id", parsed.id);

          if (localStorage.getItem("precifica_demo_active") !== "true") {
            startAutoSync();
          }
        } catch (e) {
          console.error("Erro no initAuth:", e);
        }
      }
      setLoading(false);
    };

    initAuth();
    return () => stopAutoSync();
  }, []);

  if (loading) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-background">
        <div className="h-12 w-12 border-4 border-primary border-t-transparent rounded-full animate-spin mb-4"></div>
        <p className="text-sm font-medium text-muted-foreground animate-pulse">Sincronizando assinatura...</p>
      </div>
    );
  }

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
  const isDemo = localStorage.getItem("precifica_demo_active") === "true";
  
  if (savedUser && savedUser !== "undefined" && !isDemo) {
    return <Navigate to="/dashboard" replace />;
  }
  return <Outlet />;
}
