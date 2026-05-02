import { useState, useEffect, useCallback, useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import { trackDeletion } from "@/lib/sync";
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
  CheckCircle2,
  Minus,
  Maximize,
  Minimize,
  Search,
  Filter,
  RefreshCw,
  QrCode
} from "lucide-react";
import { brl, dateBR, num } from "@/lib/format";
import { generatePDF } from "@/lib/reports";
import { addDays, startOfMonth, endOfMonth, parseISO } from "date-fns";
import { toast } from "sonner";
import { criarPagamentoPix, verificarStatusPagamento } from "@/lib/asaas";
import HelpTooltip from "@/components/HelpTooltip";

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

  const activeUser = JSON.parse(localStorage.getItem("precifica_user") || "{}");
  const isMasterOrAdmin = ["admin", "master"].includes(activeUser.role);
  const perms = activeUser.modulos_acesso || [];
  
  const hasLancamento = isMasterOrAdmin || perms.includes("lancamento");
  const hasHistorico = isMasterOrAdmin || perms.includes("historico");
  
  const temAcessoTotal = hasLancamento && hasHistorico;
  const isAdmin = isMasterOrAdmin;

  const [itens, setItens] = useState<ItemVenda[]>([]);
  const [clienteId, setClienteId] = useState<string>("");
  const [modo, setModo] = useState<"direta" | "revenda">("direta");
  
  const [pagamentoModo, setPagamentoModo] = useState<"avista" | "prazo" | "parcelado">("avista");
  const [formaPagamento, setFormaPagamento] = useState<string>("Pix");
  const [prazoDias, setPrazoDias] = useState<string>("30");
  const [customDataVencimento, setCustomDataVencimento] = useState<string>("");
  const [qtdParcelas, setQtdParcelas] = useState<string>("2");
  const [parcelas, setParcelas] = useState<{ id: string; data: string; valor: number }[]>([]);
  
  const [temAvaria, setTemAvaria] = useState(false);
  const [avariaProdutoId, setAvariaProdutoId] = useState<string>("");
  const [qtdAvaria, setQtdAvaria] = useState("");
  const [motivoAvaria, setMotivoAvaria] = useState("");
  
  const [activeTab, setActiveTab] = useState(hasLancamento ? "lancamento" : "historico");
  const [operacaoId, setOperacaoId] = useState<string>(localStorage.getItem("precifica_last_op") || "");

  const [busca, setBusca] = useState("");
  const [filtroStatus, setFiltroStatus] = useState("todos");
  const [dataInicio, setDataInicio] = useState(startOfMonth(new Date()));
  const [dataFim, setDataFim] = useState(endOfMonth(new Date()));
  const [filtroOpId, setFiltroOpId] = useState("todas");

  const [buscaProduto, setBuscaProduto] = useState("");
  const [categoriaSel, setCategoriaSel] = useState("todas");
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Estados PIX Asaas
  const [pixModalOpen, setPixModalOpen] = useState(false);
  const [pixQrCode, setPixQrCode] = useState<{ encodedImage: string, payload: string } | null>(null);
  const [currentPaymentId, setCurrentPaymentId] = useState<string | null>(null);
  const [isGeneratingPix, setIsGeneratingPix] = useState(false);
  const [showCartMobile, setShowCartMobile] = useState(false);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(e => console.log(e));
    } else {
      if (document.exitFullscreen) document.exitFullscreen();
    }
  };

  useEffect(() => {
    const handleFs = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", handleFs);
    return () => document.removeEventListener("fullscreenchange", handleFs);
  }, []);

  const categorias = useMemo(() => {
    if (!produtos) return [];
    const cats = new Set(produtos.map(p => p.categoria).filter(Boolean));
    return ["todas", ...Array.from(cats)];
  }, [produtos]);

  const produtosFiltrados = useMemo(() => {
    if (!produtos) return [];
    return produtos.filter(p => {
      const matchBusca = p.nome.toLowerCase().includes(buscaProduto.toLowerCase()) || (p.sku && p.sku.toLowerCase().includes(buscaProduto.toLowerCase()));
      const matchCat = categoriaSel === "todas" ? true : p.categoria === categoriaSel;
      return matchBusca && matchCat;
    });
  }, [produtos, buscaProduto, categoriaSel]);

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

  const handleAddToCart = useCallback((p: any) => {
    const estoque = getEstoqueInfo(String(p.id));
    if (estoque.total <= 0) return toast.error("Produto sem estoque disponível!");
    
    setItens(prev => {
      const existing = prev.find(c => c.produtoId === String(p.id));
      if (existing) {
        const currentQtd = parseFloat(existing.qtd.replace(",", ".")) || 0;
        if (currentQtd + 1 > estoque.total) {
           toast.error("Estoque insuficiente!");
           return prev;
        }
        return prev.map(c => c.produtoId === String(p.id) ? { ...c, qtd: String(currentQtd + 1) } : c);
      } else {
        const hasEmpty = prev.length === 1 && !prev[0].produtoId;
        const newItem = { id: `item-${Date.now()}`, produtoId: String(p.id), qtd: "1", preco: String(p.precoVendaSugerido || 0).replace(".", ",") };
        return hasEmpty ? [newItem] : [...prev, newItem];
      }
    });
  }, [getEstoqueInfo, setItens]);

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

  const handleGerarPix = async () => {
    if (totalGeral <= 0) return toast.error("Adicione itens à venda");
    
    const cliente = clientes?.find(c => String(c.id) === clienteId);
    if (!cliente) return toast.error("Selecione um cliente cadastrado para gerar PIX");
    if (!cliente.documento) return toast.error("O cliente precisa ter CPF/CNPJ cadastrado");

    try {
      setIsGeneratingPix(true);
      const res = await criarPagamentoPix(totalGeral, {
        name: cliente.nome,
        cpfCnpj: cliente.documento,
        email: cliente.email || "",
        phone: cliente.telefone || ""
      }, `Venda Precifica - Cliente: ${cliente.nome}`);

      setPixQrCode({ encodedImage: res.encodedImage, payload: res.payload });
      setCurrentPaymentId(res.paymentId);
      setPixModalOpen(true);
      setFormaPagamento("Pix");
      
      toast.success("PIX gerado com sucesso!");
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setIsGeneratingPix(false);
    }
  };

  useEffect(() => {
    let interval: any;
    if (pixModalOpen && currentPaymentId) {
      interval = setInterval(async () => {
        try {
          const status = await verificarStatusPagamento(currentPaymentId);
          if (status === "RECEIVED" || status === "CONFIRMED") {
            toast.success("Pagamento PIX recebido!");
            setPixModalOpen(false);
            salvar(); // Finaliza a venda automaticamente
          }
        } catch (e) {
          console.error("Erro ao verificar status PIX", e);
        }
      }, 5000);
    }
    return () => clearInterval(interval);
  }, [pixModalOpen, currentPaymentId]);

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
      await db.transaction("rw", [db.vendas, db.avarias, db.producoes, db.receitas, db.compras], async () => {
        for (const item of itensValidos) {
          const qValue = parseFloat(item.qtd.replace(",", ".")) || 0;
          const pValue = parseFloat(item.preco.replace(",", ".")) || 0;
          const lotesProd = getLotesProduto(item.produtoId);

          // Buscar receita para baixa de insumos
          const receita = await db.receitas.where("produtoId").equals(parseInt(item.produtoId)).first();
          
          if (receita && receita.rendimento > 0) {
            const prop = qValue / receita.rendimento;
            for (const rItem of receita.itens) {
              const qtdParaBaixar = rItem.quantidade * prop;
              let restanteBaixar = qtdParaBaixar;
              
              // Baixa FIFO nas compras
              const comprasInsumo = await db.compras.where("insumoId").equals(rItem.insumoId).toArray();
              const comprasOrd = comprasInsumo.sort((a, b) => a.data - b.data);
              
              for (const c of comprasOrd) {
                 if (restanteBaixar <= 0) break;
                 const qtdAtual = c.quantidadeRestante !== undefined ? c.quantidadeRestante : c.quantidade;
                 if (qtdAtual <= 0) continue;
                 
                 const abatido = Math.min(qtdAtual, restanteBaixar);
                 await db.compras.update(c.id!, {
                    quantidadeRestante: qtdAtual - abatido
                 });
                 restanteBaixar -= abatido;
              }
            }
          }

          const insertVendaFinanceiro = async (loteId: number, qtdFinal: number, pValue: number) => {
            const baseVendaData = {
              produtoId: parseInt(item.produtoId),
              producaoId: loteId,
              clienteId: clienteId ? parseInt(clienteId) : undefined,
              operacaoId: operacaoId ? parseInt(operacaoId) : undefined,
              modo,
              origem: "interno" as const,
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
                  parcelaInfo: `${i + 1}/${parcelas.length}`,
                  formaPagamento: undefined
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
                dataVencimento: vVenc,
                formaPagamento: pagamentoModo === "avista" ? formaPagamento : undefined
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
      if (!isFullscreen) {
        setActiveTab("historico");
      }
      toast.success(`${itensValidos.length} produto(s) vendido(s) com sucesso!`);

      // ─── Vinculação automática Pedido → Venda ─────────────────────────────
      // Se o cliente selecionado tem nome, verifica se existe pedido pendente
      if (clienteId && clienteId !== "0") {
        const cli = clientes?.find(c => String(c.id) === clienteId);
        if (cli?.nome) {
          try {
            const pedidosPendentes = await db.pedidos
              .where("nomeCliente").equalsIgnoreCase(cli.nome)
              .filter(p => p.status !== "entregue" && p.status !== "cancelado")
              .toArray();
            if (pedidosPendentes.length > 0) {
              for (const pedido of pedidosPendentes) {
                await db.pedidos.update(pedido.id!, {
                  status: "entregue",
                  dataEntregaRealizada: Date.now(),
                  synced: 0,
                });
              }
              toast.success(`🎉 ${pedidosPendentes.length} pedido(s) de "${cli.nome}" marcado(s) como Entregue!`);
            }
          } catch { /* silent */ }
        }
      }
    } catch (err) {
      toast.error("Erro ao registrar venda. Tente novamente.");
      console.error(err);
    }
  };

  const excluir = async (v: any) => {
    if (!isAdmin) {
      await db.solicitacoes.add({
        tipo: "excluir_venda",
        dados: v,
        usuarioId: activeUser.id,
        usuarioNome: activeUser.email,
        data: Date.now(),
        status: "pendente"
      });
      return toast.info("Solicitação de cancelamento enviada para aprovação do administrador.");
    }
    if (!confirm("Excluir esta venda? O estoque do lote será restaurado.")) return;
    
    const lote = producoes?.find(p => p.id === v.producaoId);
    await db.transaction("rw", [db.vendas, db.producoes], async () => {
      if (lote) {
        await db.producoes.update(lote.id!, { 
          estoqueRestante: lote.estoqueRestante + v.quantidade 
        });
      }
      await trackDeletion("vendas", v.id);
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
        const op = operacoes?.find(o => o.id === v.operacaoId);
        return [
           dateBR(v.data),
           prod?.nome || "Desconhecido",
           cli?.nome || "Consumidor Final",
           `${num(v.quantidade)} un`,
           op?.nome || "-",
           brl(v.total)
        ];
     });

      await generatePDF({
         title: "Relatório de Vendas",
         subtitle: `Período: ${dateBR(dataInicio.getTime())} até ${dateBR(dataFim.getTime())}${filtroOpId !== 'todas' ? ` - Unidade: ${operacoes?.find(o => String(o.id) === filtroOpId)?.nome}` : ''}`,
         filename: `vendas-${new Date().toISOString().split('T')[0]}`,
         columns: ["Data", "Produto", "Cliente", "Qtd", "Unidade", "Total"],
         data: rows
      });
  };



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
    <div className={`space-y-3 md:space-y-6 ${isFullscreen ? 'pdv-fullscreen' : ''}`}>
      {isFullscreen && (
        <style>{`
          aside, header:not(.pdv-header), nav { display: none !important; }
          button[aria-label="Contato WhatsApp"] { display: none !important; }
          main { padding: 0 !important; max-width: none !important; margin: 0 !important; height: 100vh !important; }
          body { overflow: hidden; background: hsl(var(--background)); }
          .pdv-fullscreen { 
            position: fixed; 
            inset: 0; 
            z-index: 40; 
            background: hsl(var(--background)); 
            display: flex; 
            flex-direction: column; 
            padding: 1rem;
            height: 100vh;
            width: 100vw;
          }
        `}</style>
      )}

      {!isFullscreen && (
        <PageHeader
          title="Ponto de Venda"
          description="Registre rapidamente saídas e vendas do negócio"
          tutorialId="vendas"
        />
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab} className={`w-full ${isFullscreen ? 'flex-1 flex flex-col min-h-0' : ''}`}>
        {!isFullscreen && (
          hasLancamento || hasHistorico ? (
            <TabsList className={`grid grid-cols-${(hasLancamento ? 1 : 0) + (hasHistorico ? 1 : 0)} bg-muted/50 p-1 h-auto min-h-10 md:min-h-12 rounded-xl mb-2 md:mb-4 shadow-sm border border-border/40`}>
              {hasLancamento && <TabsTrigger value="lancamento" className="rounded-lg data-[state=active]:bg-card data-[state=active]:shadow-sm text-xs md:text-sm flex items-center gap-1">Caixa Livre (PDV) <HelpTooltip content="Registre vendas diretamente. Selecione os produtos, quantidades e finalize a venda." /></TabsTrigger>}
              {hasHistorico && <TabsTrigger value="historico" className="rounded-lg data-[state=active]:bg-card data-[state=active]:shadow-sm text-xs md:text-sm flex items-center gap-1">Histórico de Vendas <HelpTooltip content="Consulte todas as vendas registradas, com filtro por período, status e unidade." /></TabsTrigger>}
            </TabsList>
          ) : (
            <div className="p-12 text-center text-muted-foreground italic">
              Você não possui acesso às abas de Vendas.
            </div>
          )
        )}

        <TabsContent value="lancamento" className={`mt-0 outline-none ${isFullscreen ? 'flex-1 min-h-0 flex flex-col' : ''}`}>
          <div className={`flex flex-col lg:flex-row gap-4 ${isFullscreen ? 'h-full flex-1 min-h-0' : 'h-[calc(100vh-220px)] min-h-[600px]'}`}>
             {/* Left Area: Grid */}
             <div className="flex-1 flex flex-col bg-card border border-border/50 rounded-xl overflow-hidden shadow-sm min-h-0">
                <div className="p-2 md:p-3 border-b border-border flex items-center justify-between gap-2 bg-muted/20 pdv-header shrink-0">
                   <div className="flex-1 relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3 w-3 md:h-4 md:w-4 text-muted-foreground" />
                      <Input 
                        placeholder="Buscar produto..." 
                        value={buscaProduto} 
                        onChange={e => setBuscaProduto(e.target.value)}
                        className="pl-8 md:pl-9 h-9 md:h-11 text-xs md:text-sm bg-background"
                      />
                   </div>
                   <Select value={categoriaSel} onValueChange={setCategoriaSel}>
                      <SelectTrigger className="w-[140px] md:w-[180px] h-9 md:h-11 text-xs md:text-sm bg-background">
                         <SelectValue placeholder="Categoria" />
                      </SelectTrigger>
                      <SelectContent>
                         {categorias.map(c => <SelectItem key={c} value={c}>{c === "todas" ? "Todas Categorias" : c}</SelectItem>)}
                      </SelectContent>
                   </Select>
                   <Button variant="outline" size="icon" onClick={toggleFullscreen} className="h-11 w-11 shrink-0 hidden md:flex">
                      {isFullscreen ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}
                   </Button>
                </div>
                <div className="flex-1 overflow-y-auto p-4 bg-muted/10">
                   <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 md:gap-4 pb-36 lg:pb-4">
                      {produtosFiltrados.map(p => {
                         const est = getEstoqueInfo(String(p.id));
                         const hasStock = est.total > 0;
                         return (
                            <button 
                               key={p.id}
                               onClick={() => hasStock && handleAddToCart(p)}
                               className={`group flex flex-col text-left rounded-2xl border-2 overflow-hidden transition-all duration-300 ease-out active:scale-95 ${hasStock ? 'border-border/40 bg-card hover:border-primary/60 hover:shadow-[0_8px_30px_rgb(0,0,0,0.12)] hover:-translate-y-1 cursor-pointer' : 'border-destructive/20 bg-destructive/5 opacity-60 cursor-not-allowed'}`}
                            >
                               {/* Image placeholder or real image if we add it to product later */}
                               <div className="h-24 sm:h-32 bg-muted/20 w-full flex items-center justify-center relative border-b border-border/40 overflow-hidden">
                                  {p.foto ? (
                                    <img src={p.foto} alt={p.nome} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />
                                  ) : (
                                    <Package className="h-8 w-8 text-muted-foreground/30 transition-transform duration-500 group-hover:scale-125 group-hover:text-primary/40" />
                                  )}
                                  <div className={`absolute top-2 right-2 px-2 py-0.5 rounded-full text-[10px] font-black tracking-wider shadow-sm transition-transform duration-300 ${hasStock ? 'bg-emerald-500 text-white group-hover:bg-emerald-400 group-hover:scale-105' : 'bg-destructive text-destructive-foreground'}`}>
                                     {hasStock ? 'EM ESTOQUE' : 'ESGOTADO'}
                                  </div>
                               </div>
                               <div className="p-3 w-full flex-1 flex flex-col justify-between bg-card transition-colors duration-300 group-hover:bg-primary/5">
                                  <div>
                                    <p className="text-[10px] uppercase font-bold text-muted-foreground mb-1 line-clamp-1">{p.categoria || "Sem Categoria"}</p>
                                    <h3 className="font-bold text-sm sm:text-base leading-tight line-clamp-2 mb-2 min-h-[2.5rem] transition-colors duration-300 group-hover:text-primary">{p.nome}</h3>
                                  </div>
                                  <div className="flex items-end justify-between mt-1">
                                    <p className="text-lg font-black text-primary leading-none transition-transform duration-300 group-hover:scale-105 origin-left">{brl(p.precoVendaSugerido || 0)}</p>
                                    {hasStock && (
                                      <div className="flex flex-col items-end">
                                        <span className="text-[10px] text-muted-foreground leading-none mb-0.5">ESTOQUE</span>
                                        <span className="text-sm font-black bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md leading-none transition-colors duration-300 group-hover:bg-emerald-200">
                                          {num(est.total)}
                                        </span>
                                      </div>
                                    )}
                                  </div>
                               </div>
                            </button>
                         )
                      })}
                      {produtosFiltrados.length === 0 && (
                         <div className="col-span-full py-12 text-center text-muted-foreground">
                            Nenhum produto encontrado.
                         </div>
                      )}
                   </div>
                </div>
             </div>

             {/* Right Area: Cart */}
             <div className={`fixed inset-y-0 right-0 z-50 w-full sm:w-[400px] bg-card border-l flex flex-col shadow-2xl transition-transform duration-300 lg:static lg:shadow-none lg:border lg:border-border/50 lg:rounded-xl lg:translate-x-0 ${showCartMobile ? 'translate-x-0' : 'translate-x-full'}`}>
                {/* Mobile Cart Header */}
                <div className="flex lg:hidden items-center justify-between p-4 border-b border-border bg-muted/20 shrink-0">
                   <h3 className="font-bold text-lg flex items-center gap-2"><ShoppingCart className="h-5 w-5 text-primary" /> Carrinho</h3>
                   <Button variant="ghost" size="icon" onClick={() => setShowCartMobile(false)} className="rounded-full bg-muted"><X className="h-5 w-5" /></Button>
                </div>
                
                <div className="p-4 border-b border-border bg-muted/20 hidden lg:flex items-center justify-between shrink-0">
                   <h3 className="font-bold text-lg flex items-center gap-2"><ShoppingCart className="h-5 w-5 text-primary" /> Carrinho Atual</h3>
                   <Badge variant="secondary" className="font-black">{itensValidos.length} Itens</Badge>
                </div>

                <div className="flex-1 overflow-y-auto p-3 space-y-2">
                   {itens.filter(i => i.produtoId).map((item, idx) => {
                      const prod = produtos?.find(p => String(p.id) === item.produtoId);
                      const totalItem = calcularTotalItem(item);
                      return (
                         <div key={item.id} className="flex flex-col bg-background border border-border/50 rounded-xl p-3 relative group shadow-sm transition-all duration-200 hover:shadow-md hover:border-primary/30">
                            <Button size="icon" variant="ghost" className="absolute top-1 right-1 h-6 w-6 text-muted-foreground hover:bg-destructive/10 hover:text-destructive" onClick={() => removerItem(item.id)}>
                               <Trash2 className="h-3 w-3" />
                            </Button>
                            <p className="font-bold text-sm pr-6 leading-tight mb-2">{prod?.nome}</p>
                            <div className="flex items-center justify-between gap-2">
                               <div className="flex items-center border rounded-lg bg-muted/20 overflow-hidden">
                                  <button className="h-8 w-8 flex items-center justify-center hover:bg-muted active:bg-muted/50" onClick={() => {
                                     const q = parseFloat(item.qtd.replace(",", ".")) || 0;
                                     if (q > 1) handleItemChange(item.id, "qtd", String(q - 1));
                                     else removerItem(item.id);
                                  }}>
                                     <Minus className="h-3 w-3" />
                                  </button>
                                  <Input 
                                     value={item.qtd} 
                                     onChange={e => handleItemChange(item.id, "qtd", e.target.value)}
                                     className="h-8 w-12 text-center text-xs font-bold border-none bg-transparent p-0 focus-visible:ring-0 rounded-none shadow-none"
                                     inputMode="decimal"
                                  />
                                  <button className="h-8 w-8 flex items-center justify-center hover:bg-muted active:bg-muted/50" onClick={() => {
                                     const q = parseFloat(item.qtd.replace(",", ".")) || 0;
                                     handleItemChange(item.id, "qtd", String(q + 1));
                                  }}>
                                     <Plus className="h-3 w-3" />
                                  </button>
                               </div>
                               <div className="text-right flex-1">
                                  <div className="flex items-center justify-end gap-1 mb-0.5">
                                    <Input 
                                       value={item.preco} 
                                       onChange={e => handleItemChange(item.id, "preco", e.target.value)}
                                       className="h-6 w-16 text-right text-[10px] font-medium border border-border/50 p-1 bg-transparent shadow-none"
                                       inputMode="decimal"
                                    />
                                  </div>
                                  <p className="text-sm font-black text-primary">{brl(totalItem)}</p>
                               </div>
                            </div>
                         </div>
                      )
                   })}
                   {itensValidos.length === 0 && (
                      <div className="h-full flex flex-col items-center justify-center text-muted-foreground opacity-50 py-10">
                         <ShoppingCart className="h-10 w-10 mb-3" />
                         <p className="text-sm font-bold">O carrinho está vazio</p>
                         <p className="text-[10px] max-w-[200px] text-center mt-1">Toque nos produtos ao lado para adicionar.</p>
                      </div>
                   )}
                </div>

                <div className="p-4 border-t border-border bg-muted/10 space-y-4 shrink-0">
                   <div className="grid gap-3">
                      <Select value={pagamentoModo} onValueChange={(v) => setPagamentoModo(v as any)}>
                        <SelectTrigger className={`h-11 text-sm font-bold shadow-sm ${pagamentoModo === "prazo" ? 'border-orange-400 bg-orange-50' : 'border-success/30 bg-success/5'}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="avista" className="text-sm font-bold text-success">💲 À vista (Recebido)</SelectItem>
                          <SelectItem value="prazo" className="text-sm font-bold text-orange-600">📅 A Prazo (Fiado/Boleto)</SelectItem>
                          <SelectItem value="parcelado" className="text-sm font-bold text-blue-600">🔢 Parcelado</SelectItem>
                        </SelectContent>
                      </Select>

                      {pagamentoModo === "avista" && (
                        <div className="grid gap-2 p-3 bg-success/5 border border-success/20 rounded-lg animate-in fade-in slide-in-from-top-2">
                          <Label className="text-xs font-bold text-success">Forma de Pagamento</Label>
                          <Select value={formaPagamento} onValueChange={setFormaPagamento}>
                            <SelectTrigger className="h-10 bg-white border-success/20">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Pix">PIX</SelectItem>
                              <SelectItem value="Dinheiro">Dinheiro</SelectItem>
                              <SelectItem value="Cartão de Débito">Cartão de Débito</SelectItem>
                              <SelectItem value="Cartão de Crédito">Cartão de Crédito</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      )}

                      {pagamentoModo === "prazo" && (
                        <div className="grid gap-2 p-3 bg-orange-50/50 border border-orange-100 rounded-lg animate-in fade-in slide-in-from-top-2">
                          <Label className="text-xs font-bold text-orange-800">Vencimento (Boleto/Fiado)</Label>
                          <Select value={prazoDias} onValueChange={setPrazoDias}>
                            <SelectTrigger className="h-10 bg-white border-orange-200">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="15">15 Dias</SelectItem>
                              <SelectItem value="30">30 Dias</SelectItem>
                              <SelectItem value="45">45 Dias</SelectItem>
                              <SelectItem value="60">60 Dias</SelectItem>
                              <SelectItem value="90">90 Dias</SelectItem>
                              <SelectItem value="custom">Data Específica</SelectItem>
                            </SelectContent>
                          </Select>
                          {prazoDias === "custom" && (
                            <Input 
                              type="date" 
                              value={customDataVencimento} 
                              onChange={(e) => setCustomDataVencimento(e.target.value)}
                              className="h-10 bg-white border-orange-200"
                            />
                          )}
                        </div>
                      )}

                      {pagamentoModo === "parcelado" && (
                        <div className="grid gap-2 p-3 bg-blue-50/50 border border-blue-100 rounded-lg animate-in fade-in slide-in-from-top-2">
                          <Label className="text-xs font-bold text-blue-800">Número de Parcelas</Label>
                          <Select value={qtdParcelas} onValueChange={setQtdParcelas}>
                            <SelectTrigger className="h-10 bg-white border-blue-200">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {[2,3,4,5,6,7,8,9,10,11,12].map(n => (
                                <SelectItem key={n} value={String(n)}>{n}x Parcelas</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <div className="text-[10px] text-blue-600/80 bg-white p-2 rounded border border-blue-100">
                            A 1ª parcela vencerá em 30 dias. As demais a cada 30 dias subsequentes.
                          </div>
                        </div>
                      )}

                      <Combobox
                        placeholder="Vincular a um Cliente (Opcional)"
                        options={[{ value: "0", label: "Consumidor Final" }, ...(clientes?.map(c => ({ value: String(c.id), label: c.nome })) || [])]}
                        value={clienteId || "0"}
                        onValueChange={(v) => setClienteId(v === "0" ? "" : v)}
                      />
                   </div>

                   {/* Resumo Final */}
                   <div className="bg-primary text-primary-foreground p-4 rounded-xl shadow-xl mt-2 relative overflow-hidden">
                      <div className="absolute -right-4 -top-4 bg-white/10 h-24 w-24 rounded-full blur-2xl pointer-events-none" />
                      <div className="flex justify-between items-center mb-1 opacity-90 relative z-10">
                         <span className="text-[10px] font-black uppercase tracking-widest">Total a Cobrar</span>
                         <span className="text-[10px] font-bold bg-white/20 px-2 py-0.5 rounded-full">{itensValidos.length} itens</span>
                      </div>
                      <div className="text-3xl sm:text-4xl font-black relative z-10 tracking-tight">{brl(totalGeral)}</div>
                   </div>

                   <Button 
                     onClick={salvar} 
                     className="w-full h-14 text-base font-black shadow-lg shadow-primary/30"
                     disabled={itensValidos.length === 0}
                   >
                     FINALIZAR VENDA
                   </Button>

                   {(pagamentoModo === "avista" && (formaPagamento === "Pix" || formaPagamento === "PIX")) && (
                     <Button 
                       onClick={handleGerarPix} 
                       variant="outline"
                       className="w-full h-12 text-xs font-black border-primary text-primary hover:bg-primary/5 uppercase tracking-widest flex items-center justify-center gap-2"
                       disabled={isGeneratingPix || itensValidos.length === 0}
                     >
                       {isGeneratingPix ? (
                         <RefreshCw className="h-4 w-4 animate-spin text-primary" />
                       ) : (
                         <QrCode className="h-4 w-4 text-primary" />
                       )}
                       {isGeneratingPix ? "GERANDO..." : "GERAR PIX ASAAS"}
                     </Button>
                   )}
                </div>
             </div>
             
             {/* FAB Mobile for Cart */}
             {!showCartMobile && (
               <div className="lg:hidden fixed bottom-20 left-4 right-4 z-[45]">
                  <Button onClick={() => setShowCartMobile(true)} className="w-full h-14 shadow-2xl shadow-primary/40 bg-primary text-primary-foreground font-black text-lg flex items-center justify-between px-6 rounded-2xl">
                     <div className="flex items-center gap-3">
                        <ShoppingCart className="h-6 w-6" />
                        <Badge className="bg-white text-primary hover:bg-white border-none font-black px-2">{itensValidos.length}</Badge>
                     </div>
                     <span className="tracking-tight">{brl(totalGeral)}</span>
                  </Button>
               </div>
             )}
          </div>
        </TabsContent>

        <TabsContent value="historico" className="mt-0 outline-none">
      <Card className="card-surface overflow-hidden border-none shadow-sm">
        <div className="p-4 border-b border-border flex flex-col sm:flex-row gap-3 items-center justify-between">
            <div className="flex flex-wrap gap-2 w-full sm:w-auto">
               <Input placeholder="Buscar produto..." value={busca} onChange={(e) => setBusca(e.target.value)} className="h-10 w-full sm:w-[200px]" />
               {operacoes && operacoes.length > 0 && (
                 <Select value={filtroOpId} onValueChange={setFiltroOpId}>
                   <SelectTrigger className="w-full sm:w-[180px] h-10">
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
               <Button variant="outline" size="icon" onClick={exportarPDF} className="shrink-0 h-10 w-10">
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
      {/* Modal PIX Asaas */}
      <Dialog open={pixModalOpen} onOpenChange={setPixModalOpen}>
         <DialogContent className="max-w-sm text-center">
            <DialogHeader>
               <DialogTitle className="flex items-center justify-center gap-2">
                  <QrCode className="h-5 w-5 text-primary" />
                  Pagamento via PIX
               </DialogTitle>
            </DialogHeader>

            <div className="py-6 space-y-6">
               <p className="text-xs text-muted-foreground font-bold uppercase tracking-widest">Aguardando pagamento de {brl(totalGeral)}</p>
               
               {pixQrCode && (
                  <div className="flex flex-col items-center gap-4">
                     <div className="p-4 bg-white rounded-2xl border-4 border-primary/20 shadow-xl">
                        <img src={`data:image/png;base64,${pixQrCode.encodedImage}`} alt="QR Code PIX" className="w-56 h-56" />
                     </div>
                     
                     <div className="w-full space-y-2">
                        <Label className="text-[10px] font-black opacity-50 uppercase">Copia e Cola</Label>
                        <div className="flex gap-2">
                           <Input readOnly value={pixQrCode.payload} className="text-[10px] font-mono h-9 bg-muted" />
                           <Button size="sm" onClick={() => {
                              navigator.clipboard.writeText(pixQrCode.payload);
                              toast.success("Código copiado!");
                           }}>
                              Copiar
                           </Button>
                        </div>
                     </div>
                  </div>
               )}

               <div className="flex items-center justify-center gap-2 text-primary font-black animate-pulse">
                  <RefreshCw className="h-4 w-4 animate-spin text-primary" />
                  <span className="text-[10px] uppercase tracking-widest">Verificando status em tempo real...</span>
               </div>
            </div>

            <DialogFooter>
               <Button variant="ghost" onClick={() => setPixModalOpen(false)} className="w-full text-xs opacity-50">Cancelar e Fechar</Button>
            </DialogFooter>
         </DialogContent>
      </Dialog>
    </div>
  );
}
