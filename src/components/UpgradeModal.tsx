import { useState } from "react";
import { getSupabaseClient } from "@/lib/supabase";
import { MODULOS_DISPONIVEIS } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { brl } from "@/lib/format";
import { ArrowUpCircle, CheckCircle2, Loader2, X } from "lucide-react";
import { toast } from "sonner";

export default function UpgradeModal({ 
  isOpen, 
  onClose, 
  configPlanos, 
  planoAtual, 
  isInTrial, 
  user 
}: { 
  isOpen: boolean; 
  onClose: () => void; 
  configPlanos: any;
  planoAtual: string;
  isInTrial: boolean;
  user: any;
}) {
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleUpgrade = async () => {
    if (!selectedPlan || selectedPlan === planoAtual) return;

    setLoading(true);
    try {
      const supabase = await getSupabaseClient();
      
      if (supabase && user.id) {
        await supabase
          .from("perfis")
          .update({ plano: selectedPlan })
          .eq("id", user.id);
      }

      const updatedUser = { ...user, plano: selectedPlan };
      localStorage.setItem("precifica_user", JSON.stringify(updatedUser));
      
      if (isInTrial) {
        toast.success("Upgrade realizado com sucesso!", {
          description: "Os novos módulos foram liberados para o restante do seu período de teste.",
          duration: 5000,
        });
      } else {
        toast.success("Plano atualizado!", {
          description: "O novo valor será cobrado na próxima renovação. Seus módulos já estão liberados.",
          duration: 5000,
        });
      }

      setTimeout(() => window.location.reload(), 2000);
    } catch (e: any) {
      toast.error(e.message || "Erro ao realizar upgrade");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] bg-background/80 backdrop-blur-sm flex items-center justify-center p-0 md:p-4 overflow-y-auto">
      <Card className="w-full h-full md:h-auto md:max-w-4xl p-4 md:p-8 shadow-2xl border-primary/20 relative animate-in slide-in-from-bottom-4 flex flex-col">
        <button onClick={onClose} className="absolute top-4 right-4 text-muted-foreground hover:text-foreground z-10 bg-background/50 rounded-full p-1">
          <X className="h-6 w-6 md:h-5 md:w-5" />
        </button>

        <div className="flex-1 overflow-y-auto pr-1 custom-scrollbar">
          <div className="text-center mb-6 md:mb-8 mt-4">
            <div className="h-12 w-12 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-3">
              <ArrowUpCircle className="h-6 w-6 text-primary" />
            </div>
            <h2 className="text-xl md:text-2xl font-black text-foreground">Escolha o plano que faz sentido para sua operação</h2>
            <p className="text-[11px] md:text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
              {isInTrial 
                ? "Escolha um novo plano para testar. O valor só será cobrado no final do teste." 
                : "Escolha um novo plano. O novo valor será cobrado na próxima renovação e os módulos liberados na hora."}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
            {(["basico", "intermediario", "empresarial"] as const).map((pKey) => {
              const p = configPlanos?.[pKey];
              if (!p) return null;
              const isCurrent = pKey === planoAtual;
              const isSelected = selectedPlan === pKey;
              
              // Fallback para exibir módulos se não estiverem definidos na config
              const modulosExibir = p.modulos || (
                pKey === "basico" ? ["dashboard", "produtos", "vendas", "pedidos", "clientes", "ajustes"] :
                pKey === "intermediario" ? ["dashboard", "insumos", "produtos", "producao", "vendas", "pedidos", "despesas", "recebimentos", "avarias", "clientes", "usuarios", "ajustes", "qualidade", "entrega"] :
                MODULOS_DISPONIVEIS.map(m => m.id)
              );

              return (
                <button
                  key={pKey}
                  onClick={() => !isCurrent && setSelectedPlan(pKey)}
                  disabled={isCurrent}
                  className={`p-5 rounded-2xl border-2 transition-all flex flex-col gap-2 text-left relative h-full ${
                    isCurrent ? "border-muted bg-muted/10 opacity-70 cursor-not-allowed" : 
                    isSelected ? "border-primary bg-primary/5 ring-4 ring-primary/10" : "border-border bg-card hover:border-primary/30 hover:bg-secondary/20"
                  }`}
                >
                  {isCurrent && (
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-muted text-muted-foreground text-[9px] px-3 py-1 rounded-full font-bold uppercase tracking-widest shadow-sm border border-border">
                      Plano Atual
                    </span>
                  )}
                  <div className="flex justify-between items-start">
                    <span className="text-[10px] md:text-[11px] font-black uppercase tracking-wider text-muted-foreground">{p.nome}</span>
                    {isSelected && <CheckCircle2 className="h-5 w-5 text-primary" />}
                  </div>
                  <div className="flex items-baseline gap-1 mb-2">
                    <span className="text-2xl font-black text-foreground">{brl(p.valor)}</span>
                    <span className="text-[10px] text-muted-foreground">/mês</span>
                  </div>
                  
                  <div className="flex flex-col gap-2 mt-2 pt-4 border-t border-border/50">
                    <p className="text-[9px] font-bold uppercase text-muted-foreground/60 tracking-widest mb-1">Incluso no plano:</p>
                    {MODULOS_DISPONIVEIS.filter(m => modulosExibir.includes(m.id)).map(mod => (
                      <span key={mod.id} className="text-[10px] md:text-[11px] text-foreground/80 flex items-center gap-2 leading-tight">
                        <CheckCircle2 className="h-3 w-3 text-success shrink-0" />
                        {mod.label}
                      </span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-4 border-t border-border mt-auto">
          <Button 
            onClick={handleUpgrade} 
            disabled={loading || !selectedPlan || selectedPlan === planoAtual} 
            className="w-full h-14 md:h-12 text-lg md:text-base font-black shadow-xl shadow-primary/20 rounded-xl"
          >
            {loading ? <Loader2 className="h-5 w-5 animate-spin mr-2" /> : <ArrowUpCircle className="h-5 w-5 mr-2" />}
            Confirmar e Ativar Plano
          </Button>
          <p className="text-[10px] text-center text-muted-foreground mt-3 italic">
            Alterações de plano são aplicadas instantaneamente.
          </p>
        </div>
      </Card>
    </div>
  );
}
