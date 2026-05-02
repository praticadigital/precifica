import { useState, useEffect, Suspense } from "react";
import { lazyWithRetry as lazy } from "@/lib/lazyWithRetry";

import { useNavigate, useLocation } from "react-router-dom";
import {
  LayoutDashboard, Package, BookOpen, Factory, ShoppingCart,
  AlertTriangle, Users, Settings, ShieldCheck, UserCircle,
  LogOut, Cloud, CloudOff, CloudDownload, UserCheck, FileText, ScanSearch, WalletCards, HandCoins,
  Menu, Rocket, Zap, ClipboardList, ShoppingBag, BellDot, Truck, CreditCard, RefreshCw
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

import { cn } from "@/lib/utils";
import { getSupabaseClient } from "@/lib/supabase";
import { toast } from "sonner";
import DemoBanner from "./DemoBanner";
import { useLiveQuery } from "dexie-react-hooks";
import { db, MODULOS_DISPONIVEIS } from "@/lib/db";
import { fullLogout } from "@/lib/localReset";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { startAutoSync, stopAutoSync } from "@/lib/sync";
import RenovacaoModal from "./RenovacaoModal";
import OrderNotifier from "./OrderNotifier";
import AssinaturaModal from "./AssinaturaModal";

const hubs = [
  { id: "painel",   label: "Painel",          icon: LayoutDashboard, roles: ["admin", "master"], moduleId: "dashboard" },
  { id: "pedidos",  label: "Pedidos",         icon: ShoppingBag,     roles: ["admin", "master", "vendedor"], moduleId: "pedidos" },
  { id: "entrega",  label: "Entregas",        icon: Truck,           roles: ["admin", "master", "vendedor"], moduleId: "entrega" },
  { id: "producao", label: "Produção",        icon: Factory,         roles: ["admin", "master", "operacao"], moduleId: "producao" },
  { id: "qualidade", label: "Qualidade",       icon: ClipboardList,   roles: ["admin", "master", "operacao"], moduleId: "qualidade" },
  { id: "financeiro", label: "Financeiro",    icon: ShoppingCart,    roles: ["admin", "master", "vendedor"], moduleId: "vendas" },
  { id: "equipe",   label: "Gerenciar Colaboradores", icon: UserCheck,   roles: ["admin", "master"], moduleId: "usuarios" },
  { id: "ajustes",  label: "Ajustes",         icon: Settings,        roles: ["admin", "master"], moduleId: "ajustes" },
  { id: "aprendizado", label: "Academia",      icon: BookOpen,        roles: ["admin", "master", "operacao", "vendedor"] },
  { id: "gestao_assinaturas", label: "Gestão de Assinaturas", icon: HandCoins, roles: ["master"] },
  { id: "master",    label: "Master",         icon: ShieldCheck,     roles: ["master"] },
];

// Import hubs
const Dashboard = lazy(() => import("../pages/Dashboard"));
const ProducaoHub = lazy(() => import("../pages/ProducaoHub"));
const FinanceiroHub = lazy(() => import("../pages/FinanceiroHub"));
const EquipeHub = lazy(() => import("../pages/EquipeHub"));
const Ajustes = lazy(() => import("../pages/Ajustes"));
const Aprendizado = lazy(() => import("../pages/Aprendizado"));
const AdminMaster = lazy(() => import("../pages/AdminMaster"));
const Pedidos = lazy(() => import("../pages/Pedidos"));
const EntregaHub = lazy(() => import("../pages/EntregaHub"));
const QualidadeHub = lazy(() => import("../pages/QualidadeHub"));
const MasterAssinaturas = lazy(() => import("../pages/MasterAssinaturas"));



export default function AppLayout() {
  const navigate = useNavigate();
  const [isMasterViewOnly, setIsMasterViewOnly] = useState(() => {
    return localStorage.getItem("precifica_master_view_only") !== "false";
  });

  const [activeHub, setActiveHub] = useState(() => {
    // Para administradores, se estiver na raiz (/), sempre priorizamos o Painel.
    // Isso resolve o problema do F5 em URLs mascaradas.
    const savedUser = localStorage.getItem("precifica_user");
    let user: any = null;
    try { user = savedUser ? JSON.parse(savedUser) : null; } catch(e) {}

    const isRoot = window.location.pathname === "/" || window.location.pathname === "";
    
    if (isRoot && user && (user.role === "admin" || user.role === "master")) {
      return "painel";
    }

    // Se houver uma rota específica na URL (ex: /producao), tenta carregar ela
    const path = window.location.pathname.replace("/", "");
    if (path) {
      const hub = hubs.find(h => h.moduleId === path || h.id === path);
      if (hub) return hub.id;
    }

    // Caso contrário, tenta o último hub salvo ou o padrão
    return localStorage.getItem("precifica_active_hub") || "painel";
  });

  useEffect(() => {
    if (activeHub) {
      localStorage.setItem("precifica_active_hub", activeHub);
    }
  }, [activeHub]);

  const savedUser = localStorage.getItem("precifica_user");
  const user = savedUser ? JSON.parse(savedUser) : { role: "vendedor", isDemo: true };

  const [planConfig, setPlanConfig] = useState<any>(null);

  useEffect(() => {
    const loadPlanConfig = async () => {
      const config = await db.configSistema.get("config");
      if (config?.planos) {
        setPlanConfig(config.planos);
      }
    };
    const updateAccess = async () => {
      if (user.id) {
        const { getSupabaseClient } = await import("@/lib/supabase");
        const supabase = await getSupabaseClient();
        await supabase?.from("perfis").update({ last_access: Date.now() }).eq("id", user.id);
      }
    };
    loadPlanConfig();
    updateAccess();
  }, []);

  const isTrial = user.expiresAt && !user.subscriptionActive; // Assumindo subscriptionActive como indicador de pagamento

  const filteredItems = hubs.filter(it => {
    const isDemoMode = localStorage.getItem("precifica_demo_active") === "true";
    
    // Se estiver em modo demonstração, libera quase tudo (exceto Master e Gestão de Assinaturas) para instigar o uso
    if (isDemoMode) {
       if (it.id === "master" || it.id === "gestao_assinaturas") return false; 
       return true;
    }
    
    const hasRole = it.roles.includes(user.role);
    if (!hasRole) return false;

    // Bloqueio por Plano (Somente Admins)
    if (user.role === "admin" && it.moduleId) {
      const rawPlano = user.plano || user.modulos_custom?.plano || "basico";
      const planoUser = typeof rawPlano === 'object' && rawPlano !== null 
        ? (rawPlano.id || rawPlano.nome || "basico") 
        : String(rawPlano).toLowerCase();
      
      // Fallback robusto se o planConfig ainda não carregou do sync
      const modulosPermitidos = planConfig?.[planoUser]?.modulos || (
        planoUser === "intermediario" ? ["dashboard", "insumos", "produtos", "producao", "vendas", "pedidos", "despesas", "recebimentos", "avarias", "clientes", "usuarios", "ajustes", "qualidade", "entrega"] :
        planoUser === "empresarial" ? MODULOS_DISPONIVEIS.map(m => m.id) :
        ["dashboard", "produtos", "vendas", "pedidos", "clientes", "ajustes"]
      );
      
      const isPermitidoPeloPlano = modulosPermitidos.includes(it.moduleId);
      const isPermitidoCustom = user.modulos_custom?.liberados?.includes(it.moduleId);
      
      if (!isPermitidoPeloPlano && !isPermitidoCustom) {
        return false;
      }
    }

    if (user.role === "master" && isMasterViewOnly) {
       if (it.id !== "master" && it.id !== "gestao_assinaturas") {
          return false;
       }
    }

    return true;
  });

  // Função para identificar o plano de um módulo
  const getPlanBadge = (moduleId: string) => {
    if (!moduleId || !isTrial) return null;
    
    const basico = ["dashboard", "produtos", "vendas", "pedidos", "clientes", "ajustes"];
    const intermediario = ["insumos", "producao", "despesas", "recebimentos", "avarias", "usuarios", "qualidade", "entrega"];
    
    if (basico.includes(moduleId)) return { label: "Básico", class: "bg-blue-100 text-blue-700" };
    if (intermediario.includes(moduleId)) return { label: "Interm.", class: "bg-primary/10 text-primary" };
    return { label: "Pro", class: "bg-orange-100 text-orange-700" };
  };

  const location = useLocation();

  useEffect(() => {
    // Escuta mudanças na URL para atualizar o Hub ativo (Navegação via URL)
    const path = location.pathname.replace("/", "");
    if (path) {
      const hub = hubs.find(h => h.moduleId === path || h.id === path);
      if (hub) {
        setActiveHub(hub.id);
      }
    }
  }, [location.pathname]);

  // Bloqueio Instantâneo: Verifica se o usuário ainda existe no Supabase
  useEffect(() => {
    const checkUserStatus = async () => {
      const savedUserStr = localStorage.getItem("precifica_user");
      if (!savedUserStr) return;

      try {
        const u = JSON.parse(savedUserStr);
        // Não validamos master hardcoded ou modo demonstração
        if (u.isDemo || u.role === "master") return;

        const supabase = await getSupabaseClient();
        if (!supabase) return;

        // Buscamos ID e STATUS para validar se a conta foi bloqueada
        let { data: perfil, error } = await supabase
          .from("perfis")
          .select("id, status")
          .eq("id", u.id)
          .single();

        // Se houver erro de rede ou timeout, NÃO deslogamos o usuário. 
        // Apenas deslogamos se tivermos CERTEZA que o perfil não existe (PGRST116)
        if (error && error.code !== 'PGRST116') {
          console.warn("Validação de usuário falhou por erro técnico (ignorado):", error);
          return;
        }

        // Se não encontrou o perfil no primeiro hit, tentamos um retry mais longo (resiliência)
        if (!perfil && error?.code === 'PGRST116') {
           console.log("Perfil não encontrado. Tentando retry de resiliência...");
           await new Promise(resolve => setTimeout(resolve, 3500));
           const retry = await supabase
             .from("perfis")
             .select("id, status")
             .eq("id", u.id)
             .single();
           perfil = retry.data;
           error = retry.error;
        }

        // Logout apenas se o perfil REALMENTE não existir após retry OU se estiver explicitamente bloqueado
        const isNotFound = !perfil && error?.code === 'PGRST116';
        const isBlocked = perfil && perfil.status === 'blocked';

        if (isNotFound || isBlocked) {
           console.warn(`Acesso negado: inexistente=${isNotFound}, bloqueado=${isBlocked}. Forçando logout.`);
           
           // Evitamos loop: Só deslogamos se ainda estiver na página logada
           if (localStorage.getItem("precifica_user")) {
             localStorage.removeItem("precifica_user");
             toast.error(isBlocked ? "Sua conta foi desativada pelo administrador." : "Sua sessão expirou ou o perfil foi removido.");
             navigate("/login");
           }
        }
      } catch (err) {
        console.error("Erro crítico na validação de segurança:", err);
      }
    };

    // Executa no mount e a cada 5 minutos se a aba ficar aberta
    checkUserStatus();
    const interval = setInterval(checkUserStatus, 5 * 60 * 1000);
    
    // Também verifica quando a aba ganha foco novamente
    const handleFocus = () => checkUserStatus();
    window.addEventListener("focus", handleFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
    };
  }, [location.pathname, navigate]);

  useEffect(() => {
    // Se o hub ativo não for permitido para o usuário atual, redireciona para o primeiro disponível
    const isValid = filteredItems.some(it => it.id === activeHub);
    if (!isValid && filteredItems.length > 0) {
      setActiveHub(filteredItems[0].id);
    }
  }, [filteredItems, activeHub]);

  const novosCount = useLiveQuery(() => db.pedidos.where("status").equals("novo").count(), []) || 0;
  const config = useLiveQuery(() => db.config.toCollection().first(), []) || null;

  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [showRenovar, setShowRenovar] = useState(false);
  const [forceRenovar, setForceRenovar] = useState(false);
  const [showAssinatura, setShowAssinatura] = useState(false);
  const [daysLeft, setDaysLeft] = useState<number | null>(null);
  const [hasOtherUsers, setHasOtherUsers] = useState(false);
  const pendingRequestsCount = useLiveQuery(() => db.solicitacoes.count(), []) || 0;

  useEffect(() => {
    const autoMigrate = async () => {
      const { runAutoMigration } = await import("@/lib/migrator");
      const { SUPABASE_URL, SUPABASE_PAT } = await import("@/lib/supabase");
      
      // @ts-ignore
      if (SUPABASE_URL && SUPABASE_PAT && !window.autoMigrated) {
        if (user.role === "admin" || user.role === "master") {
          try {
            await runAutoMigration(SUPABASE_URL, SUPABASE_PAT);
            // @ts-ignore
            window.autoMigrated = true;
            console.log("✅ Auto-migration success");
          } catch (e) {
            console.error("❌ Auto-migration failed", e);
          }
        }
      }
    };
    autoMigrate();
  }, [user.role]);

  // Limpa a URL para mostrar apenas o domínio de forma otimizada
  useEffect(() => {
    if (window.location.pathname !== "/" && window.location.pathname !== "") {
      const timer = setTimeout(() => {
        window.history.replaceState({}, "", "/");
      }, 1000); 
      return () => clearTimeout(timer);
    }
  }, [activeHub]);


  useEffect(() => {
    const checkUsers = async () => {
      try {
        const supabase = await getSupabaseClient();
        if (supabase) {
          const { count } = await supabase.from("perfis").select("*", { count: "exact", head: true });
          setHasOtherUsers((count || 0) > 1);
        }
      } catch (e) {
        console.error("Check users failed", e);
      }
    };
    if (user.role === "admin" || user.role === "master") {
      checkUsers();
    }
  }, [user.role]);

  useEffect(() => {
    if (user.expiresAt) {
      const remaining = (user.expiresAt - Date.now()) / (1000 * 60 * 60 * 24);
      setDaysLeft(Math.ceil(remaining));
      if (remaining <= 3) {
        setShowRenovar(true);
      }
    }
  }, [user.expiresAt]);

  const [installPrompt, setInstallPrompt] = useState<any>(null);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    return () => window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === "accepted") {
      setInstallPrompt(null);
    }
  };


  useEffect(() => {
    // Aplicação da Personalidade da Marca (Cores Dinâmicas)
    const primaryColor = config?.brandColor || "#0d9488"; // Teal-600 (padrão precifica)
    const root = document.documentElement;
    
    // Converter HEX para HSL para manter compatibilidade com as variáveis do Shadcn
    const hexToHsl = (hex: string) => {
      let r = 0, g = 0, b = 0;
      if (hex.length === 4) {
        r = parseInt(hex[1] + hex[1], 16);
        g = parseInt(hex[2] + hex[2], 16);
        b = parseInt(hex[3] + hex[3], 16);
      } else if (hex.length === 7) {
        r = parseInt(hex.substring(1, 3), 16);
        g = parseInt(hex.substring(3, 5), 16);
        b = parseInt(hex.substring(5, 7), 16);
      }
      r /= 255; g /= 255; b /= 255;
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      let h = 0, s = 0, l = (max + min) / 2;
      if (max !== min) {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        switch (max) {
          case r: h = (g - b) / d + (g < b ? 6 : 0); break;
          case g: h = (b - r) / d + 2; break;
          case b: h = (r - g) / d + 4; break;
        }
        h /= 6;
      }
      return { 
        h: Math.round(h * 360), 
        s: Math.round(s * 100), 
        l: Math.round(l * 100) 
      };
    };

    const hsl = hexToHsl(primaryColor);
    root.style.setProperty("--primary", `${hsl.h} ${hsl.s}% ${hsl.l}%`);
    root.style.setProperty("--primary-soft", `${hsl.h} ${hsl.s}% 95%`);
    root.style.setProperty("--ring", `${hsl.h} ${hsl.s}% ${hsl.l}%`);
  }, [config?.brandColor]);

  useEffect(() => {
    // Inicia a sincronização automática
    startAutoSync(15000); // Sincroniza a cada 15 segundos para poupar servidor
    
    // Sincroniza configurações de planos (Preços, Módulos)
    import("@/lib/planSync").then(m => m.syncPlanConfigs());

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
          // Ignora a checagem de sessão para o master hardcoded para evitar bugs de concorrência
          if (user.role === "master") return;
          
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

  const handleLogout = async () => {
    await fullLogout();
  };

  const unsyncedCount = useLiveQuery(
    async () => {
      let count = 0;
      const tables = [
        "insumos", "compras", "produtos", "receitas", "producoes", 
        "clientes", "vendas", "pedidos", "despesas", "avarias",
        "operacoes", "categoriasdespesa", "notasfiscais", "solicitacoes",
        "config", "lojaConfig", "configSistema"
      ];
      for (const t of tables) {
        // @ts-ignore
        if (db[t]) {
          const c = await db[t].where("synced").equals(0).count();
          count += c;
        }
      }
      return count;
    },
    []
  );

  return (
    <div className="min-h-screen bg-background text-foreground">
      <RenovacaoModal forceOpen={forceRenovar} onClose={() => setForceRenovar(false)} />
      <AssinaturaModal isOpen={showAssinatura} onClose={() => setShowAssinatura(false)} onRenovar={() => setForceRenovar(true)} />
      <OrderNotifier />
      {localStorage.getItem("precifica_demo_active") === "true" && <DemoBanner />}
      {/* Sidebar desktop */}
      <aside className={cn(
          "hidden md:flex fixed inset-y-0 left-0 w-64 flex-col border-r border-border bg-card px-4 pt-2 pb-6 z-40",
          localStorage.getItem("precifica_demo_active") === "true" && "top-14"
        )}>
        <div className="flex flex-col items-center justify-center pt-8 pb-6 mb-8 border-b border-border/50 bg-white/40 -mx-4 overflow-hidden relative group">
          
          {/* Indicador de Sync Otimizado */}
          <div className="absolute top-2 right-2 z-10" title={unsyncedCount === 0 ? "Sincronizado com a nuvem" : `Sincronizando ${unsyncedCount} itens...`}>
            {unsyncedCount === 0 ? (
              <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-green-500/10 border border-green-500/20 text-[9px] font-black text-green-600 uppercase tracking-tighter">
                <Cloud className="h-3 w-3" />
                Cloud
              </div>
            ) : (
              <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-primary/10 border border-primary/20 text-[9px] font-black text-primary uppercase tracking-tighter animate-pulse">
                <CloudDownload className="h-3 w-3 animate-bounce" />
                Sync
              </div>
            )}
          </div>

          <div className="w-full px-6 transition-all hover:scale-105 duration-700">
            {config?.companyLogo ? (
              <img 
                src={config.companyLogo} 
                alt={config?.companyName || "Minha Empresa"} 
                className="w-full max-h-[100px] object-contain mix-blend-multiply drop-shadow-sm"
              />
            ) : (
              <img 
                src="/logo.png" 
                alt="Precifica" 
                className="w-full max-w-[210px] h-auto object-contain mix-blend-multiply opacity-80"
              />
            )}
          </div>
          {config?.companyName && (
            <div className="mt-2 px-4 w-full text-center">
              <h2 className="text-[11px] font-black uppercase tracking-[0.2em] text-foreground/80 leading-relaxed break-words">
                {config.companyName}
              </h2>
            </div>
          )}
          <div className="absolute top-2 right-2">
            {isOnline ? (
              <Cloud className="h-3 w-3 text-primary opacity-30" title="Sistema Online" />
            ) : (
              <CloudOff className="h-3 w-3 text-destructive opacity-30" title="Offline - Lançamentos salvos localmente" />
            )}
          </div>
        </div>


        <div className="flex-1 flex flex-col gap-6 overflow-y-auto pb-8 pr-2 -mr-2 mt-4">
          <div className="space-y-1">
            {filteredItems.map((it) => (
              <motion.div
                key={it.id}
                whileHover={{ x: 4 }}
                whileTap={{ scale: 0.98 }}
              >
                <button
                  onClick={() => setActiveHub(it.id)}
                  className={cn(
                    "group flex items-center gap-3 w-full rounded-xl px-3 py-3 text-sm font-medium transition-all duration-300",
                    activeHub === it.id
                      ? "bg-primary-soft text-primary shadow-sm"
                      : "text-muted-foreground hover:bg-secondary/80 hover:text-foreground"
                  )}
                >
                  <it.icon className={cn("h-5 w-5 transition-transform duration-300", "group-hover:scale-110")} />
                  <span className="flex-1 text-left">{it.label}</span>
                  {it.moduleId && isTrial && (
                    <span className={cn("text-[9px] font-black uppercase px-1.5 py-0.5 rounded-md mr-2", getPlanBadge(it.moduleId)?.class)}>
                      {getPlanBadge(it.moduleId)?.label}
                    </span>
                  )}
                  {it.id === "equipe" && pendingRequestsCount > 0 && (
                    <span className="bg-orange-500 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full min-w-[18px] text-center animate-pulse">
                      {pendingRequestsCount}
                    </span>
                  )}
                  {it.id === "painel" && novosCount > 0 && (
                    <span className="bg-primary text-white text-[10px] font-black px-1.5 py-0.5 rounded-full min-w-[18px] text-center">
                      {novosCount}
                    </span>
                  )}
                </button>
              </motion.div>
            ))}
          </div>

          {user.role === "master" && (
            <div className="mt-4 pt-4 border-t border-border px-3">
              <label className="flex items-center justify-between cursor-pointer group">
                <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground group-hover:text-primary transition-colors">
                  <ShieldCheck className="h-4 w-4" />
                  <span>Visão Gerencial</span>
                </div>
                <div className={`w-8 h-4 rounded-full transition-colors relative ${isMasterViewOnly ? 'bg-primary' : 'bg-muted-foreground/30'}`}>
                  <div className={`absolute top-0.5 left-0.5 w-3 h-3 rounded-full bg-white transition-transform ${isMasterViewOnly ? 'translate-x-4' : 'translate-x-0'}`} />
                </div>
                <input 
                  type="checkbox" 
                  className="hidden" 
                  checked={isMasterViewOnly} 
                  onChange={(e) => {
                    const val = e.target.checked;
                    setIsMasterViewOnly(val);
                    localStorage.setItem("precifica_master_view_only", val ? "true" : "false");
                    if (val && activeHub !== "master" && activeHub !== "gestao_assinaturas") {
                      setActiveHub("gestao_assinaturas");
                    }
                  }} 
                />
              </label>
            </div>
          )}

        </div>

        <div className="mt-auto pt-4 border-t border-border space-y-4">
          {showRenovar && user.role === "admin" && (
            <div className="p-3 bg-orange-50 border border-orange-200 rounded-2xl">
              <div className="flex items-center gap-2 text-orange-700 mb-2">
                <Zap className="h-3 w-3" />
                <span className="text-[10px] font-black uppercase tracking-tight">
                  {daysLeft && daysLeft > 0 ? `Expira em ${daysLeft} dias` : "Licença Expirada"}
                </span>
              </div>
              <button 
                onClick={() => setForceRenovar(true)}
                className="w-full py-2 bg-orange-500 text-white text-[10px] font-black rounded-xl shadow-md hover:bg-orange-600 transition-colors uppercase"
              >
                {isTrial ? "Assinar Agora" : "Renovar Plano Agora"}
              </button>
            </div>
          )}

          {installPrompt && (
            <div className="p-3 bg-primary/5 border border-primary/10 rounded-2xl">
              <div className="flex items-center gap-2 text-primary mb-2">
                <Rocket className="h-3 w-3" />
                <span className="text-[9px] font-black uppercase tracking-widest">App Instalável</span>
              </div>
              <button 
                onClick={handleInstall}
                className="w-full py-2 bg-primary text-white text-[9px] font-black rounded-xl hover:bg-primary/90 transition-all uppercase"
              >
                INSTALAR NO COMPUTADOR
              </button>
            </div>
          )}

          <div className="flex flex-col gap-1 px-3 py-2 border-b border-border/50 mb-2">
            {user.role === "admin" && (
              <button 
                onClick={() => {
                  if (localStorage.getItem("precifica_demo_active") === "true" && user.isDemo) {
                    navigate("/cadastrar");
                  } else {
                    setShowAssinatura(true);
                  }
                }}
                className={cn(
                  "flex items-center gap-3 w-full rounded-xl px-3 py-2.5 text-xs font-bold transition-all text-left",
                  (localStorage.getItem("precifica_demo_active") === "true" && user.isDemo)
                    ? "bg-gradient-to-r from-primary to-emerald-500 text-white shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95 animate-pulse"
                    : "text-foreground hover:bg-secondary"
                )}
              >
                <CreditCard className={cn("h-4 w-4", (localStorage.getItem("precifica_demo_active") === "true" && user.isDemo) ? "text-white" : "text-primary")} />
                {(localStorage.getItem("precifica_demo_active") === "true" && user.isDemo) ? "COMEÇAR AGORA" : "Minha Assinatura"}
              </button>
            )}
          </div>
          <div className="flex items-center gap-3 px-3 py-2 mb-2 text-sm">
             <UserCircle className="h-5 w-5 text-muted-foreground" />
             <div className="flex-1 truncate">
                <p className="font-bold truncate text-xs">{user.full_name || user.email?.split("@")[0]}</p>
                <p className="text-[10px] uppercase text-muted-foreground font-black tracking-widest">{user.role}</p>
             </div>
          </div>
          <button 
            onClick={handleLogout}
            className="flex items-center gap-3 w-full rounded-xl px-3 py-2 text-sm font-medium text-destructive hover:bg-destructive/10 transition-colors"
          >
            <LogOut className="h-4 w-4" />
            Sair
          </button>
        </div>
      </aside>

      {/* Top Header Mobile */}
      <header className={cn(
        "md:hidden sticky top-0 bg-card border-b border-border z-40 px-3 h-20 pt-safe flex items-center justify-between shadow-sm transition-all duration-300",
        localStorage.getItem("precifica_demo_active") === "true" && "top-[calc(3.5rem+env(safe-area-inset-top))]"
      )}>
        <div className="flex items-center gap-2 overflow-hidden flex-1 pr-2">
          <img 
            src={config?.companyLogo || "/logo.png"} 
            alt={config?.companyName || "Precifica"} 
            className="max-h-10 h-auto max-w-[120px] object-contain mix-blend-multiply shrink-0"
          />
          {config?.companyName && (
            <h2 className="text-[10px] sm:text-[11px] font-black uppercase tracking-wider text-foreground/80 leading-tight truncate">
              {config.companyName}
            </h2>
          )}
        </div>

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
        "md:pl-64 pb-20 md:pb-0 transition-all duration-300",
        localStorage.getItem("precifica_demo_active") === "true" && "pt-[calc(3.5rem+env(safe-area-inset-top))] md:pt-14"
      )}>
        <div className="mx-auto max-w-6xl px-2 md:px-8 py-2 md:py-10">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeHub}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              transition={{ duration: 0.2 }}
            >
              <Suspense fallback={
                <div className="space-y-6 animate-in fade-in duration-500">
                  <div className="flex items-center justify-between">
                    <div className="space-y-2">
                      <div className="h-8 w-48 bg-muted animate-pulse rounded-lg" />
                      <div className="h-4 w-64 bg-muted/60 animate-pulse rounded-lg" />
                    </div>
                    <div className="h-10 w-32 bg-muted animate-pulse rounded-xl" />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="h-32 bg-muted/40 animate-pulse rounded-3xl" />
                    <div className="h-32 bg-muted/40 animate-pulse rounded-3xl" />
                    <div className="h-32 bg-muted/40 animate-pulse rounded-3xl" />
                  </div>
                  <div className="h-[400px] bg-muted/30 animate-pulse rounded-3xl w-full" />
                </div>
              }>
                {activeHub === "painel" && <Dashboard />}
                {activeHub === "pedidos" && <Pedidos />}
                {activeHub === "entrega" && <EntregaHub />}
                {activeHub === "producao" && <ProducaoHub />}
                {activeHub === "qualidade" && <QualidadeHub />}
                {activeHub === "financeiro" && <FinanceiroHub />}
                {activeHub === "equipe" && <EquipeHub />}
                {activeHub === "ajustes" && <Ajustes />}
                {activeHub === "aprendizado" && <Aprendizado />}
                {activeHub === "master" && <AdminMaster />}
                {activeHub === "gestao_assinaturas" && <MasterAssinaturas />}
              </Suspense>

            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* Bottom nav mobile */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 bg-card/80 backdrop-blur-lg border-t border-border z-40 pb-safe">
        <div className="grid grid-cols-6">
          {filteredItems.slice(0, 5).map((it) => (
            <button
              key={it.id}
              onClick={() => setActiveHub(it.id)}
              className={cn(
                "flex flex-col items-center gap-1 py-3 text-[10px] font-medium transition-all relative flex-1 active:scale-95",
                activeHub === it.id ? "text-primary" : "text-muted-foreground"
              )}
            >
              <it.icon className="h-5 w-5" />
              {it.label}
              {it.moduleId && isTrial && (
                <div className={cn("absolute top-2 right-2 w-1.5 h-1.5 rounded-full", 
                  getPlanBadge(it.moduleId)?.label === "Básico" ? "bg-blue-500" : 
                  getPlanBadge(it.moduleId)?.label === "Interm." ? "bg-primary" : "bg-orange-500"
                )} />
              )}
              <AnimatePresence>
                {activeHub === it.id && (
                  <motion.div
                    layoutId="bubble"
                    className="absolute inset-0 bg-primary/5 -z-10 rounded-lg"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                  />
                )}
              </AnimatePresence>
            </button>
          ))}
          
          {/* Menu "Mais" */}
          <Sheet>
            <SheetTrigger asChild>
              <button className="flex flex-col items-center gap-1 py-3 text-[10px] font-medium text-muted-foreground active:scale-95 transition-all">
                <Menu className="h-5 w-5" />
                Menu
              </button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[300px] sm:w-[400px] p-0 border-l-0">
              <div className="flex flex-col h-full bg-card">
                <SheetHeader className="p-6 border-b border-border text-left">
                  <SheetTitle className="flex items-center gap-3">
                    <img src={config?.companyLogo || "/logo.png"} className="max-h-10 w-auto object-contain mix-blend-multiply shrink-0" alt={config?.companyName || "Logo"} />
                    {config?.companyName && (
                      <span className="text-xs font-black uppercase tracking-widest text-foreground/80 text-left">
                        {config.companyName}
                      </span>
                    )}
                  </SheetTitle>

                  <div className="mt-4 flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-primary-soft flex items-center justify-center">
                      <UserCircle className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <p className="font-bold text-sm leading-tight">{user.full_name || user.email?.split("@")[0]}</p>
                      <p className="text-[10px] uppercase text-muted-foreground font-black tracking-widest">{user.role}</p>
                    </div>
                  </div>
                </SheetHeader>

                  <div className="flex-1 overflow-y-auto p-4 space-y-2">
                    {filteredItems.map((it) => (
                      <button
                        key={it.id}
                        onClick={() => {
                          setActiveHub(it.id);
                        }}
                        className={cn(
                          "flex items-center gap-3 w-full rounded-xl px-4 py-4 text-sm font-medium transition-colors",
                          activeHub === it.id
                            ? "bg-primary-soft text-primary shadow-sm"
                            : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                        )}
                      >
                        <it.icon className="h-5 w-5" />
                        <span className="flex-1 text-left">{it.label}</span>
                        {it.moduleId && isTrial && (
                          <span className={cn("text-[9px] font-black uppercase px-1.5 py-0.5 rounded-md", getPlanBadge(it.moduleId)?.class)}>
                            {getPlanBadge(it.moduleId)?.label}
                          </span>
                        )}
                        {it.id === "equipe" && pendingRequestsCount > 0 && (
                          <span className="bg-orange-500 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full min-w-[18px] text-center animate-pulse">
                            {pendingRequestsCount}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                <div className="p-4 border-t border-border bg-muted/20">
                  {installPrompt && (
                    <button 
                      onClick={handleInstall}
                      className="flex items-center gap-3 w-full rounded-xl px-4 py-3 text-sm font-black text-primary bg-gradient-to-r from-primary/10 to-primary/5 mb-3 border border-primary/20 shadow-sm active:scale-95 transition-all"
                    >
                      <div className="p-1.5 rounded-lg bg-primary/10">
                        <Rocket className="h-5 w-5 text-primary" />
                      </div>
                      <div className="flex flex-col items-start">
                        <span className="leading-none">Instalar Aplicativo</span>
                        <span className="text-[10px] font-medium text-muted-foreground mt-1">Acesso rápido na tela inicial</span>
                      </div>
                    </button>
                  )}
                  {user.role === "admin" && (
                    <div className="flex flex-col gap-2 mb-4 pb-4 border-b border-border/50">
                      <button 
                        onClick={() => setShowAssinatura(true)}
                        className="flex items-center gap-3 w-full rounded-xl px-4 py-3 text-sm font-bold text-foreground hover:bg-secondary transition-colors text-left"
                      >
                        <CreditCard className="h-5 w-5 text-primary" />
                        Minha Assinatura
                      </button>
                      <button 
                        onClick={() => setForceRenovar(true)}
                        className="flex items-center gap-3 w-full rounded-xl px-4 py-3 text-sm font-bold text-primary bg-primary/10 hover:bg-primary/20 transition-colors text-left"
                      >
                        <RefreshCw className="h-5 w-5 text-primary" />
                        Renovar Plano
                      </button>
                    </div>
                  )}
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
