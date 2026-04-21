import { useState, useEffect } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, Package, BookOpen, Factory, ShoppingCart,
  AlertTriangle, Users, Settings, ShieldCheck, UserCircle,
  LogOut, Cloud, CloudOff, UserCheck, FileText, ScanSearch, WalletCards, HandCoins,
  Menu, Rocket, Zap
} from "lucide-react";

import { cn } from "@/lib/utils";
import { getSupabaseClient } from "@/lib/supabase";
import { toast } from "sonner";
import DemoBanner from "./DemoBanner";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { startAutoSync, stopAutoSync } from "@/lib/sync";
import RenovacaoModal from "./RenovacaoModal";

const items = [
  { to: "/dashboard",   label: "Painel",          icon: LayoutDashboard, end: true, roles: ["admin", "master"] },
  { to: "/insumos",   label: "Insumos",          icon: Package,         roles: ["admin", "master"] },
  { to: "/produtos",  label: "Catálogo",         icon: BookOpen,        roles: ["admin", "master"] },
  { to: "/producao",  label: "Produção",          icon: Factory,         roles: ["admin", "master", "operacao"] },
  { to: "/despesas",  label: "Despesas Ops.",     icon: WalletCards,     roles: ["admin", "master", "operacao"] },
  { to: "/vendas",    label: "Vendas / PDV",      icon: ShoppingCart,    roles: ["admin", "master", "vendedor"] },
  { to: "/recebimentos", label: "A Receber",      icon: HandCoins,       roles: ["admin", "master"] },
  { to: "/avarias",   label: "Avarias",           icon: AlertTriangle,   roles: ["admin", "master"] },
  { to: "/auditoria", label: "Auditoria",         icon: ScanSearch,      roles: ["admin", "master"] },
  { to: "/clientes",  label: "Clientes",          icon: Users,           roles: ["admin", "master"] },
  { to: "/usuarios",  label: "Gerenciar Equipe",  icon: UserCheck,       roles: ["admin", "master"] },
  { to: "/impostos",  label: "Impostos & NFs",    icon: FileText,        roles: ["admin", "master"] },
  { to: "/ajustes",   label: "Ajustes",           icon: Settings,        roles: ["admin", "master"] },
  { to: "/master",    label: "Admin Master",      icon: ShieldCheck,     roles: ["master"] },
];



export default function AppLayout() {
  const navigate = useNavigate();
  
  let user = {};
  try {
    const savedUser = localStorage.getItem("precifica_user");
    user = (savedUser && savedUser !== "undefined") ? JSON.parse(savedUser) : {};
  } catch (e) {
    console.error("Corrupted user session:", e);
  }
  const filteredItems = items.filter(it => {
    // Master e admin sem permissões customizadas vêem tudo pelo role
    if (!user.permissoes || user.role === "master") {
      return it.roles.includes(user.role);
    }
    // Usuários com permissões customizadas: filtra pelo id do módulo
    const moduloId = it.to === "/" ? "dashboard" : it.to.replace("/", "");
    return user.permissoes.includes(moduloId);
  });

  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [showRenovar, setShowRenovar] = useState(false);
  const [daysLeft, setDaysLeft] = useState<number | null>(null);

  useEffect(() => {
    if (user.expiresAt) {
      const remaining = (user.expiresAt - Date.now()) / (1000 * 60 * 60 * 24);
      setDaysLeft(Math.ceil(remaining));
      if (remaining <= 3) {
        setShowRenovar(true);
      }
    }
  }, [user.expiresAt]);


  useEffect(() => {
    // Inicia a sincronização automática
    startAutoSync(30000); // Sincroniza a cada 30 segundos

    // Controle de Sessão Única
    const checkSession = async () => {
      if (!user.id || !user.sessionId) return;
      try {
        const supabase = await getSupabaseClient();
        if (!supabase) return;

        const { data } = await supabase
          .from("perfis")
          .select("last_session_id")
          .eq("id", user.id)
          .single();

        if (data && data.last_session_id !== user.sessionId) {
          toast.error("Sua conta foi conectada em outro dispositivo.");
          handleLogout();
        }
      } catch (e) {
        console.error("Erro ao verificar sessão");
      }
    };

    const sessionInterval = setInterval(checkSession, 10000); // Verifica a cada 10s

    const handleStatus = () => setIsOnline(navigator.onLine);
    window.addEventListener("online", handleStatus);
    window.addEventListener("offline", handleStatus);
    return () => {
      stopAutoSync();
      clearInterval(sessionInterval);
      window.removeEventListener("online", handleStatus);
      window.removeEventListener("offline", handleStatus);
    };
  }, [user.id, user.sessionId]);

  const handleLogout = () => {
    localStorage.removeItem("precifica_user");
    navigate("/");
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <RenovacaoModal />
      {localStorage.getItem("precifica_demo_active") === "true" && <DemoBanner />}
      {/* Sidebar desktop */}
      <aside className={cn(
          "hidden md:flex fixed inset-y-0 left-0 w-64 flex-col border-r border-border bg-card px-4 pt-2 pb-6 z-40",
          localStorage.getItem("precifica_demo_active") === "true" && "top-14"
        )}>
        <div className="flex flex-col items-center justify-center pt-6 pb-6 mb-8 border-b border-border/50 bg-white/50 -mx-4 overflow-hidden relative group">
          <img 
            src="/logo.png" 
            alt="Precifica" 
            className="w-full max-w-[210px] h-auto object-contain mix-blend-darken transition-all hover:scale-105 duration-700"
          />
          <div className="absolute top-2 right-2">
            {isOnline ? (
              <Cloud className="h-4 w-4 text-primary opacity-50" title="Sistema Online" />
            ) : (
              <CloudOff className="h-4 w-4 text-destructive opacity-50" title="Offline - Lançamentos salvos localmente" />
            )}
          </div>
        </div>

        <div className="flex-1 flex flex-col gap-1 overflow-y-auto">
          {filteredItems.map((it) => (
            <NavLink
              key={it.to}
              to={it.to}
              end={it.end}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-primary-soft text-primary"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                )
              }
            >
              <it.icon className="h-4 w-4" />
              {it.label}
            </NavLink>
          ))}

          {showRenovar && user.role === "admin" && (
            <div className="mt-4 p-4 bg-orange-50 border border-orange-200 rounded-2xl animate-pulse">
              <div className="flex items-center gap-2 text-orange-700 mb-2">
                <Zap className="h-4 w-4" />
                <span className="text-xs font-black uppercase tracking-tight">
                  {daysLeft && daysLeft > 0 ? `Expira em ${daysLeft} dias` : "Licença Expirada"}
                </span>
              </div>
              <button 
                onClick={() => window.location.reload()} // O modal de renovação abrirá automaticamente
                className="w-full py-2 bg-orange-500 text-white text-xs font-bold rounded-xl shadow-lg hover:bg-orange-600 transition-colors"
              >
                RENOVAR PLANO AGORA
              </button>
            </div>
          )}

          {!showRenovar && daysLeft && daysLeft > 0 && user.role === "admin" && (
            <div className="mt-4 p-3 bg-primary/5 border border-primary/10 rounded-2xl">
              <div className="flex items-center gap-2 text-primary">
                <Rocket className="h-4 w-4" />
                <span className="text-[10px] font-black uppercase tracking-widest">Modo Experiência</span>
              </div>
              <p className="text-[10px] text-muted-foreground mt-1">{daysLeft} dias restantes</p>
            </div>
          )}
        </div>


        <div className="mt-auto pt-4 border-t border-border">
          <div className="flex items-center gap-3 px-3 py-2 mb-2 text-sm">
             <UserCircle className="h-5 w-5 text-muted-foreground" />
             <div className="flex-1 truncate">
                <p className="font-bold truncate">{user.email?.split("@")[0]}</p>
                <p className="text-[10px] uppercase text-muted-foreground font-black tracking-widest">{user.role}</p>
             </div>
          </div>
          <button 
            onClick={handleLogout}
            className="flex items-center gap-3 w-full rounded-xl px-3 py-2.5 text-sm font-medium text-destructive hover:bg-destructive/10 transition-colors"
          >
            <LogOut className="h-4 w-4" />
            Sair
          </button>
        </div>
      </aside>

      {/* Top Header Mobile */}
      <header className={cn(
        "md:hidden sticky top-0 bg-card border-b border-border z-40 px-4 py-3 flex items-center justify-between",
        localStorage.getItem("precifica_demo_active") === "true" && "top-14"
      )}>
        <img 
          src="/logo.png" 
          alt="Precifica" 
          className="h-8 w-auto object-contain mix-blend-darken"
        />
        <div className="flex items-center gap-2">
           {isOnline ? (
             <Cloud className="h-4 w-4 text-primary opacity-50" />
           ) : (
             <CloudOff className="h-4 w-4 text-destructive opacity-50" />
           )}
           <UserCircle className="h-5 w-5 text-muted-foreground" />
        </div>
      </header>

      <main className={cn(
        "md:pl-64 pb-24 md:pb-0",
        localStorage.getItem("precifica_demo_active") === "true" && "pt-14"
      )}>
        <div className="mx-auto max-w-6xl px-4 md:px-8 py-4 md:py-10">
          <Outlet />
        </div>
      </main>

      {/* Bottom nav mobile */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 bg-card border-t border-border z-40 pb-safe">
        <div className="grid grid-cols-5">
          {filteredItems.slice(0, 4).map((it) => (
            <NavLink
              key={it.to}
              to={it.to}
              end={it.end}
              className={({ isActive }) =>
                cn(
                  "flex flex-col items-center gap-1 py-3 text-[10px] font-medium transition-all",
                  isActive ? "text-primary scale-110" : "text-muted-foreground"
                )
              }
            >
              <it.icon className="h-5 w-5" />
              {it.label}
            </NavLink>
          ))}
          
          {/* Menu "Mais" */}
          <Sheet>
            <SheetTrigger asChild>
              <button className="flex flex-col items-center gap-1 py-3 text-[10px] font-medium text-muted-foreground">
                <Menu className="h-5 w-5" />
                Menu
              </button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[300px] sm:w-[400px] p-0 border-l-0">
              <div className="flex flex-col h-full bg-card">
                <SheetHeader className="p-6 border-b border-border text-left">
                  <SheetTitle className="flex items-center gap-2">
                    <img src="/logo.png" className="h-6 w-auto mix-blend-darken" alt="Logo" />
                  </SheetTitle>
                  <div className="mt-4 flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-primary-soft flex items-center justify-center">
                      <UserCircle className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <p className="font-bold text-sm leading-tight">{user.email?.split("@")[0]}</p>
                      <p className="text-[10px] uppercase text-muted-foreground font-black tracking-widest">{user.role}</p>
                    </div>
                  </div>
                </SheetHeader>

                <div className="flex-1 overflow-y-auto p-4 space-y-1">
                  {filteredItems.map((it) => (
                    <NavLink
                      key={it.to}
                      to={it.to}
                      end={it.end}
                      className={({ isActive }) =>
                        cn(
                          "flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-colors",
                          isActive
                            ? "bg-primary-soft text-primary shadow-sm"
                            : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                        )
                      }
                    >
                      <it.icon className="h-5 w-5" />
                      {it.label}
                    </NavLink>
                  ))}
                </div>
                <div className="p-4 border-t border-border bg-muted/20">
                  <button 
                    onClick={handleLogout}
                    className="flex items-center gap-3 w-full rounded-xl px-4 py-3 text-sm font-bold text-destructive hover:bg-destructive/10 transition-colors"
                  >
                    <LogOut className="h-5 w-5" />
                    Encerrar Sessão
                  </button>
                  <p className="text-[10px] text-center text-muted-foreground mt-4 font-medium italic">Precifica Pro v1.0</p>
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </nav>
    </div>
  );
}
