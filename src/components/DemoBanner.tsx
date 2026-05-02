import { motion } from "framer-motion";
import { Sparkles, XCircle, Rocket, Package } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "./ui/button";
import { deleteDemoDatabase } from "@/lib/db";
import { toast } from "sonner";

export default function DemoBanner() {
  const navigate = useNavigate();

  const handleExitDemo = async (target: "register" | "real") => {
    try {
      const isRealUser = !!localStorage.getItem("precifica_user");
      toast.loading(target === "register" ? "Redirecionando..." : "Limpando sistema...", { id: "demo-cleanup" });
      
      // 1. Clear flags
      localStorage.removeItem("precifica_demo_active");
      
      const userStr = localStorage.getItem("precifica_user");
      const user = userStr ? JSON.parse(userStr) : null;

      // Se for um usuário temporário de demo ou se o alvo for registro, limpa o usuário
      if (user?.isDemo || target === "register") {
        localStorage.removeItem("precifica_user");
      }
      
      // 2. Wipe the isolated DB
      await deleteDemoDatabase();
      
      toast.success(target === "register" ? "Vamos começar!" : "Modo Real ativado.", { id: "demo-cleanup" });
      
      // 3. Reload
      if (target === "register") {
        window.location.href = "/cadastrar";
      } else {
        window.location.href = "/";
      }
    } catch (error) {
      console.error("Erro ao encerrar demo:", error);
      window.location.href = "/";
    }
  };

  return (
    <motion.div 
      initial={{ y: -100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="fixed top-0 left-0 right-0 z-[1000] bg-gradient-to-r from-emerald-600 via-teal-600 to-primary shadow-[0_4px_30px_rgba(16,185,129,0.3)] border-b border-white/10 pt-safe"
    >
      <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 md:gap-3 flex-1 min-w-0">
          <div className="h-8 w-8 bg-white/20 rounded-lg flex items-center justify-center animate-pulse shrink-0">
            <Sparkles className="h-5 w-5 text-white" />
          </div>
          <div className="flex flex-col truncate">
            <span className="text-white text-[10px] md:text-xs font-black uppercase tracking-widest leading-none truncate">Modo Demonstração</span>
            <span className="text-emerald-100/80 text-[8px] md:text-[10px] font-bold truncate">Dados não serão salvos.</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {localStorage.getItem("precifica_user") ? (
            <Button 
              size="sm" 
              onClick={() => handleExitDemo("real")}
              className="bg-white text-primary hover:bg-emerald-50 h-8 md:h-9 px-3 md:px-4 font-black text-[9px] md:text-xs gap-2 shadow-lg group shrink-0"
            >
              <XCircle className="h-3.5 w-3.5 md:h-4 md:w-4" />
              <span className="hidden xs:inline">SAIR DA DEMO</span>
              <span className="xs:hidden">SAIR</span>
            </Button>
          ) : (
            <>
              <Button 
                size="sm" 
                variant="ghost" 
                onClick={() => handleExitDemo("real")}
                className="text-white hover:bg-white/10 h-9 font-bold text-xs gap-2 hidden md:flex"
              >
                <XCircle className="h-4 w-4" /> Sair
              </Button>
              
              <motion.div
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <Button 
                  size="sm" 
                  onClick={() => handleExitDemo("register")}
                  className="bg-white text-primary hover:bg-emerald-50 h-8 md:h-9 px-3 md:px-4 font-black text-[9px] md:text-xs gap-2 shadow-lg group shrink-0"
                >
                  <Rocket className="h-3.5 w-3.5 md:h-4 md:w-4 transition-transform group-hover:-translate-y-1 group-hover:translate-x-1" />
                  <span className="hidden xs:inline">ATIVAR PLANO</span>
                  <span className="xs:hidden">ATIVAR</span>
                </Button>
              </motion.div>
            </>
          )}
        </div>
      </div>
      
      {/* Visual Glint Animation */}
      <motion.div 
        animate={{ x: ["-100%", "200%"] }}
        transition={{ duration: 3, repeat: Infinity, delay: 1 }}
        className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -skew-x-12"
      />
    </motion.div>
  );
}
