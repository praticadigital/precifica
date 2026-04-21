import { useState, useEffect } from "react";
import { criarPagamentoPix, verificarStatusPagamento } from "@/lib/asaas";
import { db } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Loader2, QrCode, Copy, CheckCircle2, AlertCircle, ExternalLink, Users } from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase";
import { brl } from "@/lib/format";

export default function RenovacaoModal() {
  const [loading, setLoading] = useState(false);
  const [pixData, setPixData] = useState<any>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [userCount, setUserCount] = useState(0);
  const [selectedPlan, setSelectedPlan] = useState<"basico" | "intermediario" | "empresarial">("basico");
  const [configPlanos, setConfigPlanos] = useState<any>(null);


  const user = JSON.parse(localStorage.getItem("precifica_user") || "{}");
  const isExpired = user.expiresAt && new Date(user.expiresAt) < new Date();

  useEffect(() => {
    if (isExpired && user.role === "admin") {
      setIsOpen(true);
      carregarDadosCobranca();
    }
  }, [isExpired, user.role]);

  const carregarDadosCobranca = async () => {
    try {
      const config = await db.configSistema.get("config");
      setConfigPlanos(config?.planos || {
        basico: { nome: "Básico", valor: 49.90, valorUsuarioExtra: 0 },
        intermediario: { nome: "Intermediário", valor: 99.90, valorUsuarioExtra: 15 },
        empresarial: { nome: "Empresarial", valor: 199.90, valorUsuarioExtra: 10 }
      });

      const supabase = await getSupabaseClient();
      if (!supabase || !user.id) return;

      const { count } = await supabase
        .from("perfis")
        .select("*", { count: "exact", head: true })
        .eq("admin_id", user.id);

      setUserCount(count || 0);
    } catch (e) {
      console.error("Erro ao carregar dados de cobrança");
    }
  };

  const getValorTotal = () => {
    if (!configPlanos) return 0;
    const p = configPlanos[selectedPlan];
    return p.valor + (userCount * p.valorUsuarioExtra);
  };


  const handleGerarPix = async () => {
    setLoading(true);
    try {
      const valor = getValorTotal();
      const data = await criarPagamentoPix(valor);
      setPixData(data);
      setStatus("PENDING");
      toast.success("PIX de renovação gerado!");
    } catch (e: any) {
      toast.error(e.message || "Erro ao gerar PIX");
    } finally {
      setLoading(false);
    }
  };


  const copiarPix = () => {
    if (pixData?.payload) {
      navigator.clipboard.writeText(pixData.payload);
      toast.success("Código Copia e Cola copiado!");
    }
  };

  // Polling de status
  useEffect(() => {
    let interval: any;
    if (pixData?.paymentId && status === "PENDING") {
      interval = setInterval(async () => {
        const novoStatus = await verificarStatusPagamento(pixData.paymentId);
        if (novoStatus === "RECEIVED" || novoStatus === "CONFIRMED") {
          setStatus("SUCCESS");
          clearInterval(interval);
          
          try {
            const supabase = await getSupabaseClient();
            const novaData = new Date();
            novaData.setDate(novaData.getDate() + 30);
            
            // Atualiza no Supabase
            if (supabase && user.id) {
               await supabase
                .from("perfis")
                .update({ 
                  expiresAt: novaData.getTime(),
                  plano: selectedPlan 
                })
                .eq("id", user.id);
            }

            const updatedUser = { ...user, expiresAt: novaData.getTime(), plano: selectedPlan };
            localStorage.setItem("precifica_user", JSON.stringify(updatedUser));
            
            toast.success("Pagamento confirmado! Licença renovada por 30 dias.", {
              duration: 5000,
            });
            
            setTimeout(() => window.location.reload(), 2000);
          } catch (e) {
            console.error("Erro ao atualizar licença pós-pagamento");
          }
        }
      }, 5000);
    }
    return () => clearInterval(interval);
  }, [pixData, status, user, selectedPlan]);


  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
      <Card className="w-full max-w-lg p-8 shadow-2xl border-primary/20 animate-in zoom-in-95 duration-300">
        <div className="text-center mb-8">
          <div className="h-16 w-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="h-8 w-8 text-primary" />
          </div>
          <h2 className="text-2xl font-black text-foreground">Sua licença expirou</h2>
          <p className="text-muted-foreground mt-2">
            Renove agora para continuar gerenciando sua produção e vendas.
          </p>
        </div>

        {!pixData ? (
          <div className="space-y-6">
            <div className="grid grid-cols-3 gap-3">
              {(["basico", "intermediario", "empresarial"] as const).map((pKey) => {
                const p = configPlanos?.[pKey];
                if (!p) return null;
                const isSelected = selectedPlan === pKey;
                return (
                  <button
                    key={pKey}
                    onClick={() => setSelectedPlan(pKey)}
                    className={`p-3 rounded-xl border-2 transition-all flex flex-col items-center gap-1 text-center ${
                      isSelected ? "border-primary bg-primary/5 ring-4 ring-primary/10" : "border-border bg-card hover:bg-secondary/30"
                    }`}
                  >
                    <span className="text-[10px] font-black uppercase tracking-tight opacity-60">{p.nome}</span>
                    <span className="text-sm font-black">{brl(p.valor)}</span>
                    {isSelected && <CheckCircle2 className="h-4 w-4 text-primary mt-1" />}
                  </button>
                );
              })}
            </div>

            <div className="p-6 bg-secondary/30 rounded-2xl border border-border">
               <div className="space-y-3 mb-6">
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-muted-foreground">Plano Selecionado</span>
                    <span className="font-bold text-primary uppercase">{configPlanos?.[selectedPlan]?.nome}</span>
                  </div>
                  {userCount > 0 && configPlanos?.[selectedPlan]?.valorUsuarioExtra > 0 && (
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-muted-foreground flex items-center gap-1">
                        <Users className="h-3 w-3" /> {userCount} Usuários Extras
                      </span>
                      <span className="font-bold text-orange-600">+{brl(userCount * configPlanos[selectedPlan].valorUsuarioExtra)}</span>
                    </div>
                  )}
                  <div className="pt-3 border-t border-border flex justify-between items-center">
                    <span className="font-bold">Total a Pagar</span>
                    <span className="text-xl font-black text-primary">{brl(getValorTotal())}</span>
                  </div>
               </div>
               <ul className="text-[11px] text-muted-foreground space-y-2 bg-background/50 p-3 rounded-lg">
                  <li className="flex items-center gap-2"><CheckCircle2 className="h-3 w-3 text-success" /> Acesso total aos módulos do plano</li>
                  <li className="flex items-center gap-2"><CheckCircle2 className="h-3 w-3 text-success" /> Sincronização em nuvem ativa</li>
               </ul>
            </div>
            
            <Button onClick={handleGerarPix} className="w-full h-12 text-lg font-bold shadow-lg shadow-primary/20" disabled={loading}>
              {loading ? <Loader2 className="h-5 w-5 animate-spin mr-2" /> : <QrCode className="h-5 w-5 mr-2" />}
              Pagar e Renovar Agora
            </Button>
          </div>
        ) : status === "SUCCESS" ? (

          <div className="text-center py-8 animate-in fade-in slide-in-from-bottom-4">
             <div className="h-20 w-20 bg-success/10 rounded-full flex items-center justify-center mx-auto mb-6">
                <CheckCircle2 className="h-10 w-10 text-success" />
             </div>
             <h3 className="text-xl font-bold text-foreground">Pagamento Confirmado!</h3>
             <p className="text-muted-foreground mt-2">Aguarde um momento enquanto reiniciamos sua sessão...</p>
          </div>
        ) : (
          <div className="space-y-6 animate-in fade-in zoom-in-95">
            <div className="bg-white p-4 rounded-2xl mx-auto w-fit shadow-md border-4 border-muted">
              <img src={`data:image/png;base64,${pixData.encodedImage}`} alt="QR Code PIX" className="h-48 w-48" />
            </div>

            <div className="space-y-3">
               <div className="flex items-center gap-2 text-sm text-muted-foreground justify-center">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Aguardando confirmação do pagamento...
               </div>
               <Button variant="outline" onClick={copiarPix} className="w-full h-11">
                  <Copy className="h-4 w-4 mr-2" /> Copiar Código PIX
               </Button>
               <p className="text-[10px] text-center text-muted-foreground uppercase font-bold tracking-widest mt-4">
                  Pague com seu banco usando o QR Code acima
               </p>
            </div>
          </div>
        )}

        <div className="mt-8 pt-6 border-t border-border flex justify-center gap-4">
           <a href="https://wa.me/5511991327253" target="_blank" rel="noopener noreferrer" className="text-xs text-muted-foreground hover:text-primary flex items-center gap-1">
              Suporte via WhatsApp <ExternalLink className="h-3 w-3" />
           </a>
        </div>
      </Card>
    </div>
  );
}
