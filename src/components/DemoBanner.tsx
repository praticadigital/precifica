import { motion } from "framer-motion";
import { Sparkles, XCircle, Rocket, Package } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "./ui/button";
import { deleteDemoDatabase } from "@/lib/db";
import { toast } from "sonner";

export default function DemoBanner() {
  const navigate = useNavigate();

  const handleExitDemo = async (target: "register" | "home") => {
    try {
      toast.loading(target === "register" ? "Redirecionando..." : "Limpando sistema...", { id: "demo-cleanup" });
      
      // 1. Clear flags
      localStorage.removeItem("precifica_demo_active");
      localStorage.removeItem("precifica_user");
      
      // 2. Wipe the isolated DB
      await deleteDemoDatabase();
      
      toast.success(target === "register" ? "Vamos começar!" : "Demonstração encerrada.", { id: "demo-cleanup" });
      
      // 3. Navigate/Reload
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
      initial={{ y: -50, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="fixed top-0 left-0 right-0 z-[1000] bg-gradient-to-r from-emerald-600 via-teal-600 to-primary shadow-[0_4px_30px_rgba(16,185,129,0.3)] border-b border-white/10"
    >
      <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 bg-white/20 rounded-lg flex items-center justify-center animate-pulse">
            <Sparkles className="h-5 w-5 text-white" />
          </div>
          <div className="flex flex-col">
            <span className="text-white text-xs font-black uppercase tracking-widest leading-none">Modo Demonstração Ativo</span>
            <span className="text-emerald-100/80 text-[10px] font-bold">Nenhum dado inserido agora será salvo no banco de dados real.</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button 
            size="sm" 
            variant="ghost" 
            onClick={() => handleExitDemo("home")}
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
              className="bg-white text-primary hover:bg-emerald-50 h-9 px-4 font-black text-xs gap-2 shadow-lg group"
            >
              <Rocket className="h-4 w-4 transition-transform group-hover:-translate-y-1 group-hover:translate-x-1" />
              ADQUIRIR PLANO - 10 DIAS GRÁTIS
            </Button>
          </motion.div>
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
