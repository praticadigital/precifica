import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import PageHeader from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { HandCoins, CheckCircle2, Clock, AlertCircle, CalendarDays, Wallet } from "lucide-react";
import { brl, dateBR } from "@/lib/format";
import { toast } from "sonner";
import { differenceInDays } from "date-fns";
import HelpTooltip from "@/components/HelpTooltip";

export default function Recebimentos() {
  const vendas = useLiveQuery(() => db.vendas.toArray(), []);
  const produtos = useLiveQuery(() => db.produtos.toArray(), []);
  const clientes = useLiveQuery(() => db.clientes.toArray(), []);
  
  const [activeTab, setActiveTab] = useState("pendentes");
  const [filtroOpId, setFiltroOpId] = useState("todas");
  const operacoes = useLiveQuery(() => db.operacoes.toArray(), []);

  const pendentes = vendas?.filter(v => {
    const isPendente = v.statusPagamento === "pendente";
    const matchesOp = filtroOpId === "todas" || String(v.operacaoId) === filtroOpId;
    return isPendente && matchesOp;
  }).sort((a,b) => (a.dataVencimento || Infinity) - (b.dataVencimento || Infinity)) || [];

  const pagosALongPrazo = vendas?.filter(v => {
    const isPagoLongo = v.dataPagamento && v.dataPagamento !== v.data;
    const matchesOp = filtroOpId === "todas" || String(v.operacaoId) === filtroOpId;
    return isPagoLongo && matchesOp;
  }).sort((a,b) => b.dataPagamento! - a.dataPagamento!) || [];

  const [openDialog, setOpenDialog] = useState(false);
  const [vendaSelecionada, setVendaSelecionada] = useState<any>(null);
  const [modoBaixa, setModoBaixa] = useState<"total" | "parcial">("total");
  const [valorPagoStr, setValorPagoStr] = useState("");
  const [novaDataVenc, setNovaDataVenc] = useState("");

  const abrirPainelBaixa = (v: any) => {
    setVendaSelecionada(v);
    setModoBaixa("total");
    setValorPagoStr(v.total.toFixed(2).replace(".", ","));
    setNovaDataVenc("");
    setOpenDialog(true);
  };

  const processarBaixa = async () => {
    if (!vendaSelecionada) return;
    
    if (modoBaixa === "total") {
      await db.vendas.update(vendaSelecionada.id, {
        statusPagamento: "pago",
        dataPagamento: Date.now()
      });
      toast.success("Pagamento integral confirmado!");
    } else {
      const vPago = parseFloat(valorPagoStr.replace(",", "."));
      if (isNaN(vPago) || vPago <= 0 || vPago >= vendaSelecionada.total) {
        return toast.error("Valor numérico inválido para baixa parcial.");
      }
      if (!novaDataVenc) {
        return toast.error("Informe a nova data para o saldo restante!");
      }

      const restante = vendaSelecionada.total - vPago;

      await db.transaction('rw', db.vendas, async () => {
        // Atualiza a venda original para o valor pago e dá baixa
        await db.vendas.update(vendaSelecionada.id, {
           total: vPago,
           statusPagamento: "pago",
           dataPagamento: Date.now()
        });

        // Clona um registro novo com a diferença
        await db.vendas.add({
           ...vendaSelecionada,
           id: undefined,
           quantidade: 0, // 0 para evitar inflar relatório de produtos entregues/vendidos
           total: restante,
           statusPagamento: "pendente",
           dataPagamento: undefined,
           dataVencimento: new Date(novaDataVenc + "T12:00:00").getTime(),
           isParcela: true,
           parcelaInfo: "SALDO"
        } as any);

      });

      toast.success("Baixa parcial registrada. O saldo restante foi reagendado!");
    }
    
    setOpenDialog(false);
    setVendaSelecionada(null);
  };

  const getStatusVisual = (vencimento: number) => {
    const hoje = Date.now();
    const dias = differenceInDays(vencimento, hoje);
    
    if (dias < 0) {
      return { 
        texto: `Atrasado há ${Math.abs(dias)} dias`, 
        cor: "text-destructive font-black bg-destructive/10",
        icone: <AlertCircle className="h-4 w-4" />
      };
    } else if (dias === 0) {
      return { 
        texto: "Vence hoje!", 
        cor: "text-orange-600 font-black bg-orange-100",
        icone: <Clock className="h-4 w-4" />
      };
    } else {
      return { 
        texto: `Vence em ${dias} dias`, 
        cor: "text-muted-foreground bg-muted font-medium",
        icone: <Clock className="h-4 w-4" />
      };
    }
  };

  const totalPendente = pendentes.reduce((s, v) => s + v.total, 0);

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Entradas de Caixa"
        description="Controle os boletos e fiados que estão pendentes de recebimento"
        tutorialId="entradas"
      />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-muted/30 p-2 rounded-xl mb-4">
           <TabsList className="grid grid-cols-2 bg-muted/50 p-1 h-auto min-h-11 rounded-lg w-full sm:w-[300px]">
             <TabsTrigger value="pendentes" className="rounded-md data-[state=active]:bg-card data-[state=active]:shadow-sm flex items-center gap-1">A Receber <HelpTooltip content="Vendas feitas a prazo que ainda não foram pagas pelo cliente." /></TabsTrigger>
             <TabsTrigger value="historico" className="rounded-md data-[state=active]:bg-card data-[state=active]:shadow-sm flex items-center gap-1">Recebidas <HelpTooltip content="Pagamentos que já foram confirmados manualmente." /></TabsTrigger>
           </TabsList>
           
           {operacoes && operacoes.length > 0 && (
              <Select value={filtroOpId} onValueChange={setFiltroOpId}>
                <SelectTrigger className="w-full sm:w-[200px] h-11 bg-card border-none shadow-sm">
                  <SelectValue placeholder="Todas as Unidades" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todas">Todas as Unidades</SelectItem>
                  {operacoes.map(op => (
                    <SelectItem key={op.id} value={String(op.id)}>{op.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
           )}
        </div>

        <TabsContent value="pendentes" className="mt-0 outline-none">
          <div className="flex bg-card p-4 rounded-xl border border-destructive/20 items-center justify-between shadow-sm mb-6 max-w-xl mx-auto">
             <div>
               <p className="text-sm font-bold text-destructive uppercase tracking-wider mb-1 flex items-center gap-1">Montante na Rua (Fiado) <HelpTooltip content="Soma de todas as vendas a prazo que ainda estão pendentes de pagamento." /></p>
               <p className="text-3xl font-black text-destructive">{brl(totalPendente)}</p>
             </div>
             <HandCoins className="h-10 w-10 text-destructive opacity-30" />
          </div>

          <Card className="card-surface p-2 sm:p-4 max-w-3xl mx-auto border-none shadow-sm">
             {pendentes.length === 0 ? (
               <div className="p-16 text-center text-muted-foreground font-medium">Nenhum cliente está devendo dinheiro a prazo agora. Dinheiro 100% no bolso.</div>
             ) : (
               <div className="grid gap-3">
                 {pendentes.map(v => {
                   const c = clientes?.find(x => x.id === v.clienteId);
                   const p = produtos?.find(x => x.id === v.produtoId);
                   const status = getStatusVisual(v.dataVencimento || 0);

                   return (
                     <div key={v.id} className="p-4 bg-muted/20 border rounded-xl hover:border-primary/20 transition-all flex flex-col md:flex-row gap-4 justify-between items-start md:items-center">
                        <div className="flex-1">
                           <p className="font-black text-lg text-foreground truncate">{c?.nome || "Cliente Removido"}</p>
                           <p className="text-xs font-bold text-muted-foreground uppercase">{p?.nome}</p>
                           <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mt-3">
                              <div className="bg-background border rounded px-2 py-1 flex items-center gap-2">
                                <span className="text-[10px] uppercase font-bold text-muted-foreground">Venda:</span>
                                <span className="text-xs font-black">{dateBR(v.data)}</span>
                              </div>
                              <div className="bg-background border rounded px-2 py-1 flex items-center gap-2">
                                <span className="text-[10px] uppercase font-bold text-muted-foreground">Qtd:</span>
                                <span className="text-xs font-black">{(v as any).isParcela ? '---' : `${v.quantidade} un`}</span>
                              </div>
                           </div>
                           <div className={`mt-3 flex max-w-max items-center gap-2 px-2.5 py-1 rounded-full text-xs ${(v as any).isParcela ? 'text-blue-600 bg-blue-100' : status.cor}`}>
                             {status.icone} {(v as any).isParcela ? `${(v as any).parcelaInfo === "SALDO" ? "SALDO" : `PARCELA ${(v as any).parcelaInfo}`}: ${status.texto}` : status.texto}
                           </div>

                        </div>

                        <div className="flex w-full md:w-auto items-center justify-between md:flex-col gap-3 shrink-0 bg-background/50 p-3 md:p-0 rounded-lg md:bg-transparent">
                           <div className="text-left md:text-right">
                              <p className="text-[10px] uppercase font-bold text-muted-foreground">Valor Cobrado</p>
                              <p className="text-2xl font-black text-primary">{brl(v.total)}</p>
                           </div>
                           <Button onClick={() => abrirPainelBaixa(v)} className="bg-success hover:bg-success/90 font-bold shrink-0">
                             <CheckCircle2 className="h-4 w-4 mr-2" /> Dar Baixa
                           </Button>
                        </div>
                     </div>
                   )
                 })}
               </div>
             )}
          </Card>
        </TabsContent>

        <TabsContent value="historico" className="mt-0 outline-none max-w-3xl mx-auto">
           <Card className="card-surface p-2 sm:p-4 border-none shadow-sm">
             {pagosALongPrazo.length === 0 ? (
               <div className="p-16 text-center text-muted-foreground font-medium">Nenhum histórico de recebimentos aqui.</div>
             ) : (
               <div className="grid gap-2">
                 {pagosALongPrazo.map(v => {
                   const c = clientes?.find(x => x.id === v.clienteId);
                   return (
                     <div key={v.id} className="p-3 bg-muted/10 border rounded-lg flex items-center justify-between">
                       <div>
                         <p className="font-bold text-sm">{c?.nome}</p>
                         <p className="text-xs text-muted-foreground">Recebido em: {dateBR(v.dataPagamento!)}</p>
                       </div>
                       <p className="font-black text-success">{brl(v.total)}</p>
                     </div>
                   )
                 })}
               </div>
             )}
           </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={openDialog} onOpenChange={setOpenDialog}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Wallet className="h-5 w-5 text-success" /> Receber Pagamento</DialogTitle>
            <DialogDescription>
              {vendaSelecionada && (
                <span>Cliente: <strong className="text-foreground">{clientes?.find(c => c.id === vendaSelecionada.clienteId)?.nome}</strong> - Dívida atual: <strong className="text-destructive font-black">{brl(vendaSelecionada.total)}</strong></span>
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="flex bg-muted/50 p-1 rounded-xl border border-border/50">
              <button 
                className={`flex-1 p-2 rounded-lg text-xs font-bold transition-colors ${modoBaixa === 'total' ? 'bg-success text-white shadow' : 'text-muted-foreground hover:bg-muted'}`}
                onClick={() => setModoBaixa("total")}
              >
                Receber Valor Total
              </button>
              <button 
                className={`flex-1 p-2 rounded-lg text-xs font-bold transition-colors ${modoBaixa === 'parcial' ? 'bg-primary text-primary-foreground shadow' : 'text-muted-foreground hover:bg-muted'}`}
                onClick={() => setModoBaixa("parcial")}
              >
                Pagamento Parcial (Picado)
              </button>
            </div>

            {modoBaixa === "parcial" && (
              <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2">
                <div className="bg-amber-50 p-3 rounded-lg border border-amber-200 text-amber-800 text-xs font-medium">
                   O sistema dará baixa no valor pago hoje e criará automaticamente uma nova cobrança para o saldo restante.
                </div>
                <div className="grid gap-2">
                  <Label>Valor recebido AGORA do cliente:</Label>
                  <Input 
                    placeholder="Ex: 50,00" 
                    value={valorPagoStr} 
                    onChange={e => setValorPagoStr(e.target.value)}
                    className="font-black text-primary text-xl px-4 py-6 border-2"
                  />
                </div>
                <div className="grid gap-2">
                  <Label className="flex items-center gap-1.5"><CalendarDays className="h-4 w-4" /> Nova Data p/ Receber o Restante:</Label>
                  <Input 
                    type="date"
                    value={novaDataVenc}
                    onChange={e => setNovaDataVenc(e.target.value)}
                  />
                </div>
              </div>
            )}
            {modoBaixa === "total" && (
              <div className="flex items-center justify-center p-6 bg-success/5 border border-success/20 rounded-xl">
                 <CheckCircle2 className="h-8 w-8 text-success mr-3" />
                 <div><p className="font-bold text-success text-lg">Confirmação de Baixa</p><p className="text-xs text-muted-foreground">O valor entra direto no fechamento real.</p></div>
              </div>
            )}
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenDialog(false)}>Cancelar</Button>
            <Button onClick={processarBaixa} className="font-bold">
               Dar Baixa no Sistema
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
