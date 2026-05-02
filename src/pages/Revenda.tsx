import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, Produto, Receita, ReceitaItem, custoReceita } from "@/lib/db";
import { trackDeletion } from "@/lib/sync";
import PageHeader from "@/components/PageHeader";
import { ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { Combobox } from "@/components/ui/combobox";
import { 
  Plus, 
  Factory, 
  Trash2, 
  Beaker, 
  ChevronRight, 
  Calendar,
  Layers,
  Calculator,
  AlertCircle,
  Package,
  Truck,
  Download,
  Pencil
} from "lucide-react";
import { brl, dateBR, num } from "@/lib/format";
import { generatePDF } from "@/lib/reports";
import { toast } from "sonner";
import HelpTooltip from "@/components/HelpTooltip";
import { 
  format, 
  isSameDay, 
  startOfWeek, 
  endOfWeek, 
  startOfMonth, 
  endOfMonth 
} from "date-fns";

export default function Revenda() {
  const config = useLiveQuery(() => db.config.get("settings"), []);
  const activeUser = JSON.parse(localStorage.getItem("precifica_user") || "{}");
  const isMasterOrAdmin = activeUser.role === "admin" || activeUser.role === "master";
  const pList = activeUser.permissoes || [];
  
  const canLancamento = isMasterOrAdmin || pList.includes("revenda_lancamento");
  const canEstoque = isMasterOrAdmin || pList.includes("revenda_estoque");
  const canHistorico = isMasterOrAdmin || pList.includes("revenda_historico");

  const temAcessoTotal = canLancamento && canEstoque && canHistorico;

  const produtos = useLiveQuery(() => db.produtos.toArray(), []);
  const receitas = useLiveQuery(() => db.receitas.toArray(), []);
  const insumos = useLiveQuery(() => db.insumos.toArray(), []);
  const producoes = useLiveQuery(() => db.producoes.orderBy("data").reverse().toArray(), []);
  const avarias = useLiveQuery(() => db.avarias.toArray(), []);
  const operacoes = useLiveQuery(() => db.operacoes.toArray(), []);

  const [openFab, setOpenFab] = useState(false);
  const [produtoSel, setProdutoSel] = useState<Produto | null>(null);
  const [activeTab, setActiveTab] = useState(canEstoque ? "estoque" : canLancamento ? "lancamento" : "historico");
  const [selectedOpId, setSelectedOpId] = useState<string>("todas");

  // Transferência Dinâmica
  const [openTransf, setOpenTransf] = useState(false);
  const [transfDestinoId, setTransfDestinoId] = useState("");
  const [transfQtd, setTransfQtd] = useState("");
  const [transfOrigem, setTransfOrigem] = useState<{produtoId: number; operacaoId?: number; saldoTotal: number; produtoNome: string} | null>(null);

  // Compras form
  const [lote, setLote] = useState("");
  const [qtdFab, setQtdFab] = useState("");
  const [fabOperacaoId, setFabOperacaoId] = useState<string>(localStorage.getItem("precifica_last_op") || "");
  const [custoCompra, setCustoCompra] = useState("");
  const [precoVendaNovo, setPrecoVendaNovo] = useState("");

  // Edição de Lote
  const [loteParaEditar, setLoteParaEditar] = useState<any>(null);

  const salvarCompra = async () => {
    if (!produtoSel?.id) return;
    const qValue = parseFloat(qtdFab.replace(",", ".")) || 0;
    if (!qValue) return toast.error("Informe a quantidade");
    
    const finalTotal = parseFloat(custoCompra.replace(",", ".")) || 0;
    const custoUnFinal = qValue > 0 ? finalTotal / qValue : 0;
    
    const prodData = {
      produtoId: produtoSel.id,
      lote,
      quantidade: qValue,
      custoUnitario: custoUnFinal,
      custoTotal: finalTotal,
      data: loteParaEditar ? loteParaEditar.data : Date.now(),
      usuarioId: activeUser.id,
      operacaoId: fabOperacaoId ? parseInt(fabOperacaoId) : undefined,
      estoqueRestante: qValue,
    };

    const pv = parseFloat(precoVendaNovo.replace(",", "."));
    if (!isNaN(pv) && pv > 0 && pv !== produtoSel.precoVendaSugerido) {
      await db.produtos.update(produtoSel.id, { precoVendaSugerido: pv });
    }

    if (loteParaEditar) {
      const diff = qValue - loteParaEditar.quantidade;
      const novoEstoqueRestante = loteParaEditar.estoqueRestante + diff;
      
      if (novoEstoqueRestante < 0) {
        return toast.error("A nova quantidade é menor do que o que já foi vendido deste lote!");
      }

      await db.producoes.update(loteParaEditar.id, {
        lote,
        quantidade: qValue,
        custoUnitario: custoUnFinal,
        custoTotal: finalTotal,
        operacaoId: fabOperacaoId ? parseInt(fabOperacaoId) : undefined,
        estoqueRestante: novoEstoqueRestante,
      });
      toast.success("Lote atualizado com sucesso!");
    } else {
      await db.producoes.add(prodData);
      toast.success(`Lote ${lote} registrado com sucesso!`);
    }
    
    setOpenFab(false);
    setLoteParaEditar(null);
    if (temAcessoTotal && !loteParaEditar) {
      setActiveTab("historico");
    }
  };

  const excluirCompra = async (id: number) => {
    if (!isAdmin) {
      const loteObj = await db.producoes.get(id);
      await db.solicitacoes.add({
        tipo: "excluir_compra_revenda",
        dados: { id, loteObj },
        usuarioId: activeUser.id,
        usuarioNome: activeUser.email,
        data: Date.now(),
        status: "pendente"
      });
      return toast.info("Solicitação de exclusão enviada para aprovação.");
    }
    const lote = await db.producoes.get(id);
    if (!lote) return;
    
    if (lote.estoqueRestante < lote.quantidade) {
      if (!confirm("Este lote já possui vendas vinculadas. Excluir o lote pode deixar o histórico de vendas inconsistente. Deseja continuar?")) return;
    } else {
      if (!confirm("Tem certeza que deseja excluir este lançamento de compra?")) return;
    }

    await trackDeletion("producoes", id);
    await db.producoes.delete(id);
    toast.success("Lote excluído com sucesso!");
  };

  const exportarEstoque = async () => {
     const estConsolidado: Record<string, { produto: string; operacao: string; saldo: number }> = {};
     
     producoes?.forEach(l => {
       if (l.estoqueRestante <= 0) return;
       const prod = produtos?.find(p => p.id === l.produtoId);
       if (!prod || prod.tipo !== "revenda") return;

       const op = operacoes?.find(o => o.id === l.operacaoId);
       if (selectedOpId !== "todas" && String(l.operacaoId) !== selectedOpId) return;

       const opLabel = (operacoes?.length ?? 0) > 0 ? (op?.nome || "Sem Local") : "";
       const key = `${l.produtoId}_${l.operacaoId}`;
       if (!estConsolidado[key]) {
         estConsolidado[key] = { produto: prod.nome, operacao: opLabel, saldo: 0 };
       }
       estConsolidado[key].saldo += l.estoqueRestante;
     });

     const data = Object.values(estConsolidado).map(it => [it.produto, it.operacao, `${num(it.saldo)} un`]);
     if (data.length === 0) return toast.error("Nada para exportar.");

     await generatePDF({
        title: "Relatório de Estoque de Revenda",
        subtitle: `Unidade: ${selectedOpId === "todas" ? "Todas" : operacoes?.find(o => String(o.id) === selectedOpId)?.nome}`,
        filename: `estoque-${new Date().toISOString().split('T')[0]}`,
        columns: ["Produto", "Unidade", "Saldo Atual"],
        data: data
     });
  };

  const salvarTransferencia = async () => {
    if (!transfOrigem) return;
    const destId = parseInt(transfDestinoId);
    if (!destId) return toast.error("Selecione a loja de destino.");
    
    const qtdReq = parseFloat(transfQtd.replace(",", ".")) || 0;
    if (qtdReq <= 0 || qtdReq > transfOrigem.saldoTotal) {
      return toast.error("Quantidade inválida ou maior que o saldo disponível.");
    }

    const destOp = operacoes?.find(o => o.id === destId);
    
    // Buscar todos os lotes disponíveis da origem (FIFO)
    const lotesOrigem = producoes?.filter(l => 
      l.produtoId === transfOrigem.produtoId && 
      l.operacaoId === transfOrigem.operacaoId && 
      l.estoqueRestante > 0
    ).sort((a,b) => a.data - b.data) || [];

    await db.transaction("rw", db.producoes, async () => {
      let qtdRestante = qtdReq;
      
      for (const lote of lotesOrigem) {
        if (qtdRestante <= 0) break;
        
        const abatido = Math.min(lote.estoqueRestante, qtdRestante);
        
        // Cria no destino
        await db.producoes.add({
          produtoId: lote.produtoId,
          lote: lote.lote + "-T",
          isTransfer: true,
          quantidade: abatido,
          custoUnitario: lote.custoUnitario,
          custoTotal: lote.custoUnitario * abatido,
          data: Date.now(),
          operacaoId: destId,
          usuarioId: activeUser.id,
          validade: lote.validade,
          estoqueRestante: abatido
        });

        // Debita na origem
        await db.producoes.update(lote.id!, {
          estoqueRestante: lote.estoqueRestante - abatido
        });
        
        qtdRestante -= abatido;
      }
    });

    toast.success(`Transferência de ${num(qtdReq)} un para ${destOp?.nome} concluída!`);
    setOpenTransf(false);
  };

  const isAdmin = ["admin", "master"].includes(activeUser.role);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader
          title="Compras & Revenda"
          description={isAdmin ? "Entrada de mercadorias, gestão de pacotes e fardos" : "Registro de entradas de mercadorias"}
          tutorialId="revenda"
        />
        
        {operacoes && operacoes.length > 0 && (
          <div className="flex flex-col gap-1.5 w-full md:w-64">
            <Label className="text-xs text-muted-foreground font-bold uppercase tracking-widest pl-1">Visualizar Unidade:</Label>
            <div className="flex gap-2">
              <Select value={selectedOpId} onValueChange={setSelectedOpId}>
                <SelectTrigger className="h-11 bg-card border-none ring-1 ring-border shadow-sm flex-1">
                  <SelectValue placeholder="Todas as Unidades" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todas">🏢 Todas as Unidades</SelectItem>
                  {operacoes.map(op => (
                    <SelectItem key={op.id} value={String(op.id)}>{op.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button variant="outline" size="icon" onClick={() => exportarEstoque()} className="h-11 w-11 shadow-sm shrink-0">
                <Download className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="flex flex-row flex-nowrap overflow-x-auto w-full md:grid md:grid-cols-3 bg-muted/50 p-1 h-auto min-h-12 rounded-xl mb-4 shadow-sm border border-border/40">
          {canLancamento && <TabsTrigger value="lancamento" className="rounded-lg data-[state=active]:bg-card data-[state=active]:shadow-sm flex items-center gap-1">Nova Compra <HelpTooltip content="Registre a entrada de mercadorias compradas para revenda ou uso." /></TabsTrigger>}
          {canEstoque && <TabsTrigger value="estoque" className="rounded-lg data-[state=active]:bg-card data-[state=active]:shadow-sm flex items-center gap-1">Estoque <HelpTooltip content="Consulte o saldo atual de produtos em cada unidade da empresa." /></TabsTrigger>}
          {canHistorico && <TabsTrigger value="historico" className="rounded-lg data-[state=active]:bg-card data-[state=active]:shadow-sm flex items-center gap-1">Histórico <HelpTooltip content="Veja todas as entradas de mercadorias realizadas anteriormente." /></TabsTrigger>}
        </TabsList>

        {canLancamento && (
        <TabsContent value="lancamento" className="mt-0 outline-none">
          {produtos?.filter(p => p.tipo === "revenda").length === 0 ? (
            <Card className="card-surface p-12 text-center border-dashed shadow-sm">
              <div className="h-16 w-16 bg-muted/50 rounded-full flex items-center justify-center mx-auto mb-4">
                <ShoppingBag className="h-8 w-8 text-muted-foreground" />
              </div>
              <h3 className="text-lg font-bold mb-2">Nenhum Produto de Revenda</h3>
              <p className="text-sm text-muted-foreground max-w-sm mx-auto mb-6 leading-relaxed">
                Você ainda não cadastrou nenhum produto do tipo revenda. Vá ao Catálogo de Produtos, adicione um item e marque como <strong className="text-blue-600">"Revenda Direta"</strong> para poder registrar compras aqui.
              </p>
              <Button onClick={() => window.location.href = "/produtos"} className="shadow-lg shadow-primary/20 font-bold">
                Ir para o Catálogo de Produtos
              </Button>
            </Card>
          ) : (
          <div className="grid gap-4">
            {produtos?.filter(p => p.tipo === "revenda").map((p) => {
              const lotes = producoes?.filter((x) => x.produtoId === p.id) ?? [];
              const estoqueTotal = lotes.reduce((s, l) => s + l.estoqueRestante, 0);
              
              return (
                <Card key={p.id} className="card-surface overflow-hidden border-none shadow-sm hover:ring-1 hover:ring-primary/20 transition-all">
                  <div className="p-4 sm:p-6">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="flex items-center gap-4">
                        <div className="h-10 w-10 sm:h-12 sm:w-12 bg-primary-soft rounded-2xl flex items-center justify-center text-primary shrink-0">
                          <Package className="h-5 w-5 sm:h-6 sm:w-6" />
                        </div>
                        <div>
                          <h3 className="font-bold text-base sm:text-lg">{p.nome}</h3>
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                            <Layers className="h-3 w-3" /> Estoque Global: {num(estoqueTotal)} un
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2 mt-4 sm:mt-0 w-full sm:w-auto">
                        <Button 
                          onClick={() => {
                            setProdutoSel(p);
                            setQtdFab("");
                            setLote("C" + dateBR(Date.now()).replace(/\//g, ""));
                            setCustoCompra("");
                            setPrecoVendaNovo(p.precoVendaSugerido?.toString() || "");
                            setOpenFab(true);
                          }}
                          className="rounded-xl flex-1 md:flex-none h-11"
                        >
                          <ShoppingBag className="h-4 w-4 mr-2" /> Registrar Compra
                        </Button>
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
          )}
        </TabsContent>
        )}

        {canEstoque && (
        <TabsContent value="estoque" className="mt-0 outline-none">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 items-start">
            {(() => {
              const estConsolidado: Record<string, { produto: Produto; operacao: any; saldo: number }> = {};
              producoes?.forEach(l => {
                const op = operacoes?.find(o => o.id === l.operacaoId);
                const prod = produtos?.find(p => p.id === l.produtoId);
                if (!prod || prod.tipo !== "revenda") return;
                
                if (selectedOpId !== "todas" && String(l.operacaoId) !== selectedOpId) return;

                const key = `${l.produtoId}_${l.operacaoId}`;
                if (!estConsolidado[key]) {
                  estConsolidado[key] = { produto: prod, operacao: op, saldo: 0 };
                }
                estConsolidado[key].saldo += l.estoqueRestante;
              });

              return Object.values(estConsolidado).map((it, idx) => (
                <Card key={idx} className="p-4 border-border bg-card">
                   <div className="flex justify-between items-start mb-2">
                     <div>
                       <h3 className="font-bold">{it.produto.nome}</h3>
                       {operacoes && operacoes.length > 0 && (
                         <p className="text-muted-foreground text-xs uppercase">{it.operacao?.nome || "Sem Local"}</p>
                       )}
                     </div>
                   </div>
                   <p className="text-2xl font-black mt-2 text-primary">{num(it.saldo)} un</p>
                   
                   {it.saldo > 0 && operacoes && operacoes.length > 1 && isAdmin && (
                     <Button 
                       variant="outline" 
                       size="sm" 
                       className="w-full mt-3 h-8 border-blue-200 text-blue-600 hover:bg-blue-50 dark:border-blue-900 dark:hover:bg-blue-900/30"
                       onClick={() => {
                         setTransfOrigem({ produtoId: it.produto.id!, operacaoId: it.operacao?.id, saldoTotal: it.saldo, produtoNome: it.produto.nome });
                         setTransfQtd("");
                         setTransfDestinoId("");
                         setOpenTransf(true);
                       }}
                     >
                       <Truck className="h-3.5 w-3.5 mr-2" /> Transferir Estoque
                     </Button>
                   )}
                </Card>
              ));
            })()}
          </div>
        </TabsContent>
        )}

        {canHistorico && (
        <TabsContent value="historico" className="mt-0 outline-none">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
             {producoes?.filter(l => {
                const prod = produtos?.find(p => p.id === l.produtoId);
                return prod?.tipo === "revenda" && (selectedOpId === "todas" || String(l.operacaoId) === selectedOpId);
             }).sort((a,b) => b.data - a.data).map((l) => (
                <Card key={l.id} className="p-4 rounded-xl border border-border shadow-sm group relative">
                   {isAdmin && (
                     <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                       <Button
                         size="icon"
                         variant="ghost"
                         className="h-7 w-7 text-muted-foreground hover:text-blue-600 hover:bg-blue-50"
                         onClick={() => {
                           const prod = produtos?.find(p => p.id === l.produtoId);
                           setLoteParaEditar(l);
                           setProdutoSel(prod || null);
                           setLote(l.lote);
                           setQtdFab(String(l.quantidade).replace(".", ","));
                           setCustoCompra(String(l.custoTotal).replace(".", ","));
                           setPrecoVendaNovo(prod?.precoVendaSugerido?.toString() || "");
                           setFabOperacaoId(String(l.operacaoId || ""));
                           setOpenFab(true);
                         }}
                       >
                         <Pencil className="h-3.5 w-3.5" />
                       </Button>
                       <Button
                         size="icon"
                         variant="ghost"
                         className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                         onClick={() => excluirCompra(l.id!)}
                       >
                         <Trash2 className="h-3.5 w-3.5" />
                       </Button>
                     </div>
                   )}
                   <p className="font-bold pr-12">{produtos?.find(p => p.id === l.produtoId)?.nome}</p>
                   <div className="flex justify-between items-center text-xs mt-2">
                     <span className="font-mono bg-muted px-1.5 py-0.5 rounded text-[10px] uppercase font-black">{l.lote}</span>
                     <span className="text-muted-foreground">{dateBR(l.data)}</span>
                   </div>
                   <div className="mt-3 flex justify-between items-end">
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase font-black">Custo Total</p>
                        <p className="font-bold text-sm">{brl(l.custoTotal)}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] text-muted-foreground uppercase font-black">Saldo</p>
                        <p className="font-bold text-primary">{num(l.estoqueRestante)} / {num(l.quantidade)} un</p>
                      </div>
                   </div>
                </Card>
             ))}
          </div>
        </TabsContent>
        )}
      </Tabs>

      <Dialog open={openFab} onOpenChange={setOpenFab}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Package className="h-5 w-5 text-primary" /> {loteParaEditar ? "Editar Lote" : "Registrar Compra"} ({produtoSel?.nome})
            </DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Lote / Identificador</Label>
              <Input value={lote} onChange={e => setLote(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Qtd. no Pacote/Fardo</Label>
                <Input type="number" value={qtdFab} onChange={e => setQtdFab(e.target.value)} />
              </div>
              <div className="grid gap-2">
                <Label>Valor Pago (Total)</Label>
                <Input type="number" step="0.01" value={custoCompra} onChange={e => setCustoCompra(e.target.value)} />
              </div>
            </div>
            <div className="grid gap-2">
              <Label>Atualizar Preço Sugerido (Venda)</Label>
              <Input type="number" step="0.01" value={precoVendaNovo} onChange={e => setPrecoVendaNovo(e.target.value)} />
            </div>
            {produtoSel?.validadeDias && (
              <div className="flex items-center gap-2 p-3 bg-blue-50 dark:bg-blue-950/20 text-blue-600 rounded-xl border border-blue-100 dark:border-blue-900/40">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <p className="text-xs font-medium">Validade calculada para {dateBR(Date.now() + produtoSel.validadeDias * 24 * 3600 * 1000)}.</p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setOpenFab(false);
              setLoteParaEditar(null);
            }}>Cancelar</Button>
            <Button onClick={salvarCompra} className="shadow-lg shadow-primary/20">
              {loteParaEditar ? "Salvar Alterações" : "Registrar Lote"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={openTransf} onOpenChange={setOpenTransf}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Truck className="h-5 w-5 text-blue-500" /> Transferência de Estoque
            </DialogTitle>
          </DialogHeader>
          
          <div className="grid gap-6 py-4">
            <div className="p-4 bg-muted/30 rounded-xl border border-border">
              <p className="text-sm text-muted-foreground mb-1">Produto a ser transferido:</p>
              <h3 className="text-lg font-bold text-foreground mb-2">{transfOrigem?.produtoNome}</h3>
              <div className="flex items-center justify-between mt-3 pt-3 border-t border-border/50">
                <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Saldo Disponível:</span>
                <span className="text-sm font-black text-primary">{num(transfOrigem?.saldoTotal || 0)} un</span>
              </div>
            </div>

            <div className="space-y-4">
              <div className="grid gap-2">
                <Label className="font-bold">Loja / Filial de Destino</Label>
                <Select value={transfDestinoId} onValueChange={setTransfDestinoId}>
                  <SelectTrigger className="h-12 border-blue-200 bg-blue-50/30 dark:border-blue-900/40 dark:bg-blue-950/20">
                    <SelectValue placeholder="Para onde enviar?" />
                  </SelectTrigger>
                  <SelectContent>
                    {operacoes?.filter(o => o.id !== transfOrigem?.operacaoId).map(op => (
                      <SelectItem key={op.id} value={String(op.id)}>{op.nome} ({op.tipo})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-2">
                <Label className="font-bold">Quantidade a Transferir</Label>
                <div className="relative">
                  <Input 
                    value={transfQtd} 
                    onChange={(e) => setTransfQtd(e.target.value)}
                    className="h-12 text-lg font-black pl-4 pr-12"
                    placeholder="0"
                    inputMode="decimal"
                  />
                  <span className="absolute right-4 top-3 text-muted-foreground font-bold">un</span>
                </div>
                {parseFloat(transfQtd.replace(",",".")) > (transfOrigem?.saldoTotal || 0) && (
                  <p className="text-[10px] text-destructive font-bold mt-1">Quantidade maior que o saldo disponível!</p>
                )}
                <p className="text-[10px] text-muted-foreground mt-1">
                  O sistema baixará essa quantidade automaticamente dos lotes mais antigos.
                </p>
              </div>
            </div>
          </div>

          <DialogFooter className="bg-background pt-4 border-t">
            <Button variant="outline" onClick={() => setOpenTransf(false)}>Cancelar</Button>
            <Button 
              className="bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-200 dark:shadow-none"
              disabled={!transfDestinoId || !transfQtd || parseFloat(transfQtd.replace(",",".")) <= 0 || parseFloat(transfQtd.replace(",",".")) > (transfOrigem?.saldoTotal || 0)}
              onClick={salvarTransferencia}
            >
              Confirmar Transferência
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
