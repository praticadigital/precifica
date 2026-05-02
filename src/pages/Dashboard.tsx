import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import { seedDatabase } from "@/lib/seedData";
import { toast } from "sonner";
import { brl, num, dateBR } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import PageTutorial from "@/components/PageTutorial";
import HelpTooltip from "@/components/HelpTooltip";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useState, useMemo, useEffect } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getSupabaseClient } from "@/lib/supabase";
import {
  startOfMonth, endOfMonth, startOfYear, endOfYear,
  eachDayOfInterval, eachMonthOfInterval, eachWeekOfInterval,
  isSameMonth, isSameDay, format, startOfWeek, endOfWeek, isWithinInterval
} from "date-fns";
import { ptBR } from "date-fns/locale";
import { 
  TrendingUp, TrendingDown, AlertTriangle, Factory, ShoppingCart,
  Target, ArrowUpRight, Users, Download, Receipt, Activity, RefreshCw
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis,
  Tooltip, CartesianGrid, Cell, PieChart, Pie, Legend
} from "recharts";
import { motion } from "framer-motion";

import { generatePDF, generateMultiSectionPDF } from "@/lib/reports";

export default function Dashboard() {
  const vendas = useLiveQuery(() => db.vendas.toArray(), []);
  const producoes = useLiveQuery(() => db.producoes.toArray(), []);
  const avarias = useLiveQuery(() => db.avarias.toArray(), []);
  const despesasDb = useLiveQuery(() => db.despesas.toArray(), []);
  const produtos = useLiveQuery(() => db.produtos.toArray(), []);
  const clientes = useLiveQuery(() => db.clientes.toArray(), []);
  const operacoes = useLiveQuery(() => db.operacoes.toArray(), []);

  const [viewMode, setViewMode] = useState<string>("mes");
  const [selectedMonthIdx, setSelectedMonthIdx] = useState(new Date().getMonth());
  const [selectedOperation, setSelectedOperation] = useState<string>("todas");
  const [selectedSource, setSelectedSource] = useState<"todas" | "interno" | "ifood">("todas");

  // Anos, meses e semanas que TEM dados reais
  const anosComDados = useMemo(() => {
    const currentYear = new Date().getFullYear();
    if (!vendas || vendas.length === 0) return [currentYear];
    const set = new Set(vendas.map(v => new Date(v.data).getFullYear()));
    set.add(currentYear); // Garante que o ano atual sempre esteja lá
    return Array.from(set).sort((a,b) => a - b);
  }, [vendas]);


  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [isSeeding, setIsSeeding] = useState(false);

  // Trigger seeding for Demo Mode
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("seed") === "true") {
      const runSeed = async () => {
        try {
          setIsSeeding(true);
          toast.loading("Populando demonstração...", { id: "seed-demo" });
          await seedDatabase();
          toast.success("Sistema pronto para demonstração!", { id: "seed-demo" });
          
          // Clean URL
          const newUrl = window.location.pathname;
          window.history.replaceState({}, "", newUrl);
        } catch (error) {
          console.error("Erro ao popular demo:", error);
          toast.error("Erro ao carregar dados da demonstração.", { id: "seed-demo" });
        } finally {
          setIsSeeding(false);
        }
      };
      runSeed();
    }
  }, []);

  const mesesComDados = useMemo(() => {
    if (!vendas) return [];
    const set = new Set(
      vendas.filter(v => new Date(v.data).getFullYear() === selectedYear)
            .map(v => new Date(v.data).getMonth())
    );
    return Array.from(set).sort((a,b) => a - b);
  }, [vendas, selectedYear]);

  const nomeMes = (idx: number) => new Date(2024, idx, 1).toLocaleDateString("pt-BR", { month: "long" });

  // Fetch perfis for names
  const [perfis, setPerfis] = useState<any[]>([]);
  useEffect(() => {
    const fetchPerfis = async () => {
      try {
        const supabase = await getSupabaseClient();
        if (!supabase) return;
        const { data } = await supabase.from("perfis").select("id, full_name, role");
        if (data) setPerfis(data);
      } catch (e) {
        console.error("Erro ao carregar perfis:", e);
      }
    };
    fetchPerfis();
  }, []);

  const chartData = useMemo(() => {
    if (!vendas) return [];
    try {
      let vendasFiltradas = vendas.filter(v => 
        v.statusPagamento !== "pendente"
      );
      if (selectedOperation !== "todas") {
        vendasFiltradas = vendasFiltradas.filter(v => String(v.operacaoId) === selectedOperation);
      }
      if (selectedSource !== "todas") {
        vendasFiltradas = vendasFiltradas.filter(v => v.origem === selectedSource);
      }

      if (viewMode === "semana") {
        // Semana atual do mês/ano selecionado
        const now = new Date();
        const isCurrentMonth = selectedMonthIdx === now.getMonth() && selectedYear === now.getFullYear();
        const refDate = isCurrentMonth ? now : new Date(selectedYear, selectedMonthIdx, 1);
        const start = startOfWeek(refDate, { weekStartsOn: 1 });
        const end = endOfWeek(refDate, { weekStartsOn: 1 });
        const interval = eachDayOfInterval({ start, end });
        const vPeriodo = vendasFiltradas.filter(v => (v.dataPagamento || v.data) >= start.getTime() && (v.dataPagamento || v.data) <= end.getTime());
        return interval.map(d => ({
          label: format(d, "EEE dd", { locale: ptBR }),
          total: vPeriodo.filter(v => isSameDay(new Date(v.dataPagamento || v.data), d)).reduce((s, v) => s + (v.total || 0), 0)
        }));

      } else if (viewMode === "weekcomp") {
        // Comparativo semanal do mês escolhido
        const mesStart = startOfMonth(new Date(selectedYear, selectedMonthIdx, 1));
        const mesEnd = endOfMonth(mesStart);
        const weeks = eachWeekOfInterval({ start: mesStart, end: mesEnd }, { weekStartsOn: 1 });
        const vAno = vendasFiltradas.filter(v => new Date(v.dataPagamento || v.data).getFullYear() === selectedYear);
        return weeks.map((wStart, idx) => {
          const wEnd = endOfWeek(wStart, { weekStartsOn: 1 });
          const t = vAno.filter(v => {
            const d = v.dataPagamento || v.data;
            return d >= wStart.getTime() && d <= wEnd.getTime();
          }).reduce((s, v) => s + (v.total || 0), 0);
          return { label: `Sem ${idx + 1}`, total: t };
        });

      } else if (viewMode === "mes") {
        // Mês dia a dia
        const mesStart = startOfMonth(new Date(selectedYear, selectedMonthIdx, 1));
        const mesEnd = endOfMonth(mesStart);
        const interval = eachDayOfInterval({ start: mesStart, end: mesEnd });
        const vAno = vendasFiltradas.filter(v => new Date(v.dataPagamento || v.data).getFullYear() === selectedYear);
        return interval.map(d => ({
          label: format(d, "dd"),
          total: vAno.filter(v => isSameDay(new Date(v.dataPagamento || v.data), d)).reduce((s, v) => s + (v.total || 0), 0)
        }));

      } else if (viewMode === "mescomp") {
        // Comparativo mês a mês do ano selecionado
        const vAno = vendasFiltradas.filter(v => new Date(v.dataPagamento || v.data).getFullYear() === selectedYear);
        return Array.from({ length: 12 }, (_, i) => {
          const t = vAno.filter(v => new Date(v.dataPagamento || v.data).getMonth() === i).reduce((s, v) => s + (v.total || 0), 0);
          return { label: new Date(2024, i, 1).toLocaleDateString("pt-BR", { month: "short" }), total: t };
        });

      } else {
        // Comparativo anual — mostra CADA ANO como uma barra
        return anosComDados.map(year => {
          const t = vendasFiltradas
            .filter(v => new Date(v.dataPagamento || v.data).getFullYear() === year)
            .reduce((s, v) => s + (v.total || 0), 0);
          return { label: String(year), total: t };
        });
      }
    } catch (e) {
      console.error(e);
      return [];
    }
  }, [viewMode, selectedYear, selectedMonthIdx, selectedOperation, selectedSource, vendas, anosComDados, mesesComDados]);

  // Helper para calcular o intervalo do período selecionado
  const calcPeriod = () => {
    const now = new Date();
    const isCurrentMonth = selectedMonthIdx === now.getMonth() && selectedYear === now.getFullYear();
    const refDate = isCurrentMonth ? now : new Date(selectedYear, selectedMonthIdx, 1);

    if (viewMode === "semana") {
      return {
        start: startOfWeek(refDate, { weekStartsOn: 1 }).getTime(),
        end: endOfWeek(refDate, { weekStartsOn: 1 }).getTime()
      };
    }
    if (viewMode === "weekcomp" || viewMode === "mes") {
      return {
        start: startOfMonth(new Date(selectedYear, selectedMonthIdx, 1)).getTime(),
        end: endOfMonth(new Date(selectedYear, selectedMonthIdx, 1)).getTime()
      };
    }
    // mescomp → ano inteiro selecionado
    if (viewMode === "mescomp") {
      return {
        start: startOfYear(new Date(selectedYear, 0, 1)).getTime(),
        end: endOfYear(new Date(selectedYear, 11, 31)).getTime()
      };
    }
    // ano → todos os anos com dados
    const minYear = anosComDados.length > 0 ? anosComDados[0] : selectedYear;
    const maxYear = anosComDados.length > 0 ? anosComDados[anosComDados.length - 1] : selectedYear;
    return {
      start: startOfYear(new Date(minYear, 0, 1)).getTime(),
      end: endOfYear(new Date(maxYear, 11, 31)).getTime()
    };
  };

  // Performance Rankings por Usuário
  const rankingVendedores = useMemo(() => {
    if (!vendas || !perfis) return [];
    
    const { start: pStart, end: pEnd } = calcPeriod();

    let vPeriodo = vendas.filter((v) => 
      v.statusPagamento !== "pendente" && 
      (v.dataPagamento || v.data) >= pStart && 
      (v.dataPagamento || v.data) <= pEnd
    );
    if (selectedOperation !== "todas") {
      vPeriodo = vPeriodo.filter((v) => String(v.operacaoId) === selectedOperation);
    }
    if (selectedSource !== "todas") {
      vPeriodo = vPeriodo.filter((v) => v.origem === selectedSource);
    }
    const sellers = perfis.filter(p => p.role === "vendedor" || p.role === "admin");

    return sellers.map(s => {
      const vUser = vPeriodo.filter(v => v.usuarioId === s.id);
      return {
        id: s.id,
        nome: s.full_name,
        faturamento: vUser.reduce((sum, v) => sum + (v.total || 0), 0),
        vendasCount: vUser.reduce((sum, v) => sum + (v.quantidade || 0), 0)
      };
    }).filter(r => r.vendasCount > 0 || r.faturamento > 0)
      .sort((a, b) => b.faturamento - a.faturamento);
  }, [vendas, perfis, viewMode, selectedYear, selectedMonthIdx, selectedOperation, selectedSource]);

  const rankingOperadores = useMemo(() => {
    if (!producoes || !perfis) return [];

    const { start: pStart, end: pEnd } = calcPeriod();

    const operators = perfis.filter(p => p.role === "operacao" || p.role === "admin");
    const producoesPeriodo = producoes.filter((p) => p.data >= pStart && p.data <= pEnd);

    return operators.map(o => {
      const pUser = producoesPeriodo.filter(p => p.usuarioId === o.id);
      return {
        id: o.id,
        nome: o.full_name,
        producao: pUser.reduce((sum, p) => sum + (p.quantidade || 0), 0)
      };
    }).filter(r => r.producao > 0)
      .sort((a, b) => b.producao - a.producao);
  }, [producoes, perfis, viewMode, selectedYear, selectedMonthIdx]);

  if (!vendas || !producoes || !avarias || !produtos || !clientes || !despesasDb) return null;

  // Intervalo de Datas
  const { start: periodStart, end: periodEnd } = calcPeriod();

  // Filtragem Dinâmica
  // RECEITA: Regime de Caixa (O que PACIFICOU/Recebeu no periodo)
  const vendasParaReceita = vendas.filter((v) => 
    v.statusPagamento !== "pendente" &&
    (v.dataPagamento || v.data) >= periodStart && (v.dataPagamento || v.data) <= periodEnd &&
    (selectedOperation === "todas" || String(v.operacaoId) === selectedOperation) &&
    (selectedSource === "todas" || v.origem === selectedSource)
  );

  // CUSTOS E TOP PRODUTOS: Regime de Competência (O que saiu da loja no período independentemente de pagar)
  const vendasParaCustos = vendas.filter((v) => 
    v.data >= periodStart && v.data <= periodEnd &&
    (selectedOperation === "todas" || String(v.operacaoId) === selectedOperation) &&
    (selectedSource === "todas" || v.origem === selectedSource)
  );

  const totalEmAbertoGlobal = vendas.filter(v => v.statusPagamento === "pendente").reduce((s, v) => s + v.total, 0);

  const avariasPeriodo = avarias.filter((a) => 
    a.data >= periodStart && a.data <= periodEnd &&
    (selectedOperation === "todas" || String(a.operacaoId) === selectedOperation)
  );
  const despesasPeriodo = despesasDb.filter((d) => 
    d.data >= periodStart && d.data <= periodEnd &&
    (selectedOperation === "todas" || String(d.operacaoId) === selectedOperation)
  );

  const receitaPeriodo = vendasParaReceita.reduce((s, v) => s + (v.total || 0), 0);
  const custoPeriodo = vendasParaCustos.reduce((s, v) => {
    const prod = producoes.find((p) => p.id === v.producaoId);
    return s + (prod ? (prod.custoUnitario || 0) * (v.quantidade || 0) : 0);
  }, 0);
  const custoAvarias = avariasPeriodo.reduce((s, a) => s + (a.custoTotal || 0), 0);
  const custoDespesas = despesasPeriodo.reduce((s, d) => s + d.valor, 0);
  const lucroLiquido = receitaPeriodo - custoPeriodo - custoAvarias - custoDespesas;

  // Alertas
  const limite = Date.now() + 30 * 24 * 3600 * 1000;
  const lotesAlerta = producoes
    .filter((p) => p.validade && p.validade <= limite && (p.estoqueRestante || 0) > 0)
    .sort((a, b) => (a.validade ?? 0) - (b.validade ?? 0));

  // Rankings Baseados no que FOI DE FATO PAGO/RECEBIDO
  const topProdutos = produtos.map(p => {
    const totalVenda = vendasParaReceita.filter(v => v.produtoId === p.id).reduce((s, v) => s + (v.total || 0), 0);
    return { ...p, totalVenda };
  }).sort((a, b) => b.totalVenda - a.totalVenda).slice(0, 4);

  const topClientes = clientes.map(c => {
    const totalComprado = vendasParaReceita.filter(v => v.clienteId === c.id).reduce((s, v) => s + (v.total || 0), 0);
    return { ...c, totalComprado };
  }).sort((a, b) => b.totalComprado - a.totalComprado).slice(0, 4);


  const qtdVendasFeitas = vendasParaReceita.length;
  const ticketMedio = qtdVendasFeitas > 0 ? receitaPeriodo / qtdVendasFeitas : 0;
  const margemLucro = receitaPeriodo > 0 ? (lucroLiquido / receitaPeriodo) * 100 : 0;
  const markupMedio = custoPeriodo > 0 ? receitaPeriodo / custoPeriodo : 0;

  const exportarResumo = async () => {
    if (!vendas) return;

    const sections = [
      {
        title: "Resumo Financeiro",
        columns: ["Indicador", "Valor"],
        data: [
          ["Receita Bruta (Vendas)", brl(receitaPeriodo)],
          ["Custo de Produção / Revenda", brl(custoPeriodo)],
          ["Avarias / Perdas", brl(custoAvarias)],
          ["Despesas Operacionais", brl(custoDespesas)],
          ["Lucro Líquido", brl(lucroLiquido)]
        ]
      },
      {
        title: "Indicadores de Desempenho (KPIs)",
        columns: ["KPI", "Valor"],
        data: [
          ["Ticket Médio", brl(ticketMedio)],
          ["Margem de Lucro", margemLucro.toFixed(2) + "%"],
          ["Markup Médio", markupMedio.toFixed(2) + "x"],
          ["Quantidade de Vendas", qtdVendasFeitas.toString()]
        ]
      },
      {
        title: "Produtos Mais Vendidos (Top 15)",
        columns: ["Pos", "Produto", "Faturamento"],
        data: topProdutos.slice(0, 15).map((p, i) => [`${i + 1}º`, p.nome, brl(p.totalVenda)])
      },
      {
        title: "Melhores Clientes (Top 15)",
        columns: ["Pos", "Cliente", "Total Comprado"],
        data: topClientes.slice(0, 15).map((c, i) => [`${i + 1}º`, c.nome, brl(c.totalComprado)])
      },
      {
        title: "Formas de Recebimento",
        columns: ["Método", "Total"],
        data: pagamentosChartData.map(p => [p.name, brl(p.value)])
      }
    ];

    await generateMultiSectionPDF({
      title: "Relatório Detalhado de Desempenho",
      subtitle: `Período: ${dateBR(periodStart)} a ${dateBR(periodEnd)}`,
      filename: `relatorio-desempenho-${new Date().toISOString().split('T')[0]}`,
      sections
    });
  };

  const cards = [
    { label: "Faturamento", value: brl(receitaPeriodo), icon: ShoppingCart, color: "bg-primary-soft text-primary" },
    { label: "Custo Produção", value: brl(custoPeriodo), icon: Factory, color: "bg-secondary text-muted-foreground" },
    { label: "Avarias", value: brl(custoAvarias), icon: AlertTriangle, color: "bg-orange-100 text-orange-600" },
    { label: "Despesas Ops.", value: brl(custoDespesas), icon: TrendingDown, color: "bg-destructive/10 text-destructive" },
    { label: "Resultado Líquido", value: brl(lucroLiquido), icon: lucroLiquido >= 0 ? TrendingUp : TrendingDown, color: lucroLiquido >= 0 ? "bg-green-100 text-green-600" : "bg-red-100 text-red-600" },
  ];

  const kpiCards = [
    { 
      label: "Ticket Médio", 
      value: brl(ticketMedio), 
      icon: Receipt, 
      color: "bg-blue-100 text-blue-600",
      info: "Valor médio que cada cliente gasta por pedido."
    },
    { 
      label: "Margem de Lucro", 
      value: margemLucro.toFixed(2) + "%", 
      icon: Activity, 
      color: "bg-emerald-100 text-emerald-600",
      info: "A porcentagem de cada real vendido que sobra após pagar os custos."
    },
    { 
      label: "Markup Médio", 
      value: markupMedio.toFixed(2) + "x", 
      icon: Target, 
      color: "bg-purple-100 text-purple-600",
      info: "Multiplicador aplicado sobre o custo para chegar ao preço de venda."
    }
  ];

  // Gráficos de Pizza
  const despesasChartData = [
    { name: "Produção", value: custoPeriodo },
    { name: "Avarias", value: custoAvarias },
    { name: "Operacional", value: custoDespesas }
  ].filter(d => d.value > 0);
  const despesasColors = ["#3b82f6", "#ef4444", "#f97316"];

  const pagamentosChartData = Object.entries(
    vendasParaReceita.reduce((acc, v) => {
      let p = v.formaPagamento || "Dinheiro";
      if (v.statusPagamento === "pendente") p = "A Receber";
      acc[p] = (acc[p] || 0) + (v.total || 0);
      return acc;
    }, {} as Record<string, number>)
  ).map(([name, value]) => ({ name, value })).filter(d => d.value > 0).sort((a,b) => b.value - a.value);
  const pagamentosColors = ["#10b981", "#3b82f6", "#f59e0b", "#6366f1", "#8b5cf6", "#ec4899", "#ef4444"];

  return (
    <div className="space-y-8">
      {isSeeding && (
        <div className="fixed inset-0 z-[100] bg-background/90 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center animate-in fade-in duration-500">
          <div className="relative mb-8">
            <div className="h-24 w-24 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
            <Activity className="absolute inset-0 m-auto h-10 w-10 text-primary animate-pulse" />
          </div>
          <h2 className="text-3xl font-black tracking-tight mb-2">Populando Demonstração</h2>
          <p className="text-muted-foreground max-w-sm mb-6">
            Por favor, aguarde alguns instantes enquanto preparamos os dados para sua simulação. Isso leva apenas alguns segundos.
          </p>
          <div className="flex items-center gap-2 px-4 py-2 bg-primary/10 rounded-full text-primary font-bold text-xs uppercase tracking-widest animate-pulse">
            <RefreshCw className="h-3 w-3 animate-spin" />
            Configurando cenário de negócio...
          </div>
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <PageHeader 
          title="Painel de Controle" 
          description="Gestão integrada de precificação, produção e vendas"
          actions={
            <div className="flex flex-wrap items-center gap-2 mt-2 sm:mt-0 w-full sm:w-auto">
              <PageTutorial 
                 title="Painel de Controle"
                 description="O painel centraliza todas as informações do seu negócio, cruzando vendas, custos de produção e despesas para calcular o lucro real."
                 sections={[
                   { title: "Faturamento e Lucro Líquido", description: "O Faturamento soma o valor total de todas as vendas do período. O Resultado Líquido é o valor real que sobrou após abater custos de produção, despesas e avarias." },
                   { title: "Filtros de Período", description: "No topo, você pode alterar a visão para dias da semana, dia a dia do mês, ou comparativos anuais. Os cards se atualizam automaticamente para refletir o período." },
                   { title: "Vendas vs Produção", description: "Na aba Vendas, acompanhe o Ranking de produtos mais vendidos. Na Produção, veja o que mais exigiu fabricação interna." },
                   { title: "Estoque Inteligente", description: "Cruza o consumo das vendas com os insumos estocados, para prever o que precisa ser comprado em breve." }
                 ]}
              />
              <Select value={viewMode} onValueChange={setViewMode}>
                <SelectTrigger className="w-full sm:w-[180px] h-10 font-bold bg-card border-border shadow-sm">
                  <SelectValue placeholder="Modo de Visualização" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="semana">Semana Atual</SelectItem>
                  <SelectItem value="weekcomp">Comparativo Semanal</SelectItem>
                  <SelectItem value="mes">Mês (dia a dia)</SelectItem>
                  <SelectItem value="mescomp">Comparativo Mensal</SelectItem>
                  <SelectItem value="ano">Ano (mês a mês)</SelectItem>
                </SelectContent>
              </Select>


              <Button variant="outline" size="sm" onClick={exportarResumo} className="h-9 sm:h-10 px-3 sm:px-4 rounded-lg shadow-sm border-primary/20 hover:bg-primary/5 text-primary">
                <Download className="h-4 w-4 sm:mr-2" /> <span className="hidden sm:inline">Exportar PDF</span>
              </Button>
            </div>
          }
        />
      </div>

      <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 sm:gap-3 w-full">
        {(viewMode === "semana" || viewMode === "weekcomp" || viewMode === "mes") && (
          <Select value={String(selectedMonthIdx)} onValueChange={(v) => setSelectedMonthIdx(parseInt(v))}>
            <SelectTrigger className="w-full sm:w-[150px] bg-card border-border shadow-sm">
              <SelectValue placeholder="Mês" />
            </SelectTrigger>
            <SelectContent>
              {Array.from({ length: 12 }, (_, i) => (
                <SelectItem key={i} value={String(i)}>{nomeMes(i)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {viewMode !== "ano" && (
          <Select value={String(selectedYear)} onValueChange={(v) => setSelectedYear(parseInt(v))}>
            <SelectTrigger className="w-full sm:w-[120px] bg-card border-border shadow-sm">
              <SelectValue placeholder="Ano" />
            </SelectTrigger>
            <SelectContent>
              {anosComDados.map(y => (
                <SelectItem key={y} value={String(y)}>{y}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {operacoes && operacoes.length > 0 && (
          <Select value={selectedOperation} onValueChange={setSelectedOperation}>
            <SelectTrigger className="w-full sm:w-auto min-w-[180px] bg-card border-border shadow-sm">
              <SelectValue placeholder="Operação" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todas as Operações</SelectItem>
              {operacoes.map(op => (
                <SelectItem key={op.id} value={String(op.id)}>{op.nome}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        <Select value={selectedSource} onValueChange={(v: any) => setSelectedSource(v)}>
          <SelectTrigger className="w-full sm:w-[150px] bg-card border-border shadow-sm">
            <SelectValue placeholder="Origem" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todas">Todas Origens</SelectItem>
            <SelectItem value="interno">Vendas Diretas</SelectItem>
            <SelectItem value="ifood">iFood</SelectItem>
          </SelectContent>
        </Select>
      </div>


      {(() => {
        const userStr = localStorage.getItem("precifica_user");
        const user = userStr ? JSON.parse(userStr) : null;
        const isDemo = localStorage.getItem("precifica_demo_active") === "true";

        // No modo demo, libera TUDO. Caso contrário, usa as permissões do usuário.
        const perms = isDemo 
          ? ["dash_geral", "dash_vendas", "dash_operacoes", "dash_estoque"] 
          : (user?.modulos_acesso || []);
        
        const hasGeral = perms.includes("dash_geral");
        const hasVendas = perms.includes("dash_vendas");
        const hasOperacoes = perms.includes("dash_operacoes");
        const hasEstoque = perms.includes("dash_estoque");

        const cards = [
          { label: "Faturamento", value: brl(receitaPeriodo), icon: ShoppingCart, color: "bg-primary-soft text-primary", visible: hasVendas },
          { label: "Custo Produção", value: brl(custoPeriodo), icon: Factory, color: "bg-secondary text-muted-foreground", visible: hasOperacoes },
          { label: "Avarias", value: brl(custoAvarias), icon: AlertTriangle, color: "bg-orange-100 text-orange-600", visible: hasOperacoes || hasEstoque },
          { label: "Despesas Ops.", value: brl(custoDespesas), icon: TrendingDown, color: "bg-destructive/10 text-destructive", visible: true },
          { label: "Resultado Líquido", value: brl(lucroLiquido), icon: lucroLiquido >= 0 ? TrendingUp : TrendingDown, color: lucroLiquido >= 0 ? "bg-green-100 text-green-600" : "bg-red-100 text-red-600", visible: hasVendas && hasOperacoes },
        ].filter(c => c.visible);

        const kpiCards = [
          { 
            label: "Ticket Médio", 
            value: brl(ticketMedio), 
            icon: Receipt, 
            color: "bg-blue-100 text-blue-600",
            info: "Valor médio que cada cliente gasta por pedido.",
            visible: hasVendas
          },
          { 
            label: "Margem de Lucro", 
            value: margemLucro.toFixed(2) + "%", 
            icon: Activity, 
            color: "bg-emerald-100 text-emerald-600",
            info: "A porcentagem de cada real vendido que sobra após pagar os custos.",
            visible: hasVendas && hasOperacoes
          },
          { 
            label: "Markup Médio", 
            value: markupMedio.toFixed(2) + "x", 
            icon: Target, 
            color: "bg-purple-100 text-purple-600",
            info: "Multiplicador aplicado sobre o custo para chegar ao preço de venda.",
            visible: hasVendas && hasOperacoes
          }
        ].filter(k => k.visible);

        const firstTab = hasGeral ? "geral" : hasVendas ? "vendas" : hasOperacoes ? "operacoes" : hasEstoque ? "estoque" : "geral";

        return (
          <Tabs defaultValue={firstTab} className="w-full mt-2">
            <TabsList className="grid grid-cols-2 sm:flex w-full bg-muted/60 p-1 h-auto min-h-[44px] sm:h-12 rounded-xl mb-4 shadow-sm border border-border/40">
              {hasGeral && <TabsTrigger value="geral" className="flex-1 text-[10px] sm:text-sm h-10 sm:h-full rounded-lg data-[state=active]:bg-card data-[state=active]:shadow-sm font-semibold transition-all">Visão Geral</TabsTrigger>}
              {hasVendas && <TabsTrigger value="vendas" className="flex-1 text-[10px] sm:text-sm h-10 sm:h-full rounded-lg data-[state=active]:bg-card data-[state=active]:shadow-sm font-semibold transition-all">Vendas</TabsTrigger>}
              {hasOperacoes && <TabsTrigger value="operacoes" className="flex-1 text-[10px] sm:text-sm h-10 sm:h-full rounded-lg data-[state=active]:bg-card data-[state=active]:shadow-sm font-semibold transition-all">Produção</TabsTrigger>}
              {hasEstoque && <TabsTrigger value="estoque" className="flex-1 text-[10px] sm:text-sm h-10 sm:h-full rounded-lg data-[state=active]:bg-card data-[state=active]:shadow-sm font-semibold transition-all">Estoque Inteligente</TabsTrigger>}
            </TabsList>

            <TabsContent value="geral" className="space-y-6 mt-0 outline-none">
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
                {cards.map((c, i) => (
                  <motion.div
                    key={c.label}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: i * 0.1 }}
                  >
                    <Card className="p-3 sm:p-5 border-none shadow-[0_2px_10px_-3px_rgba(0,0,0,0.05)] flex flex-col justify-between rounded-2xl w-full max-w-full overflow-hidden hover:shadow-md transition-all group">
                      <div>
                         <div className={`p-2 rounded-xl inline-flex mb-2 sm:mb-3 transition-transform group-hover:scale-110 ${c.color}`}>
                           <c.icon className="h-4 w-4 sm:h-5 sm:w-5" />
                         </div>
                         <p className="text-sm sm:text-xl font-black mb-1 leading-tight break-words" title={c.value}>{c.value}</p>
                      </div>
                      <span className="text-[9px] sm:text-[10px] text-muted-foreground font-bold uppercase tracking-wider block w-full mt-1">{c.label}</span>
                    </Card>
                  </motion.div>
                ))}
              </div>

              {kpiCards.length > 0 && (
                <div className={`grid grid-cols-1 md:grid-cols-${kpiCards.length} gap-3 sm:gap-4 mt-4`}>
                  {kpiCards.map((k, idx) => (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.4, delay: 0.3 + (idx * 0.1) }}
                    >
                      <Card className="p-4 border-none shadow-sm flex items-center gap-4 hover:shadow-md transition-shadow group">
                        <div className={`p-3 rounded-2xl transition-transform group-hover:scale-110 ${k.color}`}>
                          <k.icon className="h-6 w-6" />
                        </div>
                        <div className="flex-1 overflow-hidden">
                          <div className="flex items-center gap-1 mb-0.5">
                             <p className="text-xs text-muted-foreground font-bold uppercase tracking-wider truncate">{k.label}</p>
                             {k.info && <HelpTooltip content={k.info} />}
                          </div>
                          <p className="text-xl font-black leading-none">{k.value}</p>
                        </div>
                      </Card>
                    </motion.div>
                  ))}
                </div>
              )}

              {totalEmAbertoGlobal > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.6 }}
            >
              <Card className="bg-orange-50 border border-orange-200 p-4 rounded-xl flex flex-col sm:flex-row items-center justify-between text-orange-800 shadow-sm gap-4 hover:shadow-md transition-all group">
                <div className="flex items-center gap-3">
                   <div className="p-2 bg-orange-100 rounded-full flex-shrink-0 group-hover:scale-110 transition-transform">
                     <Target className="h-5 w-5 text-orange-600" />
                   </div>
                   <div>
                     <p className="font-bold text-sm sm:text-base text-center sm:text-left">Atenção ao Caixa (A Receber)</p>
                     <p className="text-[10px] sm:text-xs text-center sm:text-left">Valores vendidos a prazo pendentes de recebimento.</p>
                   </div>
                </div>
                <p className="font-black text-2xl text-orange-600 opacity-90">{brl(totalEmAbertoGlobal)}</p>
              </Card>
            </motion.div>
          )}

          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.7 }}
            className="grid lg:grid-cols-3 gap-6"
          >
            <Card className="p-6 border-none shadow-sm lg:col-span-2">
              <h3 className="text-lg font-bold mb-4">Tendência de Faturamento</h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.8}/>
                        <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" opacity={0.4} />
                    <XAxis 
                      dataKey="label" 
                      fontSize={11} 
                      axisLine={false} 
                      tickLine={false}
                      tick={{ fill: 'hsl(var(--muted-foreground))' }}
                      dy={10}
                    />
                    <YAxis 
                      fontSize={11} 
                      axisLine={false} 
                      tickLine={false}
                      tick={{ fill: 'hsl(var(--muted-foreground))' }}
                    />
                    <Tooltip 
                      cursor={{ fill: 'hsl(var(--muted))', opacity: 0.4 }}
                      contentStyle={{ 
                        backgroundColor: 'hsl(var(--card))', 
                        borderRadius: '12px', 
                        border: '1px solid hsl(var(--border))',
                        boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                      }}
                      labelStyle={{ color: 'hsl(var(--muted-foreground))', fontWeight: 'bold', marginBottom: '4px' }}
                      itemStyle={{ color: 'hsl(var(--primary))', fontWeight: 'black' }}
                      formatter={(v: number) => brl(v)} 
                    />
                    <Bar 
                      dataKey="total" 
                      fill="url(#colorTotal)" 
                      radius={[6, 6, 0, 0]}
                      barSize={viewMode === "ano" || viewMode === "mescomp" || viewMode === "weekcomp" ? 30 : viewMode === "semana" ? 40 : 12}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-6 border-none shadow-sm">
              <div className="flex items-center gap-2 mb-6 text-orange-600">
                <AlertTriangle className="h-5 w-5" />
                <h3 className="text-lg font-bold">Validade</h3>
              </div>
              <div className="space-y-4 text-sm">
                {lotesAlerta.slice(0, 4).map((l) => (
                  <div key={l.id} className="p-2 bg-muted/30 rounded border">
                    <p className="font-bold truncate">{(produtos.find(p => p.id === l.produtoId))?.nome}</p>
                    <p className="text-[10px] text-muted-foreground">{dateBR(l.validade!)} ({num(l.estoqueRestante)} un)</p>
                  </div>
                ))}
                {lotesAlerta.length === 0 && <p className="text-muted-foreground text-center">Tudo em dia.</p>}
              </div>
            </Card>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.8 }}
            className="grid md:grid-cols-2 gap-6 mt-6"
          >
            <Card className="p-6 border-none shadow-sm flex flex-col items-center">
              <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-widest mb-4 w-full text-center">
                Distribuição de Custos
              </h3>
              {despesasChartData.length > 0 ? (
                <div className="h-60 w-full flex justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={despesasChartData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {despesasChartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={despesasColors[index % despesasColors.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value: number) => brl(value)} />
                      <Legend verticalAlign="bottom" height={36} iconType="circle" />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-60 flex items-center justify-center text-muted-foreground">
                  Sem dados de custos
                </div>
              )}
            </Card>

            <Card className="p-6 border-none shadow-sm flex flex-col items-center">
              <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-widest mb-4 w-full text-center">
                Formas de Recebimento
              </h3>
              {pagamentosChartData.length > 0 ? (
                <div className="h-60 w-full flex justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pagamentosChartData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {pagamentosChartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={pagamentosColors[index % pagamentosColors.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value: number) => brl(value)} />
                      <Legend verticalAlign="bottom" height={36} iconType="circle" />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-60 flex items-center justify-center text-muted-foreground">
                  Sem dados de recebimento
                </div>
              )}
            </Card>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.9 }}
            className="grid md:grid-cols-2 gap-6"
          >
            <Card className="p-6 border-none shadow-sm">
              <h3 className="text-lg font-bold mb-4 flex items-center gap-2"><ArrowUpRight className="h-4 w-4" /> Top Produtos</h3>
              <div className="space-y-2">
                {topProdutos.map(p => (
                  <div key={p.id} className="flex justify-between text-sm py-1 border-b last:border-0">
                    <span>{p.nome}</span>
                    <span className="font-bold">{brl(p.totalVenda)}</span>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-6 border-none shadow-sm">
              <h3 className="text-lg font-bold mb-4 flex items-center gap-2"><Users className="h-4 w-4" /> VIP Clientes</h3>
              <div className="space-y-2">
                {topClientes.map(c => (
                  <div key={c.id} className="flex justify-between text-sm py-1 border-b last:border-0">
                    <span>{c.nome}</span>
                    <span className="font-bold text-accent">{brl(c.totalComprado)}</span>
                  </div>
                ))}
              </div>
            </Card>
          </motion.div>
        </TabsContent>

        <TabsContent value="vendas" className="space-y-6 mt-0 outline-none">
          <div className="grid md:grid-cols-2 gap-6">
            <Card className="p-6 border-none shadow-sm">
              <h3 className="text-lg font-bold mb-6 flex items-center gap-2 text-primary">
                <TrendingUp className="h-5 w-5" /> Ranking por Faturamento
                <HelpTooltip content="Ordena os vendedores pelo valor total (em R$) das vendas realizadas no período selecionado." />
              </h3>
              <div className="space-y-4">
                {rankingVendedores.map((v, idx) => (
                  <div key={v.id} className="flex items-center justify-between p-3 bg-muted/20 rounded-xl border border-transparent hover:border-primary/20 transition-all">
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-black text-primary">
                        {idx + 1}º
                      </div>
                      <div>
                        <p className="font-bold text-sm">{v.nome}</p>
                        <p className="text-[10px] text-muted-foreground uppercase font-black">Vendedor</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-black text-primary">{brl(v.faturamento)}</p>
                      <p className="text-[10px] text-muted-foreground">{num(v.vendasCount)} itens vendidos</p>
                    </div>
                  </div>
                ))}
                {rankingVendedores.length === 0 && <p className="text-muted-foreground text-center py-8">Nenhuma venda registrada no período.</p>}
              </div>
            </Card>

            <Card className="p-6 border-none shadow-sm">
              <h3 className="text-lg font-bold mb-6 flex items-center gap-2 text-accent">
                <Target className="h-5 w-5" /> Ranking por Volume
                <HelpTooltip content="Ordena os vendedores pela quantidade total de itens (unidades) vendidos no período, independentemente do valor." />
              </h3>
              <div className="space-y-4">
                {[...rankingVendedores].sort((a,b) => b.vendasCount - a.vendasCount).map((v, idx) => (
                  <div key={v.id} className="flex items-center justify-between p-3 bg-muted/20 rounded-xl border border-transparent hover:border-accent/20 transition-all">
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-full bg-accent/10 flex items-center justify-center text-xs font-black text-accent">
                        {idx + 1}º
                      </div>
                      <div>
                        <p className="font-bold text-sm">{v.nome}</p>
                        <p className="text-[10px] text-muted-foreground uppercase font-black">Vendedor</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-black text-accent">{num(v.vendasCount)} <span className="text-[10px] font-normal italic">un</span></p>
                      <p className="text-[10px] text-muted-foreground">{brl(v.faturamento)} em faturamento</p>
                    </div>
                  </div>
                ))}
                {rankingVendedores.length === 0 && <p className="text-muted-foreground text-center py-8">Nenhuma venda registrada no período.</p>}
              </div>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="operacoes" className="space-y-6 mt-0 outline-none">
          <Card className="p-6 border-none shadow-sm max-w-2xl mx-auto">
            <h3 className="text-lg font-bold mb-6 flex items-center gap-2 text-success">
              <Factory className="h-5 w-5" /> Desempenho de Produção
            </h3>
            <div className="space-y-4">
              {rankingOperadores.map((o, idx) => (
                <div key={o.id} className="flex items-center justify-between p-4 bg-muted/20 rounded-2xl border border-transparent hover:border-success/20 transition-all">
                  <div className="flex items-center gap-4">
                    <div className="h-10 w-10 rounded-xl bg-success/10 flex items-center justify-center text-sm font-black text-success">
                      {idx + 1}º
                    </div>
                    <div>
                      <p className="font-bold">{o.nome}</p>
                      <p className="text-xs text-muted-foreground uppercase font-bold tracking-widest">Operador de Produção</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-black text-success">{num(o.producao)}</p>
                    <p className="text-[10px] text-muted-foreground font-bold uppercase">Unidades Produzidas</p>
                  </div>
                </div>
              ))}
              {rankingOperadores.length === 0 && <p className="text-muted-foreground text-center py-12">Nenhuma produção registrada no período.</p>}
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="estoque" className="space-y-6 mt-0 outline-none">
          <div className="grid md:grid-cols-2 gap-6">
            <Card className="p-6 border-none shadow-sm">
              <h3 className="text-lg font-bold mb-6 flex items-center gap-2 text-red-600">
                <AlertTriangle className="h-5 w-5" /> Alertas de Reposição
              </h3>
              <div className="space-y-4">
                {produtos.filter(p => {
                  const stock = producoes.filter(pr => pr.produtoId === p.id).reduce((s, pr) => s + (pr.estoqueRestante || 0), 0);
                  return p.estoqueMinimo && stock < p.estoqueMinimo;
                }).map(p => {
                  const stock = producoes.filter(pr => pr.produtoId === p.id).reduce((s, pr) => s + (pr.estoqueRestante || 0), 0);
                  return (
                    <div key={p.id} className="flex items-center justify-between p-4 bg-red-50 border border-red-100 rounded-xl">
                      <div>
                        <p className="font-bold text-sm text-red-900">{p.nome}</p>
                        <p className="text-[10px] text-red-700 uppercase font-black">Estoque Crítico</p>
                      </div>
                      <div className="text-right">
                        <p className="font-black text-red-600">{num(stock)} <span className="text-[10px] font-normal">un</span></p>
                        <p className="text-[10px] text-red-700">Mínimo: {num(p.estoqueMinimo)}</p>
                      </div>
                    </div>
                  );
                })}
                {produtos.filter(p => {
                  const stock = producoes.filter(pr => pr.produtoId === p.id).reduce((s, pr) => s + (pr.estoqueRestante || 0), 0);
                  return p.estoqueMinimo && stock < p.estoqueMinimo;
                }).length === 0 && (
                  <div className="py-12 text-center text-muted-foreground italic">
                    Nenhum produto abaixo do estoque mínimo.
                  </div>
                )}
              </div>
            </Card>

            <Card className="p-6 border-none shadow-sm">
              <h3 className="text-lg font-bold mb-6 flex items-center gap-2 text-primary">
                <Activity className="h-5 w-5" /> Previsão de Ruptura (IA)
              </h3>
              <div className="space-y-4">
                {produtos.filter(p => p.estoqueMinimo).map(p => {
                  const stock = producoes.filter(pr => pr.produtoId === p.id).reduce((s, pr) => s + (pr.estoqueRestante || 0), 0);
                  const last30Days = Date.now() - 30 * 24 * 3600 * 1000;
                  const sales30 = vendas.filter(v => v.produtoId === p.id && v.data >= last30Days).reduce((s, v) => s + v.quantidade, 0);
                  const avgDaily = sales30 / 30;
                  const daysLeft = avgDaily > 0 ? Math.floor(stock / avgDaily) : Infinity;

                  if (daysLeft > 30 || stock === 0) return null;

                  return (
                    <div key={p.id} className="flex items-center justify-between p-4 bg-primary/5 border border-primary/10 rounded-xl">
                      <div>
                        <p className="font-bold text-sm">{p.nome}</p>
                        <p className="text-[10px] text-muted-foreground uppercase font-black">Tendência de Saída</p>
                      </div>
                      <div className="text-right">
                        <p className={`font-black ${daysLeft < 5 ? "text-red-600" : "text-primary"}`}>
                          {daysLeft} {daysLeft === 1 ? "dia" : "dias"}
                        </p>
                        <p className="text-[10px] text-muted-foreground">para acabar o estoque</p>
                      </div>
                    </div>
                  );
                }).filter(Boolean).length === 0 && (
                  <div className="py-12 text-center text-muted-foreground italic">
                    Nenhuma previsão de ruptura para os próximos 30 dias.
                  </div>
                )}
              </div>
            </Card>
          </div>
            </TabsContent>
          </Tabs>
        );
      })()}
    </div>
  );
}
