import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, Produto, Receita, ReceitaItem, custoReceita } from "@/lib/db";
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
  Download
} from "lucide-react";
import { brl, dateBR, num } from "@/lib/format";
import { generatePDF } from "@/lib/reports";
import { toast } from "sonner";
import { 
  format, 
  isSameDay, 
  startOfWeek, 
  endOfWeek, 
  startOfMonth, 
  endOfMonth 
} from "date-fns";

export default function Producao() {
  const config = useLiveQuery(() => db.config.get("settings"), []);
  const activeUser = JSON.parse(localStorage.getItem("precifica_user") || "{}");
  const temAcessoTotal = activeUser.role === "admin" || activeUser.role === "master" || (activeUser.permissoes || []).includes("producao_full");

  const produtos = useLiveQuery(() => db.produtos.toArray(), []);
  const receitas = useLiveQuery(() => db.receitas.toArray(), []);
  const insumos = useLiveQuery(() => db.insumos.toArray(), []);
  const producoes = useLiveQuery(() => db.producoes.orderBy("data").reverse().toArray(), []);
  const avarias = useLiveQuery(() => db.avarias.toArray(), []);
  const operacoes = useLiveQuery(() => db.operacoes.toArray(), []);

  const [openRec, setOpenRec] = useState(false);
  const [openFab, setOpenFab] = useState(false);
  const [produtoSel, setProdutoSel] = useState<Produto | null>(null);
  const [activeTab, setActiveTab] = useState("estoque");
  const [selectedOpId, setSelectedOpId] = useState<string>("todas");
  const [gestaoPeriodo, setGestaoPeriodo] = useState<"hoje" | "semana" | "mes">("hoje");

  // Transferência
  const [openTransf, setOpenTransf] = useState(false);
  const [transfDestinoId, setTransfDestinoId] = useState("");
  const [transfItems, setTransfItems] = useState<{
    id: number;
    produtoNome: string;
    lote: string;
    saldo: number;
    quantidade: string;
    custoUnitario: number;
    validade?: number;
    operacaoOrigemId?: number;
  }[]>([]);

  // Receita form
  const [rendimento, setRendimento] = useState("1");
  const [itens, setItens] = useState<ReceitaItem[]>([]);
  const [custoCalc, setCustoCalc] = useState(0);

  // Fabricação form
  const [lote, setLote] = useState("");
  const [qtdFab, setQtdFab] = useState("");
  const [fabOperacaoId, setFabOperacaoId] = useState<string>(localStorage.getItem("precifica_last_op") || "");
  const [temGasto, setTemGasto] = useState(false);
  const [gastoTipo, setGastoTipo] = useState<"fixo" | "percentual">("percentual");
  const [gastoValor, setGastoValor] = useState("");
  const [custoCompra, setCustoCompra] = useState("");

  const abrirReceita = async (p: Produto) => {
    setProdutoSel(p);
    const r = receitas?.find((x) => x.produtoId === p.id);
    setRendimento(String(r?.rendimento ?? 1));
    setItens(r?.itens ?? []);
    setOpenRec(true);
    if (r) recalcCusto(r.itens, r.rendimento);
    else setCustoCalc(0);
  };

  const recalcCusto = async (its: ReceitaItem[], rend: number) => {
    const r: Receita = { produtoId: produtoSel?.id ?? 0, rendimento: rend, itens: its };
    const total = await custoReceita(r);
    setCustoCalc(rend > 0 ? total / rend : 0);
  };

  const salvarReceita = async () => {
    if (!produtoSel?.id) return;
    const rend = parseFloat(rendimento.replace(",", ".")) || 1;
    const existente = receitas?.find((x) => x.produtoId === produtoSel.id);
    if (existente?.id) {
      await db.receitas.update(existente.id, { rendimento: rend, itens });
    } else {
      await db.receitas.add({ produtoId: produtoSel.id, rendimento: rend, itens });
    }
    setOpenRec(false);
    toast.success("Receita salva com sucesso!");
  };

  const abrirFabricacao = (p: Produto) => {
    setProdutoSel(p);
    
    // Sugestão de lote: L + AAAAMMDD
    const hoje = format(new Date(), "yyyyMMdd");
    const sugestaoLote = `L${hoje}`;
    
    // Verifica se já existe um lote hoje para este produto para sugerir o mesmo
    const loteExistente = producoes?.find(
      (x) => x.produtoId === p.id && x.lote === sugestaoLote
    );

    setLote(sugestaoLote);
    setQtdFab("");
    setTemGasto(false);
    setGastoTipo("percentual");
    setGastoValor("");
    setCustoCompra("");
    setOpenFab(true);
  };

  const salvarFabricacao = async () => {
    if (!produtoSel?.id) return;
    const qValue = parseFloat(qtdFab.replace(",", ".")) || 0;
    if (!qValue) return toast.error("Informe a quantidade");
    
    let finalTotal = 0;
    let extra = 0;
    let custoUnFinal = 0;

    if (produtoSel.tipo === "revenda") {
      finalTotal = parseFloat(custoCompra.replace(",", ".")) || 0;
      custoUnFinal = qValue > 0 ? finalTotal / qValue : 0;
    } else {
      const r = receitas?.find((x) => x.produtoId === produtoSel.id);
      if (!r) return toast.error("Cadastre a ficha técnica (receita) antes de produzir");
      
      const totalReceita = await custoReceita(r);
      const custoUnBase = r.rendimento > 0 ? totalReceita / r.rendimento : 0;
      const baseTotal = custoUnBase * qValue;
      
      if (temGasto) {
        const v = parseFloat(gastoValor.replace(",", ".")) || 0;
        if (gastoTipo === "fixo") extra = v;
        else extra = baseTotal * (v / 100);
      }

      finalTotal = baseTotal + extra;
      custoUnFinal = qValue > 0 ? finalTotal / qValue : 0;
    }
    
    const validade =
      produtoSel.validadeDias && produtoSel.validadeDias > 0
        ? Date.now() + produtoSel.validadeDias * 24 * 3600 * 1000
        : undefined;

    await db.producoes.add({
      produtoId: produtoSel.id,
      lote,
      quantidade: qValue,
      custoUnitario: custoUnFinal,
      custoTotal: finalTotal,
      data: Date.now(),
      usuarioId: userLogado.id,
      operacaoId: fabOperacaoId ? parseInt(fabOperacaoId) : undefined,
      validade,
      estoqueRestante: qValue,
      ...(temGasto && {
        gastoOcultoTipo: gastoTipo,
        gastoOcultoValor: parseFloat(gastoValor.replace(",", ".")) || 0,
        custoExtra: extra,
      }),
    });
    
    setOpenFab(false);
    if (temAcessoTotal) {
      setActiveTab("historico");
    }
    toast.success(`Lote ${lote} registrado na produção`);
  };

  const exportarEstoque = async () => {
     // Agrupar por Produto + Unidade
     const estConsolidado: Record<string, { produto: string; operacao: string; saldo: number }> = {};
     
     producoes?.forEach(l => {
       if (l.estoqueRestante <= 0) return;
       const op = operacoes?.find(o => o.id === l.operacaoId);
       const prod = produtos?.find(p => p.id === l.produtoId);
       if (!prod) return;
       
       if (selectedOpId !== "todas" && String(l.operacaoId) !== selectedOpId) return;

       const key = `${l.produtoId}_${l.operacaoId}`;
       if (!estConsolidado[key]) {
         estConsolidado[key] = { produto: prod.nome, operacao: op?.nome || "Sem Local", saldo: 0 };
       }
       estConsolidado[key].saldo += l.estoqueRestante;
     });

     const data = Object.values(estConsolidado).map(it => [
        it.produto,
        it.operacao,
        `${num(it.saldo)} un`
     ]);

     if (data.length === 0) return toast.error("Nada para exportar no filtro selecionado.");

     await generatePDF({
        title: "Relatório de Estoque Consolidado",
        subtitle: `Unidade: ${selectedOpId === "todas" ? "Todas" : operacoes?.find(o => String(o.id) === selectedOpId)?.nome}`,
        filename: `estoque-${new Date().toISOString().split('T')[0]}`,
        columns: ["Produto", "Unidade", "Saldo Atual"],
        data: data
     });
  };

  const exportarHistorico = async () => {
    const list = (producoes || []).filter(l => {
        if (selectedOpId === "todas") return true;
        return String(l.operacaoId) === selectedOpId;
    }).sort((a,b) => b.data - a.data);

    if (list.length === 0) return toast.error("Nenhum histórico para exportar.");

    const data = list.map(l => {
       const prod = produtos?.find(p => p.id === l.produtoId);
       const opNome = operacoes?.find(o => o.id === l.operacaoId)?.nome;
       return [
          dateBR(l.data),
          prod?.nome || "Desconhecido",
          l.lote,
          opNome || "Sem local",
          `${num(l.estoqueRestante)} / ${num(l.quantidade)} un`,
          brl(l.custoUnitario)
       ];
    });

    await generatePDF({
       title: "Histórico de Lotes de Produção",
       subtitle: `Visão detalhada de movimentos por lote`,
       filename: `historico-producao-${new Date().toISOString().split('T')[0]}`,
       columns: ["Data", "Produto", "Lote", "Unidade", "Saldo/Total", "Custo Unit."],
       data: data
    });
  };

  const userLogado = JSON.parse(localStorage.getItem("precifica_user") || "{}");
  const isAdmin = ["admin", "master"].includes(userLogado.role);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <PageHeader
          title="Produção e Entradas"
          description={isAdmin ? "Gestão de estoque, fichas técnicas e entradas de mercadorias" : "Registro de entradas e produção diária"}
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
              <Button variant="outline" size="icon" onClick={() => exportarEstoque()} className="h-11 w-11 shadow-sm shrink-0" title="Exportar Estoque PDF">
                <Download className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        {temAcessoTotal ? (
          <TabsList className="flex flex-row flex-nowrap overflow-x-auto w-full md:grid md:grid-cols-4 bg-muted/50 p-1 h-auto min-h-12 rounded-xl mb-4 shadow-sm border border-border/40">
            <TabsTrigger value="lancamento" className="rounded-lg data-[state=active]:bg-card data-[state=active]:shadow-sm">Produção & Entradas</TabsTrigger>
            <TabsTrigger value="estoque" className="rounded-lg data-[state=active]:bg-card data-[state=active]:shadow-sm">Estoque Atual</TabsTrigger>
            <TabsTrigger value="historico" className="rounded-lg data-[state=active]:bg-card data-[state=active]:shadow-sm text-xs sm:text-sm">Histórico</TabsTrigger>
            <TabsTrigger value="gestao" className="rounded-lg data-[state=active]:bg-card data-[state=active]:shadow-sm">Indicadores</TabsTrigger>
          </TabsList>
        ) : (
          <TabsList className="flex flex-row flex-nowrap w-full bg-transparent p-0 mb-4 rounded-none">
             <div className="flex-1 text-lg font-black pl-2">Fabricação Exclusiva</div>
          </TabsList>
        )}

        <TabsContent value="lancamento" className="mt-0 outline-none">
          <div className="grid gap-4">
            {produtos?.length === 0 && (
              <Card className="card-surface p-12 text-center border-dashed">
                <Factory className="h-10 w-10 mx-auto text-muted-foreground mb-3 opacity-30" />
                <p className="text-muted-foreground mb-4">Adicione produtos no Catálogo primeiro para gerenciar suas receitas aqui.</p>
                <Button variant="outline" asChild>
                  <a href="/produtos">Ir para Catálogo</a>
                </Button>
              </Card>
            )}

            {produtos?.filter(p => {
              if (selectedOpId === "todas") return true;
              // Para fabricação, mostramos apenas se o filtro for uma fábrica ou se for a fábrica de origem?
              // Geralmente mostramos todos na aba de lançamento/receita.
              return true; 
            }).map((p) => {
              const lotes = producoes?.filter((x) => x.produtoId === p.id) ?? [];
              const estoqueTotal = lotes.reduce((s, l) => s + l.estoqueRestante, 0);
              const r = receitas?.find((x) => x.produtoId === p.id);
              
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
                          <div className="flex flex-wrap gap-3 mt-1">
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                              <Layers className="h-3 w-3" /> Estoque Global: {num(estoqueTotal)} un
                            </span>
                            {r && isAdmin && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-success">
                                <Calculator className="h-3 w-3" /> Ficha OK
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 w-full md:w-auto mt-2 md:mt-0">
                        {isAdmin && (
                          <Button variant="outline" size="sm" onClick={() => abrirReceita(p)} className="rounded-xl flex-1 md:flex-none h-11 border-dashed">
                            <Beaker className="h-4 w-4 sm:mr-2" /> <span className="hidden sm:inline">Ficha Técnica</span>
                          </Button>
                        )}
                         <Button size="sm" onClick={() => abrirFabricacao(p)} className="rounded-xl flex-1 md:flex-none h-11 shadow-md">
                          {p.tipo === "revenda" ? (
                            <><ShoppingBag className="h-4 w-4 mr-2" /> Registrar Compra</>
                          ) : (
                            <><Factory className="h-4 w-4 mr-2" /> {config?.useBatchTracking ? "Registrar Produção" : "Add ao Estoque"}</>
                          )}
                        </Button>
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        {temAcessoTotal && (
          <>
            <TabsContent value="estoque" className="mt-0 outline-none">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 items-start">
            {(() => {
              // Agrupar por Produto + Unidade
              const estConsolidado: Record<string, { produto: Produto; operacao: any; saldo: number }> = {};
              
              producoes?.forEach(l => {
                if (l.estoqueRestante <= 0) return;
                const op = operacoes?.find(o => o.id === l.operacaoId);
                const prod = produtos?.find(p => p.id === l.produtoId);
                if (!prod) return;
                
                // Filtro global aplicado aqui
                if (selectedOpId !== "todas" && String(l.operacaoId) !== selectedOpId) return;

                const key = `${l.produtoId}_${l.operacaoId}`;
                if (!estConsolidado[key]) {
                  estConsolidado[key] = { produto: prod, operacao: op, saldo: 0 };
                }
                estConsolidado[key].saldo += l.estoqueRestante;
              });

              const items = Object.values(estConsolidado).sort((a,b) => a.produto.nome.localeCompare(b.produto.nome));

              if (items.length === 0) {
                return (
                  <div className="col-span-full p-12 text-center border border-dashed rounded-xl bg-muted/10">
                    <p className="text-muted-foreground">Nenhum estoque disponível {selectedOpId !== "todas" ? "nesta unidade" : "no sistema"}.</p>
                  </div>
                );
              }

              return items.map((it, idx) => {
                const lowStock = it.produto.estoqueMinimo !== undefined && it.saldo < it.produto.estoqueMinimo;
                return (
                  <Card key={idx} className={`p-4 border-2 transition-all ${lowStock ? "border-destructive/50 bg-destructive/5" : "border-border bg-card"}`}>
                    <div className="flex justify-between items-start mb-2">
                       <h3 className="font-bold text-base truncate pr-2">{it.produto.nome}</h3>
                       {lowStock && (
                         <span className="text-[9px] font-black uppercase tracking-widest bg-destructive text-white px-1.5 py-0.5 rounded">Repor</span>
                       )}
                    </div>
                    
                    <div className="flex items-center gap-2 mb-4">
                      <span className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground bg-muted px-2 py-0.5 rounded">
                        🏢 {it.operacao?.nome || "Sem Local"}
                      </span>
                    </div>

                    <div className="flex items-end justify-between">
                       <div>
                         <p className="text-[10px] text-muted-foreground uppercase font-black">Saldo Atual</p>
                         <p className={`text-2xl font-black ${lowStock ? "text-destructive" : "text-primary"}`}>{num(it.saldo)} <span className="text-xs font-normal">un</span></p>
                       </div>
                       {it.produto.estoqueMinimo !== undefined && (
                         <div className="text-right">
                           <p className="text-[10px] text-muted-foreground uppercase font-black">Mínimo</p>
                           <p className="text-sm font-bold text-muted-foreground">{num(it.produto.estoqueMinimo)}</p>
                         </div>
                       )}
                    </div>
                    
                    {lowStock && (
                      <div className="mt-3 pt-3 border-t border-destructive/20 text-destructive text-[10px] font-bold uppercase flex items-center gap-1">
                        <AlertCircle className="h-3 w-3" /> Necessário repor {num(it.produto.estoqueMinimo! - it.saldo)} unidades
                      </div>
                    )}
                  </Card>
                );
              });
            })()}
          </div>
        </TabsContent>

        <TabsContent value="historico" className="mt-0 outline-none">
          <div className="flex justify-end mb-4">
            <Button variant="outline" size="sm" onClick={exportarHistorico} className="h-9 rounded-lg border-primary/20">
               <Download className="h-4 w-4 mr-2" /> Exportar Histórico PDF
            </Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 items-start">
             {producoes?.filter(l => {
                if (selectedOpId === "todas") return true;
                return String(l.operacaoId) === selectedOpId;
             }).length === 0 ? (
                <div className="col-span-full p-12 text-center border border-dashed rounded-xl bg-muted/10">
                   <p className="text-muted-foreground">Nenhum histórico {selectedOpId !== "todas" ? "nesta unidade" : "encontrado"}.</p>
                </div>
             ) : (
               producoes?.filter(l => {
                  if (selectedOpId === "todas") return true;
                  return String(l.operacaoId) === selectedOpId;
               }).map((l) => {
                  const prod = produtos?.find(p => p.id === l.produtoId);
                  const opNome = operacoes?.find(o => o.id === l.operacaoId)?.nome;
                  return (
                    <div key={l.id} className="bg-card p-4 rounded-xl shadow-sm border border-border group/lote relative hover:bg-muted/20 transition-colors">
                      {isAdmin && (
                        <div className="absolute top-2 right-2 flex gap-1">
                          {l.estoqueRestante > 0 && operacoes && operacoes.length > 1 && (
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 text-blue-500 hover:text-white hover:bg-blue-500 opacity-100 sm:opacity-0 group-hover/lote:opacity-100 transition-all"
                              title="Transferir para outra filial"
                              onClick={() => {
                                setTransfDestinoId("");
                                setTransfItems([{
                                  id: l.id!,
                                  produtoNome: prod?.nome || "Desconhecido",
                                  lote: l.lote,
                                  saldo: l.estoqueRestante,
                                  quantidade: String(l.estoqueRestante),
                                  custoUnitario: l.custoUnitario,
                                  validade: l.validade,
                                  operacaoOrigemId: l.operacaoId
                                }]);
                                setOpenTransf(true);
                              }}
                            >
                              <Truck className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-muted-foreground hover:text-white hover:bg-destructive opacity-100 sm:opacity-0 group-hover/lote:opacity-100 transition-all"
                            onClick={async () => {
                              if (!confirm("Excluir este lote de produção? Isso afetará o estoque disponível para vendas.")) return;
                              await db.producoes.delete(l.id!);
                              toast.success("Lote excluído");
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      )}
                      <div className="pr-16">
                         <p className="font-bold text-foreground mb-1 truncate">{prod?.nome}</p>
                         <div className="flex justify-between items-center mb-3">
                           <span className={`text-xs font-black uppercase tracking-tighter px-1.5 py-0.5 rounded ${l.isTransfer ? "bg-blue-100 text-blue-700" : "bg-primary/10 text-primary"}`}>
                             {l.lote}
                           </span>
                           <span className="text-[10px] text-muted-foreground">{dateBR(l.data)}</span>
                         </div>
                         {opNome && (
                           <span className="inline-block text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 border border-blue-100 mb-2">
                             🏢 {opNome}
                           </span>
                         )}
                      </div>
                      <div className="flex items-end justify-between pt-2 border-t border-border/50">
                        {isAdmin && (
                          <div>
                            <p className="text-[10px] text-muted-foreground uppercase font-bold">Custo Unitário</p>
                            <p className="font-bold text-foreground text-sm">{brl(l.custoUnitario)}</p>
                          </div>
                        )}
                        <div className={isAdmin ? "text-right" : ""}>
                           <p className="text-[10px] text-muted-foreground uppercase font-bold">Saldo do Lote</p>
                           <p className="font-bold text-primary text-sm">{num(l.estoqueRestante)} / {num(l.quantidade)} <span className="text-[10px] font-normal">un</span></p>
                        </div>
                      </div>
                    </div>
                  );
               })
             )}
          </div>
        </TabsContent>

        <TabsContent value="gestao" className="mt-0 outline-none">
          {(() => {
            const hoje = new Date();
            let pStart = hoje.getTime();
            let pEnd = hoje.getTime();
            let txtHoje = "De Hoje";

            if (gestaoPeriodo === "hoje") {
               pStart = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate(), 0, 0, 0).getTime();
               pEnd = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate(), 23, 59, 59).getTime();
            } else if (gestaoPeriodo === "semana") {
               pStart = startOfWeek(hoje, { weekStartsOn: 1 }).getTime();
               pEnd = endOfWeek(hoje, { weekStartsOn: 1 }).getTime();
               txtHoje = "Da Semana";
            } else {
               pStart = startOfMonth(hoje).getTime();
               pEnd = endOfMonth(hoje).getTime();
               txtHoje = "Deste Mês";
            }

            const pRange = (producoes || [])
              .filter(p => !p.isTransfer) // IGNORAR TRANSFERÊNCIAS NO RANKING DE PRODUÇÃO
              .filter(p => p.data >= pStart && p.data <= pEnd);
            
            const aRange = avarias?.filter(a => a.data >= pStart && a.data <= pEnd && a.motivo !== "Desvio / Auditoria") || [];

            const volFab = pRange.reduce((s, p) => s + p.quantidade, 0);
            const CustoFab = pRange.reduce((s, p) => s + p.custoTotal, 0);
            
            const volAv = aRange.reduce((s, a) => s + a.quantidade, 0);
            const custoAv = aRange.reduce((s, a) => s + a.custoTotal, 0);

            const top = (produtos || []).map(prod => {
              const f = pRange.filter(x => x.produtoId === prod.id);
              const q = f.reduce((s, x) => s + x.quantidade, 0);
              const t = f.reduce((s, x) => s + x.custoTotal, 0);
              return { ...prod, qtdProd: q, custoProd: t };
            }).filter(x => x.qtdProd > 0).sort((a,b) => b.qtdProd - a.qtdProd);

            return (
              <div className="space-y-6">
                <div className="flex bg-card p-1 rounded-xl border w-full max-w-sm mx-auto shadow-sm">
                  <button onClick={() => setGestaoPeriodo("hoje")} className={`flex-1 text-sm font-bold py-2 rounded-lg transition-colors ${gestaoPeriodo === "hoje" ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground hover:bg-muted"}`}>
                     Hoje
                  </button>
                  <button onClick={() => setGestaoPeriodo("semana")} className={`flex-1 text-sm font-bold py-2 rounded-lg transition-colors ${gestaoPeriodo === "semana" ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground hover:bg-muted"}`}>
                     Semana
                  </button>
                  <button onClick={() => setGestaoPeriodo("mes")} className={`flex-1 text-sm font-bold py-2 rounded-lg transition-colors ${gestaoPeriodo === "mes" ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground hover:bg-muted"}`}>
                     Mês
                  </button>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                   <Card className="p-6 card-surface flex flex-col justify-between shadow-sm relative overflow-hidden border-success/30">
                      <div className="absolute -right-4 -top-4 opacity-10">
                         <Factory className="h-40 w-40 text-success" />
                      </div>
                      <div className="relative">
                        <p className="text-[10px] uppercase font-black tracking-widest text-success mb-2">Volume Útil Fabricado ({txtHoje})</p>
                        <p className="text-4xl font-black text-foreground">{num(volFab)} <span className="text-sm font-normal text-muted-foreground uppercase">un</span></p>
                      </div>
                      <div className="mt-6 pt-4 border-t border-border flex justify-between relative">
                         <span className="text-xs text-muted-foreground font-bold uppercase">Investimento Acumulado:</span>
                         <span className="text-sm font-black text-success">{brl(CustoFab)}</span>
                      </div>
                   </Card>

                   <Card className="p-6 card-surface flex flex-col justify-between shadow-sm relative overflow-hidden bg-destructive/5 border-destructive/20 text-destructive">
                      <div className="absolute -right-4 -top-4 opacity-5">
                         <AlertCircle className="h-40 w-40 text-destructive" />
                      </div>
                      <div className="relative">
                        <p className="text-[10px] uppercase font-black tracking-widest text-destructive mb-2">Desperdício / Avarias na Fábrica ({txtHoje})</p>
                        <p className="text-4xl font-black">{num(volAv)} <span className="text-sm font-normal opacity-80 uppercase">un</span></p>
                      </div>
                      <div className="mt-6 pt-4 border-t border-destructive/20 flex justify-between relative">
                         <span className="text-xs opacity-90 font-bold uppercase">Prejuízo Financeiro:</span>
                         <span className="text-sm font-black">{brl(custoAv)}</span>
                      </div>
                   </Card>
                </div>

                <Card className="card-surface p-4 sm:p-6 shadow-sm border-none bg-muted/5">
                  <h3 className="font-bold text-lg mb-4 text-foreground/80">Ranking de Produção {txtHoje}</h3>
                  {top.length === 0 ? (
                    <div className="p-8 text-center text-muted-foreground">Fábrica inativa ou sem remessas concluídas neste período.</div>
                  ) : (
                    <div className="space-y-4">
                      {top.map((t, idx) => (
                         <div key={t.id} className="flex flex-col sm:flex-row justify-between sm:items-center p-3 rounded-xl bg-card border border-border shadow-sm hover:border-primary/20 transition-all gap-2">
                           <div className="flex items-center gap-4">
                             <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary font-black flex items-center justify-center text-lg">{idx + 1}º</div>
                             <p className="font-bold text-sm sm:text-base">{t.nome}</p>
                           </div>
                           <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6 text-sm text-right">
                             <div className="bg-muted p-2 rounded-lg">
                               <p className="text-[10px] text-muted-foreground uppercase font-black mb-0.5">Volume</p>
                               <span className="font-black text-primary text-base">{num(t.qtdProd)} un</span>
                             </div>
                             <div className="p-2">
                               <p className="text-[10px] text-muted-foreground uppercase font-black mb-0.5">Custo Alocado</p>
                               <span className="font-bold text-muted-foreground">{brl(t.custoProd)}</span>
                             </div>
                           </div>
                         </div>
                      ))}
                    </div>
                  )}
                </Card>
              </div>
            );
          })()}
            </TabsContent>
          </>
        )}
      </Tabs>

      <Dialog open={openRec} onOpenChange={setOpenRec}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Beaker className="h-5 w-5 text-primary" /> Ficha Técnica: {produtoSel?.nome}
            </DialogTitle>
          </DialogHeader>
          <div className="grid gap-6 py-4">
            <div className="bg-primary/5 p-4 rounded-xl border border-primary/20 flex flex-col items-center justify-center text-center">
               <p className="text-xs text-muted-foreground font-bold uppercase tracking-widest mb-1">Custo Estimado por Unidade</p>
               <p className="text-4xl font-black text-primary">{brl(custoCalc)}</p>
            </div>

            <div className="grid gap-2">
              <Label>Rendimento da Ficha (Unidades Produzidas)</Label>
              <Input
                placeholder="Ex: 10"
                value={rendimento}
                onChange={(e) => {
                  setRendimento(e.target.value);
                  recalcCusto(itens, parseFloat(e.target.value.replace(",", ".")) || 1);
                }}
                inputMode="decimal"
                className="h-11"
              />
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between pb-1">
                <Label className="text-base font-bold">Insumos Necessários</Label>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-primary hover:bg-primary-soft"
                  onClick={() => {
                    if (!insumos?.length) return;
                    const novo = [...itens, { insumoId: insumos[0].id!, quantidade: 0 }];
                    setItens(novo);
                  }}
                >
                  <Plus className="h-4 w-4 mr-1" /> Adicionar Insumo
                </Button>
              </div>
              
              <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2 scrollbar-thin">
                {itens.length === 0 && (
                  <div className="p-8 text-center bg-secondary/30 rounded-xl border border-dashed border-border text-muted-foreground text-sm">
                    Nenhum insumo adicionado ainda.
                  </div>
                )}
                {itens.map((it, idx) => {
                  const ins = insumos?.find((x) => x.id === it.insumoId);
                  return (
                    <div key={idx} className="flex gap-2 items-center p-2 bg-card rounded-lg border border-border group">
                      <Combobox
                        placeholder="Pesquisar insumo..."
                        options={insumos?.map(x => ({ value: String(x.id), label: x.nome })) || []}
                        value={String(it.insumoId)}
                        onValueChange={(v) => {
                          const novo = [...itens];
                          novo[idx] = { ...it, insumoId: parseInt(v) };
                          setItens(novo);
                          recalcCusto(novo, parseFloat(rendimento.replace(",", ".")) || 1);
                        }}
                        className="flex-1 bg-transparent border-none shadow-none focus-visible:ring-0"
                      />
                      <div className="flex items-center gap-2 w-32 shrink-0">
                        <Input
                          className="text-right h-8"
                          placeholder="0"
                          value={it.quantidade || ""}
                          onChange={(e) => {
                            const novo = [...itens];
                            novo[idx] = { ...it, quantidade: parseFloat(e.target.value) || 0 };
                            setItens(novo);
                            recalcCusto(novo, parseFloat(rendimento.replace(",", ".")) || 1);
                          }}
                        />
                        <span className="text-xs text-muted-foreground w-6 font-medium">{ins?.unidade}</span>
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive shrink-0"
                        onClick={() => {
                          const novo = itens.filter((_, i) => i !== idx);
                          setItens(novo);
                          recalcCusto(novo, parseFloat(rendimento.replace(",", ".")) || 1);
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenRec(false)}>Fechar sem Salvar</Button>
            <Button onClick={salvarReceita} className="px-8 shadow-lg shadow-primary/20">Salvar Ficha Técnica</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={openFab} onOpenChange={setOpenFab}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {produtoSel?.tipo === "revenda" ? (
                <><ShoppingBag className="h-5 w-5 text-primary" /> Entrada de Mercadoria</>
              ) : (
                <><Factory className="h-5 w-5 text-primary" /> Registrar Produção</>
              )}
            </DialogTitle>
          </DialogHeader>
          <div className="grid gap-6 py-4">
            <div className="p-4 bg-muted/30 rounded-xl border border-border">
              <p className="text-[10px] text-muted-foreground font-black uppercase tracking-widest mb-1">Produto Selecionado</p>
              <p className="text-lg font-bold">{produtoSel?.nome}</p>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="fab-lote">Identificação do Lote (Sugerido)</Label>
              <Input 
                id="fab-lote" 
                value={lote} 
                onChange={(e) => setLote(e.target.value)} 
                className="h-11 font-mono uppercase" 
                placeholder="Ex: L20240419"
              />
              <p className="text-[10px] text-muted-foreground italic">* O sistema sugere um lote único por dia para este produto.</p>
            </div>
            
            <div className="grid gap-2">
              <Label htmlFor="fab-qtd">
                {produtoSel?.tipo === "revenda" ? "Quantidade Comprada (Unidades)" : "Quantidade Produzida (unidades)"}
              </Label>
              <Input id="fab-qtd" placeholder="0" value={qtdFab} onChange={(e) => setQtdFab(e.target.value)} inputMode="decimal" className="h-11 border-primary/20" />
            </div>

            {produtoSel?.tipo === "revenda" && (
              <div className="grid gap-2">
                <Label htmlFor="custo-compra">Valor Total Pago pelo Lote</Label>
                <Input 
                  id="custo-compra" 
                  placeholder="0,00" 
                  value={custoCompra} 
                  onChange={(e) => setCustoCompra(e.target.value)} 
                  inputMode="decimal" 
                  className="h-11 border-blue-200" 
                />
                <p className="text-[10px] text-muted-foreground italic">* O sistema calculará o custo unitário automaticamente.</p>
              </div>
            )}

            {operacoes && operacoes.length > 0 && (
              <div className="grid gap-2">
                <Label>Filial / Galpão de Destino</Label>
                <Select value={fabOperacaoId} onValueChange={(v) => { setFabOperacaoId(v); localStorage.setItem("precifica_last_op", v); }}>
                  <SelectTrigger className="h-11">
                    <SelectValue placeholder="Selecione onde este estoque ficará" />
                  </SelectTrigger>
                  <SelectContent>
                    {operacoes.map(op => (
                      <SelectItem key={op.id} value={String(op.id)}>{op.nome} ({op.tipo})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="border border-border/50 rounded-xl overflow-hidden mt-2">
              <button
                type="button"
                className={`w-full flex items-center gap-2 p-3 text-sm font-bold transition-colors ${temGasto ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/40' : 'bg-muted/30 text-muted-foreground hover:bg-muted/50'}`}
                onClick={() => setTemGasto(!temGasto)}
              >
                <AlertCircle className="h-4 w-4 shrink-0" /> 
                {temGasto ? "Remover Gastos Ocultos / Imprevistos" : "Adicionar Gastos Ocultos (+)"}
              </button>
              
              {temGasto && (
                <div className="p-4 bg-background border-t border-border/50 space-y-4">
                  <div className="flex gap-4">
                    <label className="flex items-center gap-2 text-sm cursor-pointer select-none text-foreground/80">
                      <input type="radio" checked={gastoTipo === "percentual"} onChange={() => setGastoTipo("percentual")} className="accent-orange-500" /> Percentual (%)
                    </label>
                    <label className="flex items-center gap-2 text-sm cursor-pointer select-none text-foreground/80">
                      <input type="radio" checked={gastoTipo === "fixo"} onChange={() => setGastoTipo("fixo")} className="accent-orange-500" /> Valor Fixo (R$)
                    </label>
                  </div>
                  
                  <div>
                    <Label className="text-muted-foreground mb-1 block">{gastoTipo === "fixo" ? "R$ Acrescidos no custo deste Lote" : "% cobrado sobre o custo base da produção"}</Label>
                    <Input 
                      placeholder="0,00" 
                      value={gastoValor} 
                      onChange={(e) => setGastoValor(e.target.value)} 
                      inputMode="decimal" 
                      className="border-orange-500/30 focus-visible:ring-orange-500" 
                    />
                  </div>
                  
                  {parseFloat(gastoValor.replace(",", ".")) > 0 && parseFloat(qtdFab.replace(",", ".")) > 0 && (
                    <div className="p-2.5 bg-orange-50 dark:bg-orange-950/20 text-orange-800 dark:text-orange-300 rounded-lg text-xs font-medium border border-orange-200 dark:border-orange-900">
                      O sistema calculará esse prejuízo no ato de gravar distribuindo o peso em cada unidade fabricada.
                    </div>
                  )}
                </div>
              )}
            </div>
            
            {produtoSel?.validadeDias && (
              <div className="flex items-center gap-2 p-3 bg-blue-50 dark:bg-blue-950/20 text-blue-600 rounded-xl border border-blue-100 dark:border-blue-900/40">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <p className="text-xs font-medium">Validade calculada para {dateBR(Date.now() + produtoSel.validadeDias * 24 * 3600 * 1000)}.</p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenFab(false)}>Cancelar</Button>
            <Button onClick={salvarFabricacao} className="shadow-lg shadow-primary/20">Registrar Lote</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={openTransf} onOpenChange={setOpenTransf}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Truck className="h-5 w-5 text-blue-500" /> Guia de Transferência / Remessa
            </DialogTitle>
          </DialogHeader>
          
          <div className="grid gap-6 py-4">
            <div className="space-y-4">
              <div className="grid gap-2">
                <Label className="text-base font-bold">1. Selecione a Loja de Destino</Label>
                <Select value={transfDestinoId} onValueChange={setTransfDestinoId}>
                  <SelectTrigger className="h-12 border-blue-200 bg-blue-50/30">
                    <SelectValue placeholder="Para onde estas mercadorias estão indo?" />
                  </SelectTrigger>
                  <SelectContent>
                    {operacoes?.filter(o => o.id !== transfItems[0]?.operacaoOrigemId).map(op => (
                      <SelectItem key={op.id} value={String(op.id)}>{op.nome} ({op.tipo})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-base font-bold">2. Itens da Remessa</Label>
                  <Combobox
                    placeholder="Adicionar outro produto..."
                    options={producoes?.filter(l => l.estoqueRestante > 0 && l.operacaoId === transfItems[0]?.operacaoOrigemId && !transfItems.find(it => it.id === l.id)).map(l => ({
                        value: String(l.id),
                        label: `${produtos?.find(p => p.id === l.produtoId)?.nome} (Lote: ${l.lote} - Saldo: ${num(l.estoqueRestante)})`
                    })) || []}
                    onValueChange={(val) => {
                       const l = producoes?.find(x => x.id === parseInt(val));
                       if (!l) return;
                       const prod = produtos?.find(p => p.id === l.produtoId);
                       setTransfItems([...transfItems, {
                          id: l.id!,
                          produtoNome: prod?.nome || "Desconhecido",
                          lote: l.lote,
                          saldo: l.estoqueRestante,
                          quantidade: String(l.estoqueRestante),
                          custoUnitario: l.custoUnitario,
                          validade: l.validade,
                          operacaoOrigemId: l.operacaoId
                       }]);
                    }}
                    className="w-64"
                  />
                </div>

                <div className="grid gap-2">
                   {transfItems.map((it, idx) => (
                     <Card key={it.id} className="p-3 border-border bg-muted/20 relative group/it">
                       <Button 
                         variant="ghost" 
                         size="icon" 
                         className="absolute -top-2 -right-2 h-6 w-6 bg-destructive text-white hover:bg-destructive/90 rounded-full shadow-md"
                         onClick={() => setTransfItems(transfItems.filter((_, i) => i !== idx))}
                       >
                         <Trash2 className="h-3 w-3" />
                       </Button>
                       <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                         <div className="flex-1">
                            <p className="font-bold text-sm">{it.produtoNome}</p>
                            <div className="flex gap-2">
                               <span className="text-[10px] font-black uppercase text-primary tracking-tighter bg-primary/10 px-1.5 py-0.5 rounded">Lote: {it.lote}</span>
                               <span className="text-[10px] text-muted-foreground uppercase font-bold">Saldo: {num(it.saldo)} un</span>
                            </div>
                         </div>
                         <div className="w-full sm:w-32 flex items-center gap-2">
                            <Input 
                               value={it.quantidade} 
                               onChange={(e) => {
                                  const novo = [...transfItems];
                                  novo[idx].quantidade = e.target.value;
                                  setTransfItems(novo);
                               }}
                               className="h-10 text-right font-black"
                               placeholder="Qtd..."
                               inputMode="decimal"
                            />
                            <span className="text-xs text-muted-foreground">un</span>
                         </div>
                       </div>
                       {parseFloat(it.quantidade.replace(",",".")) > it.saldo && (
                         <p className="text-[10px] text-destructive font-bold mt-1 animate-pulse">Quantidade maior que o saldo disponível!</p>
                       )}
                     </Card>
                   ))}
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="sticky bottom-0 bg-background pt-4 border-t">
            <Button variant="outline" onClick={() => setOpenTransf(false)}>Cancelar Remessa</Button>
            <Button 
              className="bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-200"
              disabled={!transfDestinoId || transfItems.length === 0 || transfItems.some(it => {
                 const q = parseFloat(it.quantidade.replace(",",".")) || 0;
                 return q <= 0 || q > it.saldo;
              })}
              onClick={async () => {
                 const destId = parseInt(transfDestinoId);
                 const destOp = operacoes?.find(o => o.id === destId);
                 
                 await db.transaction("rw", db.producoes, async () => {
                    for (const it of transfItems) {
                       const qtd = parseFloat(it.quantidade.replace(",",".")) || 0;
                       const originalLote = await db.producoes.get(it.id);
                       if (!originalLote) continue;

                       // Cria no destino
                       await db.producoes.add({
                          produtoId: originalLote.produtoId,
                          lote: originalLote.lote + "-T",
                          isTransfer: true, // MARCAR COMO TRANSFERÊNCIA
                          quantidade: qtd,
                          custoUnitario: originalLote.custoUnitario,
                          custoTotal: originalLote.custoUnitario * qtd,
                          data: Date.now(),
                          operacaoId: destId,
                          usuarioId: userLogado.id,
                          validade: originalLote.validade,
                          estoqueRestante: qtd
                       });

                       // Debita na origem
                       await db.producoes.update(it.id, {
                          estoqueRestante: originalLote.estoqueRestante - qtd
                       });
                    }
                 });

                 toast.success(`Remessa concluída com sucesso para ${destOp?.nome}!`);
                 setOpenTransf(false);
              }}
            >
              Confirmar Transferência de {transfItems.length} Item(ns)
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
