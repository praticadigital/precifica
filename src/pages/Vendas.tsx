import { useState, useEffect, useCallback, useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Combobox } from "@/components/ui/combobox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { 
  Plus, 
  ShoppingCart, 
  Trash2, 
  User, 
  Tag, 
  Calendar,
  DollarSign,
  TrendingDown,
  TrendingUp,
  Receipt,
  CopyX,
  AlertCircle,
  CalendarDays,
  PackagePlus,
  X,
  Package,
  Download,
  Clock,
  CheckCircle2
} from "lucide-react";
import { brl, dateBR, num } from "@/lib/format";
import { generatePDF } from "@/lib/reports";
import { addDays, startOfMonth, endOfMonth, parseISO } from "date-fns";
import { toast } from "sonner";

interface ItemVenda {
  id: string;
  produtoId: string;
  qtd: string;
  preco: string;
}

let itemCounter = 0;
function criarItemVazio(): ItemVenda {
  itemCounter++;
  return { id: `item-${Date.now()}-${itemCounter}`, produtoId: "", qtd: "", preco: "" };
}

export default function Vendas() {
  const config = useLiveQuery(() => db.config.get("settings"), []);
  const vendas = useLiveQuery(() => db.vendas.orderBy("data").reverse().toArray(), []);
  const produtos = useLiveQuery(() => db.produtos.toArray(), []);
  const producoes = useLiveQuery(() => db.producoes.toArray(), []);
  const clientes = useLiveQuery(() => db.clientes.toArray(), []);
  const operacoes = useLiveQuery(() => db.operacoes.toArray(), []);

  const [itens, setItens] = useState<ItemVenda[]>([criarItemVazio()]);
  const [clienteId, setClienteId] = useState<string>("");
  const [modo, setModo] = useState<"direta" | "revenda">("direta");
  
  const [pagamentoModo, setPagamentoModo] = useState<"avista" | "prazo" | "parcelado">("avista");
  const [prazoDias, setPrazoDias] = useState<string>("30");
  const [customDataVencimento, setCustomDataVencimento] = useState<string>("");
  const [qtdParcelas, setQtdParcelas] = useState<string>("2");
  const [parcelas, setParcelas] = useState<{ id: string; data: string; valor: number }[]>([]);
  
  const [temAvaria, setTemAvaria] = useState(false);
  const [avariaProdutoId, setAvariaProdutoId] = useState<string>("");
  const [qtdAvaria, setQtdAvaria] = useState("");
  const [motivoAvaria, setMotivoAvaria] = useState("");
  
  const [activeTab, setActiveTab] = useState("lancamento");
  const [operacaoId, setOperacaoId] = useState<string>(localStorage.getItem("precifica_last_op") || "");

  const [busca, setBusca] = useState("");
  const [filtroStatus, setFiltroStatus] = useState("todos");
  const [dataInicio, setDataInicio] = useState(startOfMonth(new Date()));
  const [dataFim, setDataFim] = useState(endOfMonth(new Date()));
  const [filtroOpId, setFiltroOpId] = useState("todas");

  const activeUser = JSON.parse(localStorage.getItem("precifica_user") || "{}");
  const temAcessoTotal = activeUser.role === "admin" || activeUser.role === "master" || (activeUser.permissoes || []).includes("vendas_full");

  useEffect(() => {
    if (operacaoId) localStorage.setItem("precifica_last_op", operacaoId);
  }, [operacaoId]);

  useEffect(() => {
    if (pagamentoModo === "parcelado") {
      const gTotal = itens.reduce((s, item) => {
        const q = parseFloat(item.qtd.replace(",", ".")) || 0;
        const p = parseFloat(item.preco.replace(",", ".")) || 0;
        return s + (q * p);
      }, 0);
      const qt = parseInt(qtdParcelas) || 1;
      const vParc = qt > 0 ? (gTotal / qt) : gTotal;
      setParcelas(Array.from({ length: qt }, (_, i) => ({
        id: `p_${Date.now()}_${i}`,
        data: dateBR(addDays(new Date(), 30 * (i + 1)).getTime()), // Formato texto visual
        valor: vParc
      })));
    }
  }, [pagamentoModo, qtdParcelas, itens]);

  const getLotesProduto = useCallback((produtoId: string) => {
    return producoes?.filter((p) => {
      if (String(p.produtoId) !== produtoId) return false;
      if (p.estoqueRestante <= 0) return false;
      if (operacaoId && p.operacaoId && String(p.operacaoId) !== operacaoId) return false;
      return true;
    }) ?? [];
  }, [producoes, operacaoId]);

  const getEstoqueInfo = useCallback((produtoId: string) => {
    if (!produtoId) return { total: 0, lotes: 0 };
    const lotes = getLotesProduto(produtoId);
    const total = lotes.reduce((s, l) => s + l.estoqueRestante, 0);
    return { total, lotes: lotes.length };
  }, [getLotesProduto]);

  const handleProdutoChange = useCallback((itemId: string, novoProdutoId: string) => {
    setItens(prev => prev.map(item => {
      if (item.id !== itemId) return item;
      const p = produtos?.find(x => String(x.id) === novoProdutoId);
      const novoPreco = p?.precoVendaSugerido 
        ? p.precoVendaSugerido.toString().replace(".", ",") 
        : "";
      return { ...item, produtoId: novoProdutoId, preco: novoPreco };
    }));
  }, [produtos]);

  const handleItemChange = useCallback((itemId: string, field: keyof ItemVenda, value: string) => {
    setItens(prev => prev.map(item => 
      item.id === itemId ? { ...item, [field]: value } : item
    ));
  }, []);

  const adicionarItem = useCallback(() => {
    setItens(prev => [...prev, criarItemVazio()]);
  }, []);

  const removerItem = useCallback((itemId: string) => {
    setItens(prev => {
      if (prev.length <= 1) return prev;
      return prev.filter(i => i.id !== itemId);
    });
  }, []);

  const calcularTotalItem = (item: ItemVenda) => {
    const q = parseFloat(item.qtd.replace(",", ".")) || 0;
    const p = parseFloat(item.preco.replace(",", ".")) || 0;
    return q * p;
  };

  const totalGeral = itens.reduce((sum, item) => sum + calcularTotalItem(item), 0);
  const itensValidos = itens.filter(i => i.produtoId && i.qtd && i.preco);

  const salvar = async () => {
    if (itensValidos.length === 0) {
      return toast.error("Adicione pelo menos um produto com quantidade e preço.");
    }

    if (pagamentoModo === "prazo" && (!clienteId || clienteId === "0")) {
      return toast.error("Para vendas a prazo/fiado, um Cliente válido é obrigatório!");
    }

    for (const item of itensValidos) {
      const qValue = parseFloat(item.qtd.replace(",", ".")) || 0;
      const lotes = getLotesProduto(item.produtoId);
      const totalDisponivel = lotes.reduce((s, l) => s + l.estoqueRestante, 0);
      const prod = produtos?.find(p => String(p.id) === item.produtoId);
      
      if (totalDisponivel <= 0 || lotes.length === 0) {
        return toast.error(`Produto "${prod?.nome}" não possui estoque disponível.`);
      }
      if (qValue > totalDisponivel) {
        return toast.error(`Estoque insuficiente para "${prod?.nome}". Disponível: ${totalDisponivel} un.`);
      }
    }

    const user = JSON.parse(localStorage.getItem("precifica_user") || "{}");

    try {
      await db.transaction("rw", [db.vendas, db.avarias, db.producoes], async () => {
        for (const item of itensValidos) {
          const qValue = parseFloat(item.qtd.replace(",", ".")) || 0;
          const pValue = parseFloat(item.preco.replace(",", ".")) || 0;
          const lotesProd = getLotesProduto(item.produtoId);

          const insertVendaFinanceiro = async (loteId: number, qtdFinal: number, pValue: number) => {
            const baseVendaData = {
              produtoId: parseInt(item.produtoId),
              producaoId: loteId,
              clienteId: clienteId ? parseInt(clienteId) : undefined,
              operacaoId: operacaoId ? parseInt(operacaoId) : undefined,
              modo,
              usuarioId: activeUser.id,
              data: Date.now()
            };

            const parseDateDMY = (val: string) => {
              if (val.includes("-")) return parseISO(val).getTime();
              const [d,m,y] = val.split("/");
              return new Date(parseInt(y), parseInt(m)-1, parseInt(d)).getTime();
            };

            const valorTotalLote = qtdFinal * pValue;

            if (pagamentoModo === "parcelado") {
              for (let i = 0; i < parcelas.length; i++) {
                const fraction = parcelas[i].valor / parcelas.reduce((acc, p) => acc + p.valor, 0);
                const valorDestaParcela = valorTotalLote * fraction;
                const dtVenc = parcelas[i].data ? parseDateDMY(parcelas[i].data) : undefined;
                
                await db.vendas.add({
                  ...baseVendaData,
                  quantidade: i === 0 ? qtdFinal : 0, 
                  precoUnitario: pValue, 
                  total: valorDestaParcela,
                  statusPagamento: "pendente",
                  dataVencimento: dtVenc,
                  isParcela: true,
                  parcelaInfo: `${i + 1}/${parcelas.length}`
                } as any);
              }
            } else {
              let vVenc = undefined;
              if (pagamentoModo === "prazo") {
                  vVenc = (prazoDias === "custom" && customDataVencimento)
                    ? parseDateDMY(customDataVencimento) 
                    : addDays(new Date(), parseInt(prazoDias)).getTime();
              }
              await db.vendas.add({
                ...baseVendaData,
                quantidade: qtdFinal,
                precoUnitario: pValue,
                total: valorTotalLote,
                statusPagamento: pagamentoModo === "avista" ? "pago" : "pendente",
                dataPagamento: pagamentoModo === "avista" ? Date.now() : undefined,
                dataVencimento: vVenc
              });
            }
          };

          if (!config?.useBatchTracking) {
            let restante = qValue;
            const lotesOrdenados = [...lotesProd].sort((a, b) => a.data - b.data);

            for (const lote of lotesOrdenados) {
              if (restante <= 0) break;
              const qtdDesteLote = Math.min(lote.estoqueRestante, restante);

              await insertVendaFinanceiro(lote.id!, qtdDesteLote, pValue);

              await db.producoes.update(lote.id!, {
                estoqueRestante: lote.estoqueRestante - qtdDesteLote
              });

              restante -= qtdDesteLote;
            }
          } else {
            const lote = lotesProd[0];
            if (!lote) continue;

            await insertVendaFinanceiro(lote.id!, qValue, pValue);

            await db.producoes.update(lote.id!, {
              estoqueRestante: lote.estoqueRestante - qValue
            });
          }
        }
      });

      if (temAvaria && parseFloat(qtdAvaria.replace(",", ".")) > 0 && avariaProdutoId) {
        const qAvValue = parseFloat(qtdAvaria.replace(",", ".")) || 0;
        const lotesAv = getLotesProduto(avariaProdutoId);
        const lotesAvOrdenados = [...lotesAv].sort((a, b) => a.data - b.data);
        let restanteAv = qAvValue;

        for (const lote of lotesAvOrdenados) {
          if (restanteAv <= 0) break;
          const qtdDesteLote = Math.min(lote.estoqueRestante, restanteAv);

          await db.avarias.add({
            produtoId: parseInt(avariaProdutoId),
            producaoId: lote.id!,
            clienteId: clienteId ? parseInt(clienteId) : undefined,
            operacaoId: operacaoId ? parseInt(operacaoId) : undefined,
            quantidade: qtdDesteLote,
            custoUnitario: lote.custoUnitario,
            custoTotal: qtdDesteLote * lote.custoUnitario,
            motivo: motivoAvaria || "Lançado na Venda",
            data: Date.now(),
          });

          await db.producoes.update(lote.id!, {
            estoqueRestante: lote.estoqueRestante - qtdDesteLote
          });

          restanteAv -= qtdDesteLote;
        }
      }

      setItens([criarItemVazio()]);
      setClienteId(""); setTemAvaria(false); setAvariaProdutoId(""); setQtdAvaria(""); setMotivoAvaria("");
      setPagamentoModo("avista"); setPrazoDias("30");
      setActiveTab("historico");
      toast.success(`${itensValidos.length} produto(s) vendido(s) com sucesso!`);
    } catch (err) {
      toast.error("Erro ao registrar venda. Tente novamente.");
      console.error(err);
    }
  };

  const excluir = async (v: any) => {
    if (!confirm("Excluir esta venda? O estoque do lote será restaurado.")) return;
    
    const lote = producoes?.find(p => p.id === v.producaoId);
    await db.transaction("rw", [db.vendas, db.producoes], async () => {
      if (lote) {
        await db.producoes.update(lote.id!, { 
          estoqueRestante: lote.estoqueRestante + v.quantidade 
        });
      }
      await db.vendas.delete(v.id!);
    });
    toast.success("Venda removida");
  };

  const filteredVendas = useMemo(() => {
    if (!vendas) return [];
    return vendas
      .filter((v) => {
        const prod = produtos?.find((p) => p.id === v.produtoId);
        const matchSearch = prod?.nome.toLowerCase().includes(busca.toLowerCase()) || false;
        const matchStatus = filtroStatus === "todos" ? true : v.statusPagamento === filtroStatus;
        const matchData = v.data >= dataInicio.getTime() && v.data <= dataFim.getTime();
        const matchOp = filtroOpId === "todas" ? true : String(v.operacaoId) === filtroOpId;
        return matchSearch && matchStatus && matchData && matchOp;
      })
      .sort((a, b) => b.data - a.data);
  }, [vendas, busca, filtroStatus, dataInicio, dataFim, filtroOpId, produtos]);

  const exportarPDF = async () => {
     if (filteredVendas.length === 0) return toast.error("Nenhuma venda para exportar.");
     
     const rows = filteredVendas.map(v => {
        const prod = produtos?.find(p => p.id === v.produtoId);
        const cli = clientes?.find(c => c.id === v.clienteId);
        return [
           dateBR(v.data),
           prod?.nome || "Desconhecido",
           cli?.nome || "Consumidor Final",
           `${num(v.quantidade)} un`,
           brl(v.total)
        ];
     });

     await generatePDF({
        title: "Relatório de Vendas",
        subtitle: `Período: ${dateBR(dataInicio.getTime())} até ${dateBR(dataFim.getTime())}`,
        filename: `vendas-${new Date().toISOString().split('T')[0]}`,
        columns: ["Data", "Produto", "Cliente", "Qtd", "Total"],
        data: rows
     });
  };

  const user = JSON.parse(localStorage.getItem("precifica_user") || "{}");
  const isAdmin = ["admin", "master"].includes(user.role);

  const getProductOptions = (currentItemId: string) => {
    const outrosUsados = itens
      .filter(i => i.id !== currentItemId && i.produtoId)
      .map(i => i.produtoId);
    
    return produtos?.filter(p => !outrosUsados.includes(String(p.id))).map(p => ({
      value: String(p.id),
      label: p.sku ? `[${p.sku}] ${p.nome}` : p.nome
    })) || [];
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ponto de Venda"
        description="Registre rapidamente saídas e vendas do negócio"
      />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        {temAcessoTotal ? (
          <TabsList className="flex flex-row flex-nowrap overflow-x-auto w-full md:grid md:grid-cols-2 bg-muted/50 p-1 h-auto min-h-12 rounded-xl mb-4 shadow-sm border border-border/40">
            <TabsTrigger value="lancamento" className="rounded-lg data-[state=active]:bg-card data-[state=active]:shadow-sm">Novo Lançamento</TabsTrigger>
            <TabsTrigger value="historico" className="rounded-lg data-[state=active]:bg-card data-[state=active]:shadow-sm">Histórico de Vendas</TabsTrigger>
          </TabsList>
        ) : (
          <TabsList className="flex flex-row flex-nowrap w-full bg-transparent p-0 mb-4 rounded-none">
             <div className="flex-1 text-lg font-black pl-2">Lançamento de Vendas</div>
          </TabsList>
        )}

        <TabsContent value="lancamento" className="mt-0 outline-none">
          <Card className="card-surface p-4 sm:p-6 mb-8 max-w-3xl mx-auto border-primary/20">
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2 border-b border-border pb-4">
              <Receipt className="h-5 w-5 text-primary" /> Registrar Saída
            </h2>
          <div className="grid gap-6 py-2">

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-bold flex items-center gap-2">
                  <Package className="h-4 w-4 text-primary" />
                  Produtos da Venda
                </Label>
                <span className="text-xs text-muted-foreground font-medium bg-muted/60 px-2 py-0.5 rounded-full">
                  {itensValidos.length} {itensValidos.length === 1 ? "produto" : "produtos"}
                </span>
              </div>

              <div className="space-y-2">
                {itens.map((item, index) => {
                  const estoqueInfo = getEstoqueInfo(item.produtoId);
                  const totalItem = calcularTotalItem(item);

                  return (
                    <div
                      key={item.id}
                      className="relative group rounded-xl border border-border/60 bg-muted/20 hover:bg-muted/30 transition-all duration-200 overflow-hidden"
                    >
                      <div className="absolute top-2 left-2 z-10 h-6 w-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-[10px] font-black">
                        {index + 1}
                      </div>

                      <div className="p-3 pl-10 pr-3">
                        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-start">
                          <div className="min-w-0">
                            <Combobox
                              placeholder="Pesquisar produto..."
                              options={getProductOptions(item.id)}
                              value={item.produtoId}
                              onValueChange={(v) => handleProdutoChange(item.id, v)}
                              className="h-10 text-sm"
                            />
                            {item.produtoId && (
                              <div className="mt-1.5 flex items-center gap-2">
                                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${estoqueInfo.total > 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600'}`}>
                                  Estoque: {num(estoqueInfo.total)} un
                                </span>
                              </div>
                            )}
                          </div>

                          {itens.length > 1 && (
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 text-muted-foreground hover:bg-destructive/10 hover:text-destructive shrink-0 mt-1"
                              onClick={() => removerItem(item.id)}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
                          <div>
                            <Label className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold mb-1 block">Qtd.</Label>
                            <div className="relative">
                              <Tag className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                              <Input
                                placeholder="0"
                                className="pl-8 h-9 text-sm"
                                value={item.qtd}
                                onChange={(e) => handleItemChange(item.id, "qtd", e.target.value)}
                                inputMode="decimal"
                              />
                            </div>
                          </div>
                          <div>
                            <Label className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold mb-1 block">Preço / Un</Label>
                            <div className="relative">
                              <DollarSign className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                              <Input
                                placeholder="0,00"
                                className="pl-8 h-9 text-sm"
                                value={item.preco}
                                onChange={(e) => handleItemChange(item.id, "preco", e.target.value)}
                                inputMode="decimal"
                              />
                            </div>
                          </div>
                        </div>

                        {totalItem > 0 && (
                          <div className="mt-2 text-right">
                            <span className="text-xs text-muted-foreground">Subtotal: </span>
                            <span className="text-sm font-black text-primary">{brl(totalItem)}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <Button
                type="button"
                variant="outline"
                className="w-full h-10 border-dashed border-primary/30 text-primary hover:bg-primary/5 hover:border-primary/50 transition-all"
                onClick={adicionarItem}
              >
                <Plus className="h-4 w-4 mr-2" />
                Adicionar Produto
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Tipo de Recebimento</Label>
                <Select value={pagamentoModo} onValueChange={(v) => setPagamentoModo(v as "avista" | "prazo")}>
                  <SelectTrigger className={`h-11 ${pagamentoModo === "prazo" ? 'border-orange-400 bg-orange-50' : 'border-success/30 bg-success/5'}`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="avista" className="font-bold text-success">💲 À vista (Recebido na hora)</SelectItem>
                    <SelectItem value="prazo" className="font-bold text-orange-600">📅 A Prazo (Fiado / Boleto Único)</SelectItem>
                    <SelectItem value="parcelado" className="font-bold text-blue-600">🔢 Parcelado (Múltiplos Vencimentos)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="grid gap-2">
                <Label>Cliente {pagamentoModo === "prazo" && <span className="text-destructive font-black">*OBRIGATÓRIO</span>}</Label>
                <Combobox
                  placeholder="Pesquisar cliente..."
                  options={[
                    { value: "0", label: "Balcão / Geral" },
                    ...(clientes?.map(c => ({ value: String(c.id), label: c.nome })) || [])
                  ]}
                  value={clienteId || "0"}
                  onValueChange={(v) => setClienteId(v === "0" ? "" : v)}
                />
              </div>
            </div>

            {pagamentoModo === "prazo" && (
              <div className="p-4 bg-orange-50 rounded-xl border border-orange-200 mt-2 fade-in relative">
                 <CalendarDays className="absolute right-4 top-4 h-12 w-12 text-orange-200" />
                 <h4 className="font-bold text-orange-800 mb-4">Configuração do Vencimento</h4>
                 <div className="grid gap-2 max-w-xs">
                    <Label className="text-orange-900 font-bold">Cobrar em quantos dias ou em que data?</Label>
                    <Select value={prazoDias} onValueChange={setPrazoDias}>
                      <SelectTrigger className="h-11 bg-white border-orange-300 shadow-sm text-orange-900 font-bold">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="15">15 Dias (Pagará em {dateBR(addDays(new Date(), 15).getTime())})</SelectItem>
                        <SelectItem value="28">28 Dias (Pagará em {dateBR(addDays(new Date(), 28).getTime())})</SelectItem>
                        <SelectItem value="30">30 Dias (Pagará em {dateBR(addDays(new Date(), 30).getTime())})</SelectItem>
                        <SelectItem value="45">45 Dias (Pagará em {dateBR(addDays(new Date(), 45).getTime())})</SelectItem>
                        <SelectItem value="custom">📅 Data Personalizada...</SelectItem>
                      </SelectContent>
                    </Select>
                    
                    {prazoDias === "custom" && (
                       <div className="mt-2 animate-in slide-in-from-top-2">
                         <Label className="text-orange-900 text-xs font-bold mb-1 block">Informe a Data Exata:</Label>
                         <Input 
                           type="date"
                           value={customDataVencimento}
                           onChange={(e) => setCustomDataVencimento(e.target.value)}
                           className="h-11 border-orange-300 bg-white focus-visible:ring-orange-500"
                         />
                       </div>
                    )}
                 </div>
              </div>
            )}

            {pagamentoModo === "parcelado" && (
              <div className="p-4 bg-blue-50 rounded-xl border border-blue-200 mt-2 fade-in relative">
                 <h4 className="font-bold text-blue-800 mb-4">Configuração de Parcelas</h4>
                 <div className="grid gap-2 max-w-xs mb-6">
                    <Label className="text-blue-900 font-bold">Dividir em quantas vezes?</Label>
                    <Select value={qtdParcelas} onValueChange={setQtdParcelas}>
                      <SelectTrigger className="h-11 bg-white border-blue-300 shadow-sm text-blue-900 font-bold">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {[2,3,4,5,6,7,8,9,10,11,12].map(n => (
                           <SelectItem key={n} value={String(n)}>{n} Parcelas</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                 </div>
                 
                 <div className="space-y-3">
                   {parcelas.map((p, index) => (
                      <div key={p.id} className="flex flex-col sm:flex-row items-center gap-3 bg-white p-3 rounded-lg border border-blue-100 shadow-sm">
                         <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-200 shrink-0">{index + 1}ª</Badge>
                         <div className="flex-1 w-full">
                           <Label className="text-[10px] uppercase text-muted-foreground font-bold">Vencimento da Parcela</Label>
                           <Input 
                             value={p.data}
                             onChange={(e) => {
                               const arr = [...parcelas]; arr[index].data = e.target.value; setParcelas(arr);
                             }}
                             placeholder="Ex: 15/06/2026"
                             className="h-9 font-medium"
                           />
                         </div>
                         <div className="flex-1 w-full">
                           <Label className="text-[10px] uppercase text-muted-foreground font-bold">Valor (R$)</Label>
                           <Input 
                             value={p.valor.toFixed(2)}
                             readOnly // Para editar o valor real precisaríamos de lógica complexa, focamos no Vencimento Customizável pedido
                             className="h-9 font-black bg-muted/50"
                           />
                         </div>
                      </div>
                   ))}
                 </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Tipo de Venda</Label>
                <Select value={modo} onValueChange={(v) => setModo(v as any)}>
                  <SelectTrigger className="h-11"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="direta">Venda Direta</SelectItem>
                    <SelectItem value="revenda">Venda para Revenda</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              {operacoes && operacoes.length > 0 && (
                <div className="grid gap-2">
                  <Label>Operação (Loja / Fábrica)</Label>
                  <Select value={operacaoId} onValueChange={setOperacaoId}>
                    <SelectTrigger className="h-11">
                      <SelectValue placeholder="Selecione a operação de origem" />
                    </SelectTrigger>
                    <SelectContent>
                      {operacoes.map(op => (
                        <SelectItem key={op.id} value={String(op.id)}>{op.nome}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
            
            <div className="border border-destructive/20 rounded-xl overflow-hidden mt-2">
              <button
                type="button"
                className={`w-full flex items-center gap-2 p-3 text-sm font-bold transition-colors ${temAvaria ? 'bg-destructive/10 text-destructive' : 'bg-muted/30 text-muted-foreground hover:bg-muted/50'}`}
                onClick={() => setTemAvaria(!temAvaria)}
              >
                <AlertCircle className="h-4 w-4 shrink-0" /> 
                {temAvaria ? "Cancelar Lançamento de Avaria" : "Registrar avaria / quebra no momento da entrega (+)"}
              </button>
              
              {temAvaria && (() => {
                const lotesAvaria = avariaProdutoId ? getLotesProduto(avariaProdutoId) : [];
                const custoUnitAvaria = lotesAvaria.length > 0 ? lotesAvaria[0].custoUnitario : 0;
                const qAvNum = parseFloat(qtdAvaria.replace(",", ".")) || 0;
                const prejuizoTotal = qAvNum * custoUnitAvaria;

                return (
                <div className="p-4 bg-background border-t border-destructive/20 space-y-4">
                  <div className="grid gap-2">
                    <Label className="text-destructive font-bold">Produto Avariado</Label>
                    <Select value={avariaProdutoId} onValueChange={setAvariaProdutoId}>
                      <SelectTrigger className="h-11 border-destructive/30">
                        <SelectValue placeholder="Selecione o produto avariado" />
                      </SelectTrigger>
                      <SelectContent>
                        {itens.filter(i => i.produtoId).map(item => {
                          const prod = produtos?.find(p => String(p.id) === item.produtoId);
                          return prod ? (
                            <SelectItem key={item.id} value={item.produtoId}>
                              {prod.sku ? `[${prod.sku}] ${prod.nome}` : prod.nome}
                            </SelectItem>
                          ) : null;
                        })}
                      </SelectContent>
                    </Select>
                    {avariaProdutoId && custoUnitAvaria > 0 && (
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-destructive/10 text-destructive">
                          Custo unitário: {brl(custoUnitAvaria)}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="grid gap-2">
                    <Label className="text-destructive font-bold">Quantidade de unidades perdidas</Label>
                    <Input 
                      placeholder="Ex: 5" 
                      value={qtdAvaria} 
                      onChange={(e) => setQtdAvaria(e.target.value)} 
                      inputMode="decimal" 
                      className="border-destructive/30 focus-visible:ring-destructive" 
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label>Motivo ou Causa</Label>
                    <Input 
                      placeholder="Ex: Bolo despencou e amassou na embalagem" 
                      value={motivoAvaria} 
                      onChange={(e) => setMotivoAvaria(e.target.value)} 
                      className="border-border focus-visible:ring-primary" 
                    />
                  </div>
                  {prejuizoTotal > 0 && (
                    <div className="flex justify-between items-center p-3 bg-destructive/5 rounded-xl border border-destructive/15">
                      <span className="text-xs font-bold text-destructive">Prejuízo estimado:</span>
                      <span className="text-base font-black text-destructive">{brl(prejuizoTotal)}</span>
                    </div>
                  )}
                  <p className="text-[10px] text-muted-foreground italic bg-destructive/5 p-2 rounded-lg border border-destructive/10">Este número será subtraído do seu estoque além das unidades que foram de fato consolidadas como Venda e jogadas contra a sua DRE. Evite clicar aqui atoa!</p>
                </div>
                );
              })()}
            </div>

            {totalGeral > 0 && (
              <div className="flex justify-between items-center p-4 bg-primary/5 rounded-xl border border-primary/10 mt-2">
                <div>
                  <span className="text-sm font-medium text-muted-foreground block">Total da Venda:</span>
                  <span className="text-[10px] text-muted-foreground">{itensValidos.length} {itensValidos.length === 1 ? "item" : "itens"}</span>
                </div>
                <span className="text-2xl font-black text-primary">
                  {brl(totalGeral)}
                </span>
              </div>
            )}
            
            <div className="pt-4 border-t border-border mt-2">
              <Button 
                onClick={salvar} 
                className="w-full h-12 text-lg shadow-lg shadow-primary/20"
                disabled={itensValidos.length === 0}
              >
                Finalizar Execução {itensValidos.length > 1 && `(${itensValidos.length} produtos)`}
              </Button>
            </div>
            
          </div>
          </Card>
        </TabsContent>

        <TabsContent value="historico" className="mt-0 outline-none">
      <Card className="card-surface overflow-hidden border-none shadow-sm">
        <div className="p-4 border-b border-border flex flex-col sm:flex-row gap-3 items-center justify-between">
           <div className="flex gap-2 w-full sm:w-auto">
              <Input placeholder="Buscar produto..." value={busca} onChange={(e) => setBusca(e.target.value)} className="h-10" />
              <Button variant="outline" size="icon" onClick={exportarPDF} className="shrink-0">
                 <Download className="h-4 w-4" />
              </Button>
           </div>
        </div>
        {filteredVendas?.length === 0 ? (
          <div className="p-16 text-center">
            <div className="h-16 w-16 bg-muted/30 rounded-full flex items-center justify-center mx-auto mb-4">
              <ShoppingCart className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold mb-1">Sem vendas ainda</h3>
            <p className="text-muted-foreground max-w-xs mx-auto mb-6">
              O histórico ficará listado aqui.
            </p>
          </div>
        ) : (
          <div className="flex flex-col divide-y divide-border">
            {filteredVendas?.map(v => {
               const prod = produtos?.find((p) => p.id === v.produtoId);
               const cli = clientes?.find((c) => c.id === v.clienteId);
               const lote = producoes?.find((p) => p.id === v.producaoId);
               const custo = lote ? lote.custoUnitario * v.quantidade : 0;
               const lucro = v.total - custo;
               const isPositive = lucro >= 0;
               return (
                 <div key={v.id} className="p-4 sm:p-5 hover:bg-muted/30 transition-colors relative group">
                    <div className="flex items-start justify-between gap-3">
                       <div className="max-w-[70%]">
                          <p className="font-bold text-foreground text-sm sm:text-base leading-tight mb-1">{prod?.nome}</p>
                          <p className="text-xs text-muted-foreground font-medium mb-2">{dateBR(v.data)} {cli ? ` · ${cli.nome}` : ""}</p>
                          <div className="flex gap-2">
                             <div className="bg-background border rounded px-2 flex items-center gap-2">
                               <span className="text-[10px] uppercase font-bold text-muted-foreground whitespace-nowrap">
                                  {(v as any).isParcela ? '---' : `${num(v.quantidade)} un`}
                               </span>
                             </div>
                             <div className="bg-background border rounded px-2 flex items-center gap-2">
                                <span className="text-[10px] uppercase font-bold text-muted-foreground whitespace-nowrap">
                                  {brl(v.precoUnitario)} CADA
                                </span>
                             </div>
                           </div>
                           <div className="flex flex-wrap gap-2 mt-2">
                              <span className="text-[9px] uppercase font-bold px-1.5 py-0.5 rounded bg-primary/10 text-primary uppercase">
                                {v.modo === "direta" ? "Venda Direta" : "Venda Revenda"}
                              </span>
                              {v.statusPagamento === "pendente" ? (
                                <span className="flex items-center gap-1 text-[9px] uppercase font-bold px-1.5 py-0.5 rounded bg-orange-100 text-orange-600">
                                  <Clock className="w-3 h-3" /> {(v as any).isParcela ? ((v as any).parcelaInfo === "SALDO" ? `SALDO REMANESCENTE: ${v.dataVencimento ? dateBR(v.dataVencimento) : 'Sem Data'}` : `PARCELADO (${(v as any).parcelaInfo}): ${v.dataVencimento ? dateBR(v.dataVencimento) : 'Sem Data'}`) : `BOLETO/FIADO (${v.dataVencimento ? dateBR(v.dataVencimento) : 'Sem Data'})`}
                               </span>
                             ) : (
                                <span className="flex items-center gap-1 text-[9px] uppercase font-bold px-1.5 py-0.5 rounded bg-success/15 text-success">
                                  <CheckCircle2 className="w-3 h-3" /> PAGO! {(v as any).isParcela ? ((v as any).parcelaInfo === "SALDO" ? '(SALDO)' : `(PARCELA ${(v as any).parcelaInfo})`) : ''}
                               </span>

                              )}
                          </div>
                       </div>
                       <div className="text-right">
                          <p className="font-black text-base sm:text-lg text-primary leading-tight">{brl(v.total)}</p>
                          {isAdmin && (
                            <div className="mt-1">
                               <p className="text-[9px] text-muted-foreground uppercase tracking-wider font-bold">Lucro Líquido</p>
                               <p className={`text-xs font-black ${isPositive ? "text-success" : "text-destructive"}`}>
                                   {brl(Math.abs(lucro))}
                               </p>
                            </div>
                          )}
                       </div>
                    </div>
                    {isAdmin && (
                        <Button 
                          size="icon" 
                          variant="ghost" 
                          className="absolute -top-1 -right-1 h-8 w-8 text-muted-foreground hover:bg-destructive hover:text-white opacity-100 sm:opacity-0 group-hover:opacity-100 transition-all sm:top-2 sm:right-2"
                          onClick={() => excluir(v)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                    )}
                 </div>
               )
            })}
          </div>
        )}
      </Card>
      </TabsContent>
      </Tabs>
    </div>
  );
}
