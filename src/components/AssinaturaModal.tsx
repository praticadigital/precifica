import { useState, useEffect } from "react";
import { db } from "@/lib/db";
import { getSupabaseClient } from "@/lib/supabase";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { brl } from "@/lib/format";
import { CreditCard, CalendarDays, Users, Package, ArrowUpCircle, RefreshCw, X } from "lucide-react";
import UpgradeModal from "./UpgradeModal";

export default function AssinaturaModal({ isOpen, onClose, onRenovar }: { isOpen: boolean; onClose: () => void; onRenovar: () => void }) {
  const [perfilReal, setPerfilReal] = useState<any>(null);
  const [configPlanos, setConfigPlanos] = useState<any>(null);
  const [userCount, setUserCount] = useState(0);
  const [showUpgrade, setShowUpgrade] = useState(false);

  const user = JSON.parse(localStorage.getItem("precifica_user") || "{}");
  
  useEffect(() => {
    if (isOpen) {
      carregarDados();
    }
  }, [isOpen]);

  const carregarDados = async () => {
    try {
      const config = await db.configSistema.get("config");
      setConfigPlanos(config?.planos || {
        basico: { nome: "Básico", valor: 49.90, valorUsuarioExtra: 0 },
        intermediario: { nome: "Intermediário", valor: 99.90, valorUsuarioExtra: 15 },
        empresarial: { nome: "Empresarial", valor: 199.90, valorUsuarioExtra: 10 }
      });

      const supabase = await getSupabaseClient();
      if (!supabase || !user.id) return;

      // BUSCA REAL DO BANCO (Ignora cache local para assinatura)
      const { data: profile } = await supabase
        .from("perfis")
        .select("*")
        .eq("id", user.id)
        .single();
      
      if (profile) {
        setPerfilReal(profile);
        // Aproveita e atualiza o localStorage para outras partes do app
        const planoF = profile.modulos_custom?.plano || profile.plano;
        const updated = { 
          ...user, 
          full_name: profile.full_name,
          plano: planoF,
          expiresAt: profile.expiresAt,
          status: profile.status,
          subscriptionStart: profile.subscriptionStart || profile.created_at,
          modulos_custom: profile.modulos_custom
        };
        localStorage.setItem("precifica_user", JSON.stringify(updated));
      }

      const { count } = await supabase
        .from("perfis")
        .select("*", { count: "exact", head: true })
        .eq("admin_id", user.id)
        .eq("status", "active");

      setUserCount(count || 0);
    } catch (e) {
      console.error("Erro ao carregar dados de assinatura", e);
    }
  };

  if (!isOpen) return null;

  const planoFinal = perfilReal?.modulos_custom?.plano || perfilReal?.plano || user.modulos_custom?.plano || user.plano;
  
  // Se planoFinal for um objeto (erro comum de persistência), extrai o ID se houver
  const planoID = typeof planoFinal === 'object' && planoFinal !== null 
    ? (planoFinal.id || planoFinal.nome || "intermediario") 
    : (planoFinal || "intermediario");
    
  const planoAtual = String(planoID).toLowerCase();
  const isSemPlano = !planoFinal || typeof planoFinal !== "string" || planoAtual === "null";
  const planoInfo = configPlanos?.[planoAtual];

  const rawStart = perfilReal?.subscriptionStart || user.subscriptionStart || perfilReal?.created_at || user.created_at;
  const dataInicio = rawStart ? new Date(rawStart).toLocaleDateString("pt-BR") : "Não identificada";
  const dataVencimento = (perfilReal?.expiresAt || user.expiresAt) ? new Date(perfilReal?.expiresAt || user.expiresAt).toLocaleDateString("pt-BR") : "Não identificada";

  const valorBase = planoInfo?.valor || 0;
  const valorExtra = (planoInfo?.valorUsuarioExtra || 0) * userCount;
  const total = valorBase + valorExtra;

  const isInTrial = (perfilReal?.subscriptionStart || user.subscriptionStart) && (Date.now() - (perfilReal?.subscriptionStart || user.subscriptionStart) < 10 * 24 * 60 * 60 * 1000);

  return (
    <>
      <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-0 md:p-4 overflow-y-auto">
        <Card className="w-full h-full md:h-auto md:max-w-md p-6 shadow-2xl border-primary/20 relative animate-in zoom-in-95 duration-300 flex flex-col">
          <button onClick={onClose} className="absolute top-4 right-4 text-muted-foreground hover:text-foreground z-10">
            <X className="h-6 w-6 md:h-5 md:w-5" />
          </button>

          <div className="flex-1 overflow-y-auto pr-1 custom-scrollbar">
            <div className="text-center mb-6 mt-4">
              <div className="h-12 w-12 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-3">
                <CreditCard className="h-6 w-6 text-primary" />
              </div>
              <h2 className="text-xl font-black text-foreground">Sua Assinatura</h2>
              <p className="text-xs text-muted-foreground mt-1">Detalhes do seu plano atual</p>
            </div>

            <div className="space-y-4">
              <div className="bg-secondary/30 p-4 rounded-xl border border-border space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground flex items-center gap-2">
                    <Package className="h-4 w-4" /> Plano Escolhido
                  </span>
                  <span className="font-black uppercase text-primary text-right">
                    {isSemPlano && isInTrial ? "PERÍODO EXPERIMENTAL" : (planoInfo?.nome || planoAtual)}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground flex items-center gap-2">
                    <CalendarDays className="h-4 w-4" /> Início
                  </span>
                  <span className="font-bold text-sm">{dataInicio}</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground flex items-center gap-2">
                    <CalendarDays className="h-4 w-4 text-orange-500" /> Próx. Vencimento
                  </span>
                  <span className="font-bold text-sm">{dataVencimento}</span>
                </div>
              </div>

              {!isInTrial && (
                <div className="bg-primary/5 p-4 rounded-xl border border-primary/10 space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-primary mb-2">Composição do Valor</p>
                  
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-muted-foreground">Valor do Plano</span>
                    <span className="font-bold">{brl(valorBase)}</span>
                  </div>
                  
                  {userCount > 0 && (
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-muted-foreground flex items-center gap-1">
                        <Users className="h-3 w-3" /> {userCount} Equipe (Ativos)
                      </span>
                      <span className="font-bold text-orange-600">+{brl(valorExtra)}</span>
                    </div>
                  )}

                  <div className="pt-2 mt-2 border-t border-primary/10 flex justify-between items-center">
                    <span className="font-black text-sm">Total Próx. Fatura</span>
                    <span className="text-lg font-black text-primary">{brl(total)}</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-3 pt-4 border-t border-border">
            <Button onClick={() => { onClose(); onRenovar(); }} className="w-full h-12 font-black shadow-lg shadow-primary/20 rounded-xl">
              <RefreshCw className="h-4 w-4 mr-2" /> {isInTrial ? "Assinar Agora" : "Renovar Plano Agora"}
            </Button>
            
            <Button variant="ghost" onClick={() => setShowUpgrade(true)} className="w-full text-xs text-muted-foreground hover:text-primary font-bold">
              <ArrowUpCircle className="h-4 w-4 mr-1" /> Trocar de Plano
            </Button>
          </div>
        </Card>
      </div>

      <UpgradeModal 
        isOpen={showUpgrade} 
        onClose={() => setShowUpgrade(false)} 
        configPlanos={configPlanos}
        planoAtual={planoAtual}
        isInTrial={!!isInTrial}
        user={user}
      />
    </>
  );
}
