import { useState, useEffect } from "react";
import { criarPagamentoPix, verificarStatusPagamento } from "@/lib/asaas";
import { db, MODULOS_DISPONIVEIS } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Loader2, QrCode, Copy, CheckCircle2, AlertCircle, ExternalLink, Users, X } from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase";
import { brl, maskPhone, maskCPF, maskCNPJ } from "@/lib/format";

export default function RenovacaoModal({ forceOpen, onClose }: { forceOpen?: boolean; onClose?: () => void } = {}) {
  const [isOpen, setIsOpen] = useState(false);
  const [configPlanos, setConfigPlanos] = useState<any>(null);
  const user = JSON.parse(localStorage.getItem("precifica_user") || "{}");
  const initPlano = typeof user.plano === "string" ? user.plano : "basico";
  const [selectedPlan, setSelectedPlan] = useState<"basico" | "intermediario" | "empresarial">(initPlano as any);
  const [userCount, setUserCount] = useState(0);
  const [step, setStep] = useState<"plan" | "data" | "payment">("plan");
  const [loading, setLoading] = useState(false);
  const [pixData, setPixData] = useState<any>(null);
  const [status, setStatus] = useState<"IDLE" | "PENDING" | "SUCCESS">("IDLE");
  
  // Payer data
  const [nome, setNome] = useState("");
  const [razaoSocial, setRazaoSocial] = useState("");
  const [tipoPessoa, setTipoPessoa] = useState<"PF" | "PJ">("PF");
  const faturamento = (() => {
    try { return JSON.parse(localStorage.getItem("precifica_faturamento") || "{}"); } catch { return {}; }
  })();
  const [cpf, setCpf] = useState(faturamento.cpf || "");
  const [telefone, setTelefone] = useState(faturamento.telefone || user.whatsapp || user.user_metadata?.phone || "");
  const [loadingLookup, setLoadingLookup] = useState(false);

  const isExpired = user.expiresAt && user.expiresAt < Date.now();

  useEffect(() => {
    if ((isExpired || forceOpen) && user.role === "admin") {
      setIsOpen(true);
      carregarDadosCobranca();
    } else {
      setIsOpen(false);
    }
  }, [isExpired, user.role, forceOpen]);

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
        .eq("admin_id", user.id)
        .eq("status", "active");

      setUserCount(count || 0);
      
      // Pré-preencher nome do usuário se disponível
      if (user.full_name) setNome(user.full_name);
    } catch (e) {
      console.error("Erro ao carregar dados de cobrança");
    }
  };

  const getValorTotal = () => {
    if (!configPlanos) return 0;
    const p = configPlanos[selectedPlan];
    return p.valor + (userCount * p.valorUsuarioExtra);
  };

  const buscarCNPJ = async (val: string) => {
    const clean = val.replace(/\D/g, "");
    if (clean.length !== 14) return;
    setLoadingLookup(true);
    try {
      const res = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${clean}`);
      if (res.ok) {
        const data = await res.json();
        setNome(data.nome_fantasia || data.razao_social);
        setRazaoSocial(data.razao_social);
        toast.success("Dados da empresa localizados!");
      }
    } catch (e) {
      console.error("Erro ao buscar CNPJ");
    } finally {
      setLoadingLookup(false);
    }
  };

  const handleGerarPix = async () => {
    const cleanDoc = cpf.replace(/\D/g, "");
    const cleanPhone = telefone.replace(/\D/g, "");

    if (!nome.trim() || !cleanDoc || !cleanPhone) {
      return toast.error("Preencha todos os dados para continuar");
    }

    if (tipoPessoa === "PF" && cleanDoc.length !== 11) return toast.error("CPF Inválido");
    if (tipoPessoa === "PJ" && cleanDoc.length !== 14) return toast.error("CNPJ Inválido");

    setLoading(true);
    try {
      const valor = getValorTotal();
      const data = await criarPagamentoPix(valor, {
        name: tipoPessoa === "PJ" ? (razaoSocial || nome) : nome,
        cpfCnpj: cleanDoc,
        email: user.email || "",
        phone: cleanPhone
      });
      setPixData(data);
      setStatus("PENDING");
      setStep("payment");
      localStorage.setItem("precifica_faturamento", JSON.stringify({ cpf, telefone }));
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
            // Calcula próximo vencimento: mês seguinte mantendo o dia se possível
            novaData.setMonth(novaData.getMonth() + 1);
            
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
            
            toast.success("Pagamento confirmado! Licença renovada para o próximo mês.", {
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

  const handleClose = () => {
    setIsOpen(false);
    if (onClose) onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
      <Card className="w-full max-w-2xl p-6 md:p-8 shadow-2xl border-primary/20 animate-in zoom-in-95 duration-300 relative overflow-y-auto max-h-[95vh]">
        <button onClick={handleClose} className="absolute top-4 right-4 text-muted-foreground hover:text-foreground">
          <X className="h-5 w-5" />
        </button>
        <div className="text-center mb-8">
          <div className="h-16 w-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="h-8 w-8 text-primary" />
          </div>
          <h2 className="text-2xl font-black text-foreground">
            {isExpired ? "Sua licença expirou" : "Sua conta está em período de teste"}
          </h2>
          <p className="text-muted-foreground mt-2 px-4">
            {isExpired 
              ? "Renove agora para continuar gerenciando sua produção e vendas." 
              : "Assine agora para garantir a continuidade da sua gestão após o período de teste."}
          </p>
        </div>

        {step === "plan" && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(["basico", "intermediario", "empresarial"] as const).map((pKey) => {
                const p = configPlanos?.[pKey];
                if (!p) return null;
                const isSelected = selectedPlan === pKey;
                return (
                  <button
                    key={pKey}
                    onClick={() => setSelectedPlan(pKey)}
                    className={`p-3 relative rounded-xl border-2 transition-all flex flex-col items-center gap-1 text-center ${
                      isSelected ? "border-primary bg-primary/5 ring-4 ring-primary/10" : "border-border bg-card hover:bg-secondary/30"
                    }`}
                  >
                    <span className="text-[10px] font-black uppercase tracking-tight opacity-60">{p.nome}</span>
                    <span className="text-sm font-black">{brl(p.valor)}</span>
                    
                    <div className="flex flex-col gap-1 mt-2 text-left w-full border-t border-border/50 pt-2">
                      {MODULOS_DISPONIVEIS.filter(m => p.modulos?.includes(m.id)).map(mod => (
                        <span key={mod.id} className="text-[10px] text-muted-foreground flex items-center gap-1.5 leading-tight">
                          <CheckCircle2 className="h-3 w-3 text-success shrink-0" />
                          <span>{mod.label}</span>
                        </span>
                      ))}
                    </div>
                    
                    {isSelected && <CheckCircle2 className="absolute top-2 right-2 h-4 w-4 text-primary" />}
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
            
            <Button onClick={() => setStep("data")} className="w-full h-12 text-lg font-bold shadow-lg shadow-primary/20">
              Continuar para Pagamento
            </Button>
          </div>
        )}

        {step === "data" && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
             <div className="p-4 bg-primary/5 rounded-xl border border-primary/10">
                <p className="text-xs text-primary font-bold uppercase tracking-wider mb-1">Resumo do Pedido</p>
                <div className="flex justify-between items-center">
                   <span className="text-sm font-medium">{configPlanos?.[selectedPlan]?.nome} + {userCount} usuários</span>
                   <span className="text-lg font-black">{brl(getValorTotal())}</span>
                </div>
             </div>

             <div className="flex justify-center mb-2">
                <div className="flex bg-muted p-1 rounded-lg">
                  <button 
                    onClick={() => setTipoPessoa("PF")}
                    className={cn("px-4 py-1.5 text-xs font-bold rounded-md transition-all", tipoPessoa === "PF" ? "bg-white shadow-sm text-primary" : "text-muted-foreground hover:text-foreground")}
                  >
                    Pessoa Física
                  </button>
                  <button 
                    onClick={() => setTipoPessoa("PJ")}
                    className={cn("px-4 py-1.5 text-xs font-bold rounded-md transition-all", tipoPessoa === "PJ" ? "bg-white shadow-sm text-primary" : "text-muted-foreground hover:text-foreground")}
                  >
                    Pessoa Jurídica
                  </button>
                </div>
             </div>

             <div className="space-y-4">
                <div className="space-y-2">
                   <label className="text-xs font-bold uppercase text-muted-foreground">{tipoPessoa === "PF" ? "Nome Completo" : "Nome Fantasia / Empresa"}</label>
                   <input 
                      className="w-full h-11 bg-muted/50 border border-border rounded-xl px-4 text-sm focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                      placeholder={tipoPessoa === "PF" ? "Seu nome completo" : "Nome da sua empresa"}
                      value={nome}
                      onChange={e => setNome(e.target.value)}
                   />
                </div>
                {tipoPessoa === "PJ" && (
                   <div className="space-y-2 animate-in fade-in slide-in-from-top-2">
                      <label className="text-xs font-bold uppercase text-muted-foreground">Razão Social</label>
                      <input 
                         className="w-full h-11 bg-muted/50 border border-border rounded-xl px-4 text-sm focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                         placeholder="Razão Social completa"
                         value={razaoSocial}
                         onChange={e => setRazaoSocial(e.target.value)}
                      />
                   </div>
                )}
                <div className="grid grid-cols-2 gap-4">
                   <div className="space-y-2">
                      <label className="text-xs font-bold uppercase text-muted-foreground flex items-center justify-between">
                         <span>{tipoPessoa === "PF" ? "CPF" : "CNPJ"}</span>
                         {loadingLookup && <Loader2 className="h-3 w-3 animate-spin" />}
                      </label>
                      <input 
                         className="w-full h-11 bg-muted/50 border border-border rounded-xl px-4 text-sm focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                         placeholder={tipoPessoa === "PF" ? "000.000.000-00" : "00.000.000/0000-00"}
                         value={tipoPessoa === "PF" ? maskCPF(cpf) : maskCNPJ(cpf)}
                         onChange={e => {
                            const val = e.target.value;
                            setCpf(val);
                            if (tipoPessoa === "PJ") buscarCNPJ(val);
                         }}
                      />
                   </div>
                   <div className="space-y-2">
                      <label className="text-xs font-bold uppercase text-muted-foreground">Telefone / WhatsApp</label>
                      <input 
                         className="w-full h-11 bg-muted/50 border border-border rounded-xl px-4 text-sm focus:ring-2 focus:ring-primary/20 outline-none transition-all"
                         placeholder="(00) 00000-0000"
                         value={telefone}
                         onChange={e => setTelefone(maskPhone(e.target.value))}
                      />
                   </div>
                </div>
                <div className="space-y-2">
                   <label className="text-xs font-bold uppercase text-muted-foreground">E-mail</label>
                   <input 
                      disabled
                      className="w-full h-11 bg-muted border border-border rounded-xl px-4 text-sm text-muted-foreground italic"
                      value={user.email}
                   />
                </div>
             </div>

             <div className="flex gap-3">
                <Button variant="ghost" onClick={() => setStep("plan")} className="flex-1 h-12">Voltar</Button>
                <Button onClick={handleGerarPix} disabled={loading || loadingLookup} className="flex-[2] h-12 text-lg font-bold shadow-lg shadow-primary/20">
                   {loading ? <Loader2 className="h-5 w-5 animate-spin mr-2" /> : <QrCode className="h-5 w-5 mr-2" />}
                   Gerar PIX agora
                </Button>
             </div>
          </div>
        )}

        {step === "payment" && pixData && status !== "SUCCESS" && (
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
               <Button variant="ghost" onClick={() => setStep("data")} className="w-full text-xs text-muted-foreground">
                  Alterar dados de cobrança
               </Button>
            </div>
          </div>
        )}

        {status === "SUCCESS" && (
          <div className="text-center py-8 animate-in fade-in slide-in-from-bottom-4">
             <div className="h-20 w-20 bg-success/10 rounded-full flex items-center justify-center mx-auto mb-6">
                <CheckCircle2 className="h-10 w-10 text-success" />
             </div>
             <h3 className="text-xl font-bold text-foreground">Pagamento Confirmado!</h3>
             <p className="text-muted-foreground mt-2">Aguarde um momento enquanto reiniciamos sua sessão...</p>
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
