import { useEffect, useState, useRef } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import { BellRing, X, ShoppingBag, ArrowRight } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";

export default function OrderNotifier() {
  const navigate = useNavigate();
  const config = useLiveQuery(() => db.config.get("settings"), []);
  const novosPedidos = useLiveQuery(() => db.pedidos.where("status").equals("novo").toArray(), []) || [];
  const [showPopup, setShowPopup] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastOrderCount = useRef(0);
  const [canPlay, setCanPlay] = useState(false);

  // Desbloqueia o áudio na primeira interação do usuário com a página
  useEffect(() => {
    const unlock = () => {
      setCanPlay(true);
      window.removeEventListener("click", unlock);
      window.removeEventListener("keydown", unlock);
    };
    window.addEventListener("click", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("click", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  useEffect(() => {
    // Se entraram novos pedidos
    if (novosPedidos.length > lastOrderCount.current) {
      console.log("🔔 Novos pedidos detectados:", novosPedidos.length);
      setShowPopup(true);
      
      const isDemo = localStorage.getItem("precifica_demo_active") === "true";
      const soundEnabled = config?.notificacaoSomAtivada ?? isDemo; // Ativa por padrão em demo se não houver config
      const soundFile = config?.notificacaoSomArquivo || "https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3";

      if (soundEnabled) {
        if (!audioRef.current) {
          audioRef.current = new Audio(soundFile);
          audioRef.current.loop = true;
        } else if (audioRef.current.src !== soundFile) {
          audioRef.current.src = soundFile;
        }
        
        console.log("🔊 Tentando reproduzir som:", soundFile, "CanPlay:", canPlay);
        
        if (canPlay) {
          audioRef.current.play().catch(err => {
            console.error("❌ Erro ao reproduzir áudio:", err);
            // Fallback: Beep simples
            try {
              const context = new (window.AudioContext || (window as any).webkitAudioContext)();
              const osc = context.createOscillator();
              osc.type = "sine";
              osc.frequency.setValueAtTime(440, context.currentTime);
              osc.connect(context.destination);
              osc.start();
              osc.stop(context.currentTime + 0.5);
            } catch(e) {}
          });
        } else {
          console.warn("⚠️ Áudio bloqueado pelo navegador. Aguardando interação do usuário no painel.");
        }
      }
    }
    
    // Se não há mais pedidos novos, para o som e fecha o popup
    if (novosPedidos.length === 0) {
      stopNotification();
      setShowPopup(false);
    }

    lastOrderCount.current = novosPedidos.length;
  }, [novosPedidos.length, config?.notificacaoSomAtivada, config?.notificacaoSomArquivo, canPlay]);

  const stopNotification = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  };

  const verPedidos = () => {
    stopNotification();
    setShowPopup(false);
    navigate("/pedidos");
  };

  if (!showPopup || novosPedidos.length === 0) return null;

  return (
    <AnimatePresence>
      {showPopup && novosPedidos.length > 0 && (
        <motion.div
          initial={{ y: -100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -100, opacity: 0 }}
          className="fixed top-4 left-4 right-4 md:left-auto md:right-4 md:w-[400px] z-[2000] pointer-events-auto"
        >
          <div className="bg-white/90 backdrop-blur-xl border-2 border-orange-200 rounded-3xl shadow-2xl shadow-orange-200/50 p-4 md:p-6 relative overflow-hidden group">
            {/* Brilho Animado */}
            <motion.div 
              animate={{ x: ["-100%", "200%"] }}
              transition={{ duration: 3, repeat: Infinity }}
              className="absolute inset-0 bg-gradient-to-r from-transparent via-orange-100/30 to-transparent -skew-x-12 pointer-events-none"
            />

            <button 
              onClick={() => { stopNotification(); setShowPopup(false); }}
              className="absolute top-3 right-3 p-1.5 rounded-full bg-orange-100/50 text-orange-600 hover:bg-orange-200 transition-colors z-10"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-start gap-4">
              <div className="w-12 h-12 bg-orange-100 rounded-2xl flex items-center justify-center shrink-0 animate-bounce shadow-inner">
                <BellRing className="h-6 w-6 text-orange-600" />
              </div>
              
              <div className="flex-1 min-w-0">
                <h3 className="text-sm md:text-base font-black text-orange-900 leading-tight">Novo Pedido Recebido!</h3>
                <p className="text-[10px] md:text-xs text-orange-700 font-bold mt-1">
                  {novosPedidos.length} {novosPedidos.length === 1 ? 'pedido aguardando' : 'pedidos aguardando'} atendimento.
                </p>

                <div className="mt-4 space-y-2">
                   {novosPedidos.slice(0, 2).map(p => (
                     <div key={p.id} className="flex items-center justify-between p-2 bg-orange-50/50 rounded-xl border border-orange-100/50">
                        <div className="flex items-center gap-2 min-w-0">
                           <ShoppingBag className="h-3 w-3 text-orange-600 shrink-0" />
                           <div className="min-w-0">
                              <p className="text-[10px] font-black text-orange-900 truncate">{p.numero}</p>
                              <p className="text-[8px] text-orange-700 uppercase font-black truncate">{p.nomeCliente}</p>
                           </div>
                        </div>
                        <p className="text-[10px] font-black text-orange-900 shrink-0 ml-2">
                           {p.total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                        </p>
                     </div>
                   ))}
                </div>

                <Button 
                  size="sm"
                  className="w-full mt-4 bg-orange-600 hover:bg-orange-700 text-white font-black h-10 rounded-xl text-xs shadow-lg shadow-orange-100 flex items-center justify-center gap-2"
                  onClick={verPedidos}
                >
                  Ver Pedidos <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
