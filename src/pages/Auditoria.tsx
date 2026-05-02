import { useState, useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, AuditoriaItem } from "@/lib/db";
import PageHeader from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScanSearch, ClipboardCheck, AlertTriangle, ArrowRightCircle, CheckCircle2 } from "lucide-react";
import { brl, dateBR, num } from "@/lib/format";
import { toast } from "sonner";
import HelpTooltip from "@/components/HelpTooltip";

export default function Auditoria() {
  const config = useLiveQuery(() => db.config.get("settings"), []);
  const produtos = useLiveQuery(() => db.produtos.toArray(), []);
  const producoes = useLiveQuery(() => db.producoes.toArray(), []);
  const operacoes = useLiveQuery(() => db.operacoes.toArray(), []);
  const auditorias = useLiveQuery(() => db.auditorias.orderBy("data").reverse().toArray(), []);

  const user = JSON.parse(localStorage.getItem("precifica_user") || "{}");

  const [activeTab, setActiveTab] = useState("lancamento");
  const [operacaoId, setOperacaoId] = useState<string>("todas");
  const [contagens, setContagens] = useState<Record<string, string>>({});

  const itemsToAudit = useMemo(() => {
    if (!produtos || !producoes) return [];
    
    if (!config?.useBatchTracking) {
      return produtos.map(p => {
         const lotes = producoes.filter(l => l.produtoId === p.id && l.estoqueRestante > 0);
         const saldo = lotes.reduce((s, l) => s + l.estoqueRestante, 0);
         const custoMedio = lotes.length > 0 ? lotes.reduce((s, l) => s + l.custoUnitario * l.estoqueRestante, 0) / saldo : 0;
         return { id: `prod_${p.id}`, produtoId: p.id, producaoId: undefined, nome: p.nome, lote: null, saldo, custo: custoMedio };
      }).filter(x => x.saldo > 0);
    } else {
      return producoes.filter(l => l.estoqueRestante > 0).map(l => {
         const p = produtos.find(x => x.id === l.produtoId);
         return { id: `lote_${l.id}`, produtoId: l.produtoId, producaoId: l.id, nome: p?.nome || "Desconhecido", lote: l.lote, saldo: l.estoqueRestante, custo: l.custoUnitario };
      });
    }
  }, [produtos, producoes, config]);

  const submeter = async () => {
    const auditItems: AuditoriaItem[] = [];
    let totalCustoDiv = 0;
    let totalDesv = 0;
    
    for (const item of itemsToAudit) {
      const valStr = contagens[item.id];
      if (valStr !== undefined && valStr !== "") {
         const fisico = parseFloat(valStr.replace(",", "."));
         if (isNaN(fisico) || fisico < 0) continue;
         
         const div = item.saldo - fisico; 
         if (div !== 0) {
            const cDiv = div * item.custo;
            auditItems.push({
               produtoId: item.produtoId,
               producaoId: item.producaoId,
               estoqueSistema: item.saldo,
               estoqueFisico: fisico,
               divergencia: div,
               custoDivergencia: cDiv
            });
            totalCustoDiv += cDiv;
            totalDesv += div;
         }
      }
    }
    
    if (auditItems.length === 0) {
       const emptyAudit = confirm("Nenhuma divergência apontada (ou nenhum campo preenchido). Deseja salvar uma auditoria perfeita/vazia?");
       if (!emptyAudit) return;
    }

    const user = JSON.parse(localStorage.getItem("precifica_user") || "{}");
    
    await db.transaction("rw", [db.producoes, db.avarias, db.auditorias], async () => {
       for (const ai of auditItems) {
          if (ai.divergencia > 0) { 
             if (ai.producaoId) {
                await db.avarias.add({
                   produtoId: ai.produtoId,
                   producaoId: ai.producaoId,
                   operacaoId: operacaoId === "todas" ? undefined : parseInt(operacaoId),
                   quantidade: ai.divergencia,
                   custoUnitario: ai.divergencia > 0 ? (ai.custoDivergencia / ai.divergencia) : 0,
                   custoTotal: ai.custoDivergencia,
                   motivo: "Desvio / Auditoria de Estoque",
                   data: Date.now()
                });
                const l = await db.producoes.get(ai.producaoId);
                if (l) await db.producoes.update(l.id!, { estoqueRestante: ai.estoqueFisico });
             } else {
                let faltante = ai.divergencia;
                const lotes = await db.producoes.where("produtoId").equals(ai.produtoId).toArray();
                const lotesOrd = lotes.filter(x => x.estoqueRestante > 0).sort((a,b) => a.data - b.data);
                
                for(const lote of lotesOrd) {
                   if (faltante <= 0) break;
                   const tira = Math.min(lote.estoqueRestante, faltante);
                   
                   await db.avarias.add({
                     produtoId: ai.produtoId,
                     producaoId: lote.id!,
                     operacaoId: operacaoId === "todas" ? undefined : parseInt(operacaoId),
                     quantidade: tira,
                     custoUnitario: lote.custoUnitario,
                     custoTotal: tira * lote.custoUnitario,
                     motivo: "Desvio / Auditoria de Estoque",
                     data: Date.now()
                   });
                   await db.producoes.update(lote.id!, { estoqueRestante: lote.estoqueRestante - tira });
                   faltante -= tira;
                }
             }
          } else {
             const ganho = Math.abs(ai.divergencia);
             if (ai.producaoId) {
                const l = await db.producoes.get(ai.producaoId);
                if (l) await db.producoes.update(l.id!, { estoqueRestante: l.estoqueRestante + ganho });
             } else {
                const lotes = await db.producoes.where("produtoId").equals(ai.produtoId).toArray();
                const lt = lotes.sort((a,b) => b.data - a.data)[0];
                if (lt) {
                   await db.producoes.update(lt.id!, { estoqueRestante: lt.estoqueRestante + ganho });
                }
             }
          }
       }
       
       await db.auditorias.add({
         data: Date.now(),
         usuarioId: user.id || "local",
         operacaoId: operacaoId === "todas" ? undefined : parseInt(operacaoId),
         itens: auditItems,
         custoTotalDivergencia: totalCustoDiv,
         unidadesDesviadas: totalDesv
       });
    });

    toast.success("Auditoria concluída! O saldo foi alinhado e avarias financeiras debitadas.");
    setContagens({});
    setActiveTab("historico");
  };

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Auditoria & Antifurto"
        description="Compare o que existe nas prateleiras contra o sistema. Diferenças gerarão prejuízos na DRE automaticamente."
        tutorialId="auditoria"
      />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="flex flex-row flex-nowrap overflow-x-auto w-full md:grid md:grid-cols-2 bg-muted/50 p-1 h-auto min-h-12 rounded-xl">
           <TabsTrigger value="lancamento" className="rounded-lg data-[state=active]:bg-card data-[state=active]:shadow-sm flex items-center gap-1">Realizar Contagem <HelpTooltip content="Inicie um censo físico para alinhar o saldo das prateleiras com o sistema." /></TabsTrigger>
           <TabsTrigger value="historico" className="rounded-lg data-[state=active]:bg-card data-[state=active]:shadow-sm flex items-center gap-1">Relatório Histórico <HelpTooltip content="Veja as divergências encontradas em auditorias passadas e seu impacto financeiro." /></TabsTrigger>
        </TabsList>

        <TabsContent value="lancamento" className="mt-0 outline-none space-y-4">
          
          <Card className="card-surface p-4 border-primary/20 bg-primary/5">
             <div className="flex items-center gap-3 text-primary mb-2">
                <ScanSearch className="h-5 w-5" />
                <h3 className="font-bold">Painel de Auditor</h3>
             </div>
             <p className="text-sm text-foreground/80 mb-4">Deixe em branco os produtos que você não quer auditar. O sistema só consertará os produtos que você digitar.</p>
             
             {operacoes && operacoes.length > 0 && (
              <div className="grid gap-2 max-w-sm">
                <Label>Onde está ocorrendo o censo?</Label>
                <Select value={operacaoId} onValueChange={setOperacaoId}>
                  <SelectTrigger className="h-11 bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todas">Geral (Responsabilidade Global)</SelectItem>
                    {operacoes.map(op => (
                      <SelectItem key={op.id} value={String(op.id)}>{op.nome}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </Card>

          <div className="grid gap-3">
             {itemsToAudit.length === 0 ? (
                <div className="p-8 text-center text-muted-foreground border border-dashed rounded-xl">
                   Nenhum saldo positivo no sistema para poder auditar.
                </div>
             ) : (
                itemsToAudit.map(item => (
                   <Card key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-border">
                      <div className="flex-1">
                         <p className="font-bold text-foreground text-lg">{item.nome}</p>
                         <p className="text-sm text-muted-foreground mt-0.5">
                            {item.lote && <span className="uppercase text-primary font-bold bg-primary/10 px-1.5 py-0.5 rounded mr-2">{item.lote}</span>}
                            Saldo atual que consta no sistema: <strong className="text-foreground">{num(item.saldo)}</strong> un.
                         </p>
                      </div>
                      <div className="w-full sm:w-48 shrink-0 relative">
                         <Label className="text-xs text-muted-foreground mb-1 block">Achei nas prateleiras:</Label>
                         <div className="relative">
                            <ArrowRightCircle className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-primary" />
                            <Input 
                               placeholder="Qtd real..."
                               className="pl-9 h-11 text-lg font-bold"
                               value={contagens[item.id] ?? ""}
                               onChange={e => setContagens({...contagens, [item.id]: e.target.value})}
                               inputMode="decimal"
                            />
                         </div>
                      </div>
                   </Card>
                ))
             )}
          </div>
          
          <div className="pt-4 sticky bottom-6 sm:bottom-0 z-10 bg-background/80 backdrop-blur-md p-4 -mx-4 sm:mx-0 sm:p-0 border-t sm:border-0 border-border">
             <Button onClick={submeter} className="w-full h-14 text-xl shadow-xl shadow-primary/20">Finalizar Contagem Mestra</Button>
          </div>

        </TabsContent>

        <TabsContent value="historico" className="mt-0 outline-none">
          <div className="grid gap-4">
             {auditorias?.length === 0 && (
                <div className="text-center p-12 border border-dashed rounded-xl bg-muted/10">
                   <ClipboardCheck className="h-10 w-10 mx-auto text-muted-foreground opacity-30 mb-2" />
                   <p className="text-muted-foreground">Nenhuma auditoria realizada ainda.</p>
                </div>
             )}
             
             {auditorias?.map(a => {
                const op = operacoes?.find(o => o.id === a.operacaoId);
                const hasLoss = a.custoTotalDivergencia > 0;
                
                return (
                   <Card key={a.id} className="overflow-hidden border-border">
                      <div className={`p-4 border-b ${hasLoss ? "bg-destructive/5 border-destructive/20" : "bg-success/5 border-success/20"}`}>
                         <div className="flex justify-between items-start">
                            <div>
                               <p className="font-black text-lg">{dateBR(a.data)}</p>
                               <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                                  {op ? `Operação: ${op.nome}` : "Operação Global"}
                               </span>
                            </div>
                            <div className="text-right">
                               <p className="text-[10px] uppercase font-bold text-muted-foreground">Prejuízo Constatado</p>
                               <p className={`font-black text-xl ${hasLoss ? "text-destructive" : "text-success"}`}>{brl(a.custoTotalDivergencia)}</p>
                            </div>
                         </div>
                      </div>
                      
                      {a.itens.length > 0 ? (
                         <div className="divide-y divide-border">
                            {a.itens.map((it, idx) => {
                               const prod = produtos?.find(p => p.id === it.produtoId);
                               const isLoss = it.divergencia > 0;
                               return (
                                  <div key={idx} className="p-3 sm:px-4 flex justify-between items-center bg-card hover:bg-muted/30">
                                     <div>
                                        <p className="text-sm font-bold text-foreground">{prod?.nome}</p>
                                        <p className="text-[10px] text-muted-foreground">
                                           Sistema: {num(it.estoqueSistema)} → Físico: {num(it.estoqueFisico)}
                                        </p>
                                     </div>
                                     <div className="text-right flex items-center gap-2">
                                        <div className={`text-xs font-bold px-2 py-1 rounded-md ${isLoss ? "bg-destructive/10 text-destructive" : "bg-success/10 text-success"}`}>
                                           {isLoss ? "-" : "+"}{num(Math.abs(it.divergencia))} un
                                        </div>
                                     </div>
                                  </div>
                               )
                            })}
                         </div>
                      ) : (
                         <div className="p-4 text-sm text-center text-muted-foreground">Auditoria sem divergências! Tudo certo.</div>
                      )}
                   </Card>
                )
             })}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
