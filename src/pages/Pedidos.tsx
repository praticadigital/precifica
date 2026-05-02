import { useState, useEffect } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, Pedido, LojaConfig, getCustoUnitario, AppConfigSistema } from "@/lib/db";
import { toast } from "sonner";
import ZoneMapper, { ZonaEntrega } from "@/components/ZoneMapper";
import { maskPhone, maskCEP } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import { getSupabaseClient } from "@/lib/supabase";
import { useIFoodSync } from "@/hooks/useIFoodSync";
import { IFoodClient } from "@/lib/ifood";
import {
  ClipboardList, Search, CheckCircle2, Truck, ChefHat, Star, Clock,
  Package, User, RefreshCw, Loader2, Store, Globe, Copy, ExternalLink, 
  ShoppingCart, AlertCircle, Plus, Minus, XCircle, ChevronRight, Calendar as CalendarIcon, Palette, Image as ImageIcon,
  Phone, MapPin, MessageSquare, Calculator, Factory, Upload, Trash2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from "@/components/ui/dialog";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import NovoPedidoModal from "@/components/NovoPedidoModal";
import { Bell, Music, Volume2 } from "lucide-react";
import HelpTooltip from "@/components/HelpTooltip";
import TutorialComp from "@/components/PageTutorial";
import { cn } from "@/lib/utils";

const TONS_NOTIFICACAO = [
  { id: "sino", label: "Sino Clássico", url: "https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3" },
  { id: "moderno", label: "Moderno / Digital", url: "https://assets.mixkit.co/active_storage/sfx/2568/2568-preview.mp3" },
  { id: "alerta", label: "Alerta Suave", url: "https://assets.mixkit.co/active_storage/sfx/1003/1003-preview.mp3" },
  { id: "ecommerce", label: "E-commerce", url: "https://assets.mixkit.co/active_storage/sfx/2019/2019-preview.mp3" },
];

const STATUS_CONFIG = {
  novo:        { label: "Novos",         icon: ClipboardList, color: "text-blue-600",   bg: "bg-blue-50",    border: "border-blue-200",   badge: "bg-blue-100 text-blue-700" },
  confirmado:  { label: "Confirmados",   icon: Star,          color: "text-violet-600", bg: "bg-violet-50",  border: "border-violet-200", badge: "bg-violet-100 text-violet-700" },
  em_preparo:  { label: "Em Preparo",    icon: ChefHat,       color: "text-amber-600",  bg: "bg-amber-50",   border: "border-amber-200",  badge: "bg-amber-100 text-amber-700" },
  pronto:      { label: "Prontos",       icon: Clock,         color: "text-orange-600", bg: "bg-orange-50",  border: "border-orange-200", badge: "bg-orange-100 text-orange-700" },
  entregue:    { label: "Entregues",     icon: Truck,         color: "text-emerald-600",bg: "bg-emerald-50", border: "border-emerald-200",badge: "bg-emerald-100 text-emerald-700" },
  cancelado:   { label: "Cancelados",    icon: XCircle,       color: "text-red-500",    bg: "bg-red-50",     border: "border-red-200",    badge: "bg-red-100 text-red-600" },
} as const;

type PedidoStatus = keyof typeof STATUS_CONFIG;

const STATUS_ORDER: PedidoStatus[] = ["novo", "confirmado", "em_preparo", "pronto", "entregue", "cancelado"];
const NEXT_STATUS: Record<string, PedidoStatus> = {
  novo: "confirmado",
  confirmado: "em_preparo",
  em_preparo: "pronto",
  pronto: "entregue",
};

function formatBRL(v: number) {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
function formatDate(ts?: number) {
  if (!ts) return "—";
  return new Date(ts).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" });
}
function formatDateTime(ts: number) {
  return new Date(ts).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

function PedidoItemRow({ item, index, selectedPedido, setSelectedPedido }: { item: any, index: number, selectedPedido: any, setSelectedPedido: any }) {
  const [itemCost, setItemCost] = useState<number>(0);
  
  useEffect(() => {
    getCustoUnitario(item.produtoId).then(setItemCost);
  }, [item.produtoId]);

  const totalItemCost = itemCost * item.quantidade;
  const itemMargin = item.subtotal - totalItemCost;

  return (
    <div className="flex flex-col gap-1 text-sm border-b border-border/10 pb-3 last:border-0 last:pb-0">
      <div className="flex items-center justify-between">
        <span className="text-foreground font-bold">{item.quantidade}× {item.nomeProduto}</span>
        <div className="flex items-center gap-1 shrink-0">
          <span className="text-[10px] text-muted-foreground font-black">R$</span>
          <Input 
            type="number" 
            step="0.01" 
            className="h-7 w-20 text-right text-xs font-bold p-1 border-border bg-background shadow-sm"
            value={item.precoUnitario}
            onChange={async (e) => {
               const val = parseFloat(e.target.value) || 0;
               const novosItens = [...selectedPedido.itens];
               novosItens[index].precoUnitario = val;
               novosItens[index].subtotal = val * item.quantidade;
               const novoTotal = novosItens.reduce((acc: any, it: any) => acc + it.subtotal, 0);
               const up = { itens: novosItens, total: novoTotal, synced: 0 };
               setSelectedPedido({ ...selectedPedido, ...up });
               await db.pedidos.update(selectedPedido.id!, up);
            }}
          />
        </div>
      </div>
      <div className="flex justify-between items-center px-1">
        <div className="flex gap-2">
           <span className="text-[9px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded font-bold">Custo: {formatBRL(totalItemCost)}</span>
           <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${itemMargin >= 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
             Lucro: {formatBRL(itemMargin)}
           </span>
        </div>
        <span className="text-[10px] text-muted-foreground uppercase">Subtotal: <span className="font-bold text-foreground">{formatBRL(item.subtotal)}</span></span>
      </div>
    </div>
  );
}

export default function Pedidos() {
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<PedidoStatus | "todos" | "loja_config" | "ifood_config" | "insights">("todos");
  const [sourceFilter, setSourceFilter] = useState<"todos" | "interno" | "ifood">("todos");
  const { syncNow: syncIFood } = useIFoodSync();
  const [selectedPedido, setSelectedPedido] = useState<Pedido | null>(null);
  const [dateModal, setDateModal] = useState(false);
  const [dataEntrega, setDataEntrega] = useState("");
  const [notaOperador, setNotaOperador] = useState("");
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [novoPedidoModal, setNovoPedidoModal] = useState(false);
  const user = JSON.parse(localStorage.getItem("precifica_user") || "{}");
  const hasLojaOnline = user.modulosAcesso?.includes("pedidos_loja") || user.role === "admin" || user.role === "master";
  const hasIFood = user.role === "admin" || user.role === "master";

  // Configurações da Loja
  const config = useLiveQuery(() => db.config.get("settings"), []);
  const produtos = useLiveQuery(() => db.produtos.toArray(), []) || [];
  const lojaConfigLive = useLiveQuery(() => db.lojaConfig.get("loja"), []);

  const [lojaConfig, setLojaConfig] = useState<Partial<LojaConfig>>({
    id: "loja", slug: "", nomeLoja: "", ativa: false, aceitandoPedidos: true, produtosExibidos: [],
    horarioAbertura: "08:00", horarioFechamento: "23:00",
    horariosSemana: {},
    feriados: [],
    modoTaxaEntrega: "distancia",
    taxaEntregaBase: 0,
    taxaPorKm: 0,
    taxasPorBairro: []
  });
  const [savingLoja, setSavingLoja] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [lojaInitialized, setLojaInitialized] = useState(false);

  // Estados p/ busca avançada de endereços
  const [fetchingNeighborhoods, setFetchingNeighborhoods] = useState(false);
  const [allNeighborhoods, setAllNeighborhoods] = useState<string[]>([]);
  const [baseCep, setBaseCep] = useState("");

  const geocodeStore = async () => {
    if (!lojaConfig.enderecoLojaCompleto) return toast.error("Informe o endereço completo da loja");
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(lojaConfig.enderecoLojaCompleto)}`);
      const data = await res.json();
      if (data && data[0]) {
        setLojaConfig(prev => ({
          ...prev,
          latLoja: parseFloat(data[0].lat),
          lngLoja: parseFloat(data[0].lon)
        }));
        toast.success("Loja localizada no mapa!");
      } else {
        toast.error("Não foi possível localizar este endereço.");
      }
    } catch (e) {
      toast.error("Erro ao buscar coordenadas.");
    }
  };

  const fetchNeighborhoods = async () => {
    if (!baseCep) return toast.error("Informe um CEP de base");
    const cleanCep = baseCep.replace(/\D/g, "");
    if (cleanCep.length !== 8) return toast.error("CEP inválido");

    setFetchingNeighborhoods(true);
    try {
      const resCep = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`);
      const cepData = await resCep.json();
      if (cepData.erro) throw new Error("CEP não encontrado");

      // IBGE API p/ buscar distritos do município
      const resIbge = await fetch(`https://servicodados.ibge.gov.br/api/v1/localidades/municipios/${cepData.ibge}/distritos`);
      const ibgeData = await resIbge.json();
      
      setAllNeighborhoods(ibgeData.map((d: any) => d.nome).sort());
      setLojaConfig(prev => ({ ...prev, cidadeLoja: cepData.localidade, ufLoja: cepData.uf }));
      toast.success(`${ibgeData.length} bairros/regiões encontrados em ${cepData.localidade}`);
    } catch (e: any) {
      toast.error(e.message || "Erro ao buscar bairros.");
    } finally {
      setFetchingNeighborhoods(false);
    }
  };

  if (lojaConfigLive && !lojaInitialized) {
    setLojaConfig(lojaConfigLive);
    setLojaInitialized(true);
  }

  // Configurações iFood
  const configSistema = useLiveQuery(() => db.configSistema.get("config"), []);
  const [ifoodConfig, setIfoodConfig] = useState<Partial<AppConfigSistema>>({
    ifoodEnabled: false, ifoodSandbox: true, ifoodClientId: "", ifoodClientSecret: "", ifoodMerchantId: ""
  });
  const [ifoodInitialized, setIfoodInitialized] = useState(false);

  useEffect(() => {
    if (configSistema && !ifoodInitialized) {
      setIfoodConfig(configSistema);
      setIfoodInitialized(true);
    }
  }, [configSistema, ifoodInitialized]);

  async function saveIFoodConfig() {
    setSavingLoja(true);
    try {
      await db.configSistema.update("config", {
        ifoodEnabled: ifoodConfig.ifoodEnabled,
        ifoodSandbox: ifoodConfig.ifoodSandbox,
        ifoodClientId: ifoodConfig.ifoodClientId,
        ifoodClientSecret: ifoodConfig.ifoodClientSecret,
        ifoodMerchantId: ifoodConfig.ifoodMerchantId,
        synced: 0
      });
      toast.success("Configurações do iFood salvas!");
    } catch (e) {
      toast.error("Erro ao salvar configurações do iFood");
    } finally {
      setSavingLoja(false);
    }
  }

  function makeSlug(name: string) {
    return name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").substring(0, 40);
  }

  const publicUrl = lojaConfig.slug
    ? `${window.location.origin}/loja/${lojaConfig.slug}`
    : null;

  async function saveLojaConfig() {
    if (!lojaConfig.slug) {
      const slug = config?.companyName ? makeSlug(config.companyName) : `loja-${Date.now().toString(36)}`;
      setLojaConfig(prev => ({ ...prev, slug }));
    }
    setSavingLoja(true);
    try {
      const data: LojaConfig = {
        id: "loja",
        slug: lojaConfig.slug || makeSlug(config?.companyName || `loja-${Date.now().toString(36)}`),
        nomeLoja: lojaConfig.nomeLoja || config?.companyName || "Minha Loja",
        descricao: lojaConfig.descricao,
        ativa: lojaConfig.ativa ?? false,
        aceitandoPedidos: lojaConfig.aceitandoPedidos ?? true,
        mensagemBoasVindas: lojaConfig.mensagemBoasVindas,
        whatsappContato: lojaConfig.whatsappContato,
        produtosExibidos: lojaConfig.produtosExibidos || [],
        heroImage: lojaConfig.heroImage,
        corFundo: lojaConfig.corFundo,
        horarioAbertura: lojaConfig.horarioAbertura || "08:00",
        horarioFechamento: lojaConfig.horarioFechamento || "23:00",
        horariosSemana: lojaConfig.horariosSemana || {},
        feriados: lojaConfig.feriados || [],
        modoTaxaEntrega: lojaConfig.modoTaxaEntrega || "distancia",
        taxaEntregaBase: lojaConfig.taxaEntregaBase || 0,
        taxaPorKm: lojaConfig.taxaPorKm || 0,
        taxasPorBairro: lojaConfig.taxasPorBairro || [],
        synced: 0,
      };
      await db.lojaConfig.put(data);
      setLojaConfig(data);
      toast.success("Configurações da loja salvas!");
    } finally {
      setSavingLoja(false);
    }
  }

  const updateConfig = async (key: string, value: any) => {
    const existing = await db.config.get("settings");
    if (!existing) {
      await db.config.put({ 
        id: "settings", 
        showSKU: false, 
        useBatchTracking: false, 
        [key]: value,
        synced: 0 
      } as any);
    } else {
      await db.config.update("settings", { [key]: value, synced: 0 });
    }
    toast.success("Configuração de som atualizada");
  };

  const testarSom = (url: string) => {
    const audio = new Audio(url);
    audio.play().catch(() => toast.error("Erro ao reproduzir som. Verifique permissões."));
  };

  function toggleProduto(id: number) {
    const current = lojaConfig.produtosExibidos || [];
    const updated = current.includes(id) ? current.filter(p => p !== id) : [...current, id];
    setLojaConfig(prev => ({ ...prev, produtosExibidos: updated }));
  }

  const pedidos = useLiveQuery(() =>
    db.pedidos.orderBy("dataPedido").reverse().toArray(), []
  ) || [];

  const novosCount = pedidos.filter(p => p.status === "novo").length;

  const filtered = pedidos.filter(p => {
    const matchSearch = !search || p.nomeCliente.toLowerCase().includes(search.toLowerCase()) || p.numero.toLowerCase().includes(search.toLowerCase());
    const matchTab = activeTab === "todos" || p.status === activeTab;
    const matchSource = sourceFilter === "todos" || p.origem === sourceFilter;
    return matchSearch && matchTab && matchSource;
  });

  async function updateStatus(pedido: Pedido, newStatus: PedidoStatus) {
    const isNowEntregue = newStatus === "entregue" && pedido.status !== "entregue";
    const updates: Partial<Pedido> = { status: newStatus, synced: 0 };
    if (newStatus === "entregue") updates.dataEntregaRealizada = Date.now();
    
    try {
      // Integração iFood: Sincronizar status
      if (pedido.origem === "ifood" && pedido.ifoodOrderId && configSistema) {
        const client = new IFoodClient(configSistema);
        if (newStatus === "confirmado") await client.confirmOrder(pedido.ifoodOrderId);
        else if (newStatus === "em_preparo") await client.startPreparation(pedido.ifoodOrderId);
        else if (newStatus === "pronto") await client.readyToPickUp(pedido.ifoodOrderId);
        else if (newStatus === "entregue") await client.dispatch(pedido.ifoodOrderId);
      }

      await db.transaction("rw", [db.pedidos, db.vendas, db.producoes, db.receitas, db.compras, db.produtos], async () => {
        await db.pedidos.update(pedido.id!, updates);
        
        if (isNowEntregue) {
           const activeUser = JSON.parse(localStorage.getItem("precifica_user") || "{}");
           const operacaoId = localStorage.getItem("precifica_last_op");
           
           for (const item of pedido.itens) {
              const qValue = item.quantidade;
              const pValue = item.precoUnitario;
              const prod = await db.produtos.get(item.produtoId);
              if (!prod) continue;

              // Baixa nos lotes (FIFO)
              const lotes = await db.producoes.where("produtoId").equals(item.produtoId).toArray();
              const lotesValidos = lotes.filter(l => l.estoqueRestante > 0 && (!operacaoId || String(l.operacaoId) === operacaoId));
              const lotesOrd = lotesValidos.sort((a,b) => a.data - b.data);
              
              let restanteProd = qValue;
              for (const lote of lotesOrd) {
                 if (restanteProd <= 0) break;
                 const qtdDesteLote = Math.min(lote.estoqueRestante, restanteProd);
                 
                 await db.vendas.add({
                    produtoId: item.produtoId,
                    producaoId: lote.id!,
                    clienteId: undefined, 
                    operacaoId: operacaoId ? parseInt(operacaoId) : undefined,
                    modo: prod.tipo === "revenda" ? "revenda" : "direta",
                    usuarioId: activeUser.id,
                    data: Date.now(),
                    quantidade: qtdDesteLote,
                    precoUnitario: pValue,
                    total: qtdDesteLote * pValue,
                    statusPagamento: "pago",
                    dataPagamento: Date.now(),
                    origem: pedido.origem || "interno"
                 });

                 await db.producoes.update(lote.id!, {
                    estoqueRestante: lote.estoqueRestante - qtdDesteLote
                 });
                 restanteProd -= qtdDesteLote;
              }
              
              // Se faltou lote, registra a venda sem lote
              if (restanteProd > 0) {
                 await db.vendas.add({
                    produtoId: item.produtoId,
                    operacaoId: operacaoId ? parseInt(operacaoId) : undefined,
                    modo: prod.tipo === "revenda" ? "revenda" : "direta",
                    usuarioId: activeUser.id,
                    data: Date.now(),
                    quantidade: restanteProd,
                    precoUnitario: pValue,
                    total: restanteProd * pValue,
                    statusPagamento: "pago",
                    dataPagamento: Date.now(),
                    origem: pedido.origem || "interno"
                 });
              }
              
              // Baixa de Insumos baseada na Receita
              const receita = await db.receitas.where("produtoId").equals(item.produtoId).first();
              if (receita && receita.rendimento > 0) {
                 const prop = qValue / receita.rendimento;
                 for (const rItem of receita.itens) {
                    const qtdParaBaixar = rItem.quantidade * prop;
                    let restanteBaixar = qtdParaBaixar;
                    const comprasInsumo = await db.compras.where("insumoId").equals(rItem.insumoId).toArray();
                    const comprasOrd = comprasInsumo.sort((a,b) => a.data - b.data);
                    
                    for (const c of comprasOrd) {
                       if (restanteBaixar <= 0) break;
                       const qtdAtual = c.quantidadeRestante !== undefined ? c.quantidadeRestante : c.quantidade;
                       if (qtdAtual <= 0) continue;
                       const abatido = Math.min(qtdAtual, restanteBaixar);
                       await db.compras.update(c.id!, { quantidadeRestante: qtdAtual - abatido });
                       restanteBaixar -= abatido;
                    }
                 }
              }
           }
        }
      });
      
      if (selectedPedido?.id === pedido.id) setSelectedPedido({ ...selectedPedido, ...updates } as Pedido);
      toast.success(`Pedido ${newStatus === "entregue" ? "entregue e estoque baixado!" : "atualizado!"}`);
    } catch (e) {
      toast.error("Erro ao atualizar o pedido");
      console.error(e);
    }
  }

  async function salvarData() {
    if (!selectedPedido || !dataEntrega) return;
    setSaving(true);
    try {
      const ts = new Date(dataEntrega + "T12:00:00").getTime();
      const updates: Partial<Pedido> = { dataEntregaProposta: ts, synced: 0, notaOperador: notaOperador || selectedPedido.notaOperador };
      await db.pedidos.update(selectedPedido.id!, updates);
      setSelectedPedido({ ...selectedPedido, ...updates } as Pedido);
      toast.success("Data de entrega definida!");
      setDateModal(false);
    } finally {
      setSaving(false);
    }
  }

  async function cancelarPedido(pedido: Pedido) {
    if (!confirm(`Cancelar o pedido ${pedido.numero} de ${pedido.nomeCliente}?`)) return;
    await updateStatus(pedido, "cancelado");
    setSelectedPedido(null);
  }

  async function syncNow() {
    setSyncing(true);
    try {
      const supabase = await getSupabaseClient();
      if (!supabase) { toast.error("Sem conexão com Supabase"); return; }
      const { data } = await supabase.from("pedidos").select("*").order("dataPedido", { ascending: false });
      if (data) {
        for (const remote of data) {
          const { local_id, ...content } = remote;
          if (local_id) {
            await db.pedidos.put({ ...content, id: local_id, synced: 1 });
          } else {
            const existing = await db.pedidos.where("numero").equals(remote.numero).first();
            if (!existing) await db.pedidos.add({ ...content, synced: 1 });
            else await db.pedidos.update(existing.id!, { ...content, synced: 1 });
          }
        }
      }
      toast.success("Pedidos sincronizados!");
    } finally {
      setSyncing(false);
    }
  }

  const groupedByStatus = STATUS_ORDER.reduce((acc, status) => {
    acc[status] = filtered.filter(p => p.status === status);
    return acc;
  }, {} as Record<PedidoStatus, Pedido[]>);

  // ─── Lógica de Insights ───────────────────────────────────────────────────
  const [insights, setInsights] = useState<{
    totalCost: number;
    totalRevenue: number;
    presumedProfit: number;
    margin: number;
    itemsToProduce: Record<number, { nome: string; qtd: number; custoUnit: number }>;
    clientMargins: Record<string, { nome: string; telefone?: string; totalVendas: number; totalMargem: number }>;
  } | null>(null);

  const calculateInsights = async () => {
    // Pegamos todos os pedidos não entregues e não cancelados
    const pendingOrders = pedidos.filter(p => p.status !== "entregue" && p.status !== "cancelado");
    
    let totalCost = 0;
    let totalRevenue = 0;
    const items: Record<number, { nome: string; qtd: number; custoUnit: number }> = {};
    const clients: Record<string, { nome: string; telefone?: string; totalVendas: number; totalMargem: number }> = {};

    for (const p of pendingOrders) {
      totalRevenue += p.total;
      
      const clientKey = p.telefoneCliente || p.nomeCliente;
      if (!clients[clientKey]) {
        clients[clientKey] = { nome: p.nomeCliente, telefone: p.telefoneCliente, totalVendas: 0, totalMargem: 0 };
      }
      clients[clientKey].totalVendas += p.total;

      for (const item of p.itens) {
        const costUnit = await getCustoUnitario(item.produtoId);
        const itemTotalCost = costUnit * item.quantidade;
        totalCost += itemTotalCost;
        clients[clientKey].totalMargem += (item.subtotal - itemTotalCost);

        // Somar para produção (apenas se for Novo ou Confirmado)
        if (p.status === "novo" || p.status === "confirmado") {
          if (!items[item.produtoId]) {
            items[item.produtoId] = { nome: item.nomeProduto, qtd: 0, custoUnit: costUnit };
          }
          items[item.produtoId].qtd += item.quantidade;
        }
      }
    }

    setInsights({
      totalCost,
      totalRevenue,
      presumedProfit: totalRevenue - totalCost,
      margin: totalRevenue > 0 ? ((totalRevenue - totalCost) / totalRevenue) * 100 : 0,
      itemsToProduce: items,
      clientMargins: clients
    });
  };

  useEffect(() => {
    if (activeTab === "insights") {
      calculateInsights();
    }
  }, [activeTab, pedidos]);

  const handleBannerUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (ev) => {
      const base64 = ev.target?.result as string;
      
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;
        const MAX_SIZE = 1200;

        if (width > MAX_SIZE || height > MAX_SIZE) {
          if (width > height) {
            height = Math.round((height * MAX_SIZE) / width);
            width = MAX_SIZE;
          } else {
            width = Math.round((width * MAX_SIZE) / height);
            height = MAX_SIZE;
          }
        }

        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        canvas.width = width;
        canvas.height = height;
        ctx.drawImage(img, 0, 0, width, height);

        const processedBase64 = canvas.toDataURL("image/webp", 0.85);
        
        setLojaConfig(prev => ({ ...prev, heroImage: processedBase64 }));
        toast.success("Imagem de capa processada e salva!");
      };
      img.src = base64;
    };
    reader.readAsDataURL(file);
  };


  return (
    <div className="space-y-6 pb-12">
      <NovoPedidoModal isOpen={novoPedidoModal} onClose={() => setNovoPedidoModal(false)} />
      <PageHeader
        title="Gestão de Pedidos"
        description="Gerencie os pedidos recebidos pela sua loja"
        tutorialId="pedidos"
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={syncNow} disabled={syncing} className="h-9 w-9 p-0 rounded-xl border-slate-200 hover:bg-slate-50">
              {syncing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4 text-slate-600" />}
            </Button>
            <Button onClick={() => setNovoPedidoModal(true)} className="h-9 font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-sm px-4">
              <Plus className="h-4 w-4 mr-2" />
              Novo Pedido
            </Button>
          </div>
        }
      />

      {/* Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {(["novo", "confirmado", "em_preparo", "pronto"] as PedidoStatus[]).map(s => {
          const cfg = STATUS_CONFIG[s];
          const Icon = cfg.icon;
          const count = pedidos.filter(p => p.status === s).length;
          return (
            <button key={s} onClick={() => setActiveTab(s)}
              className={`p-4 rounded-2xl border-2 text-left transition-all ${activeTab === s ? cfg.border + " " + cfg.bg : "border-border bg-card hover:bg-muted/30"}`}>
              <div className={`flex items-center gap-2 mb-1 ${activeTab === s ? cfg.color : "text-muted-foreground"}`}>
                <Icon className="h-4 w-4" />
                <span className="text-[10px] font-black uppercase tracking-widest">{cfg.label}</span>
              </div>
              <p className={`text-2xl font-black ${activeTab === s ? cfg.color : "text-foreground"}`}>{count}</p>
            </button>
          );
        })}
      </div>

      {/* Toolbar */}
      <div className="flex flex-col gap-4">
        {/* Search and View Switchers */}
        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between bg-white p-3 rounded-2xl border border-slate-100 shadow-sm">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input 
              className="pl-9 h-10 border-slate-200 rounded-xl bg-slate-50/50 focus:bg-white transition-all" 
              placeholder="Buscar por nome ou número..." 
              value={search} 
              onChange={e => setSearch(e.target.value)} 
            />
          </div>
          
          <div className="flex items-center gap-2 p-1 bg-slate-100/50 rounded-xl border border-slate-200/60">
            <button 
              onClick={() => setActiveTab("todos")}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeTab !== "loja_config" && activeTab !== "ifood_config" && activeTab !== "insights"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              Pedidos
            </button>
            {hasLojaOnline && (
              <button onClick={() => setActiveTab("loja_config")}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                  activeTab === "loja_config"
                    ? "bg-white text-emerald-600 shadow-sm"
                    : "text-slate-500 hover:text-emerald-600"
                }`}>
                <Store className="h-3.5 w-3.5" />
                Loja Online
              </button>
            )}
            {hasIFood && (
              <button onClick={() => setActiveTab("ifood_config")}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                  activeTab === "ifood_config"
                    ? "bg-white text-red-600 shadow-sm"
                    : "text-slate-500 hover:text-red-600"
                }`}>
                <div className="w-3.5 h-3.5 bg-red-600 rounded-sm flex items-center justify-center text-[8px] text-white font-black">iF</div>
                iFood
              </button>
            )}
            <button onClick={() => setActiveTab("insights")}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === "insights"
                  ? "bg-white text-blue-600 shadow-sm"
                  : "text-slate-500 hover:text-blue-600"
              }`}>
              <Calculator className="h-3.5 w-3.5" />
              Insights
            </button>
          </div>
        </div>

        {/* Status Filters - Only show if not in Config or Insights */}
        {activeTab !== "loja_config" && activeTab !== "ifood_config" && activeTab !== "insights" && (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2 overflow-x-auto pb-2 sm:pb-0 no-scrollbar">
              <span className="text-[10px] font-black uppercase text-slate-400 mr-2">Status:</span>
              {(["todos", ...STATUS_ORDER] as const).map(s => {
              const cfg = s === "todos" ? null : STATUS_CONFIG[s];
              const isSelected = activeTab === s;
              return (
                <button 
                  key={s} 
                  onClick={() => setActiveTab(s)}
                  className={`whitespace-nowrap px-4 py-2 rounded-xl text-xs font-bold border transition-all ${
                    isSelected
                      ? (cfg ? `${cfg.badge} ${cfg.border}` : "bg-slate-900 text-white border-slate-900")
                      : "border-slate-200 text-slate-500 bg-white hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  {s === "todos" ? "Todos" : cfg!.label}
                  {s === "novo" && novosCount > 0 && (
                    <span className="ml-2 bg-red-500 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full min-w-[18px] inline-block text-center">
                      {novosCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black uppercase text-slate-400 mr-2">Origem:</span>
            {(["todos", "interno", "ifood"] as const).map(s => (
              <button 
                key={s} 
                onClick={() => setSourceFilter(s)}
                className={`px-4 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                  sourceFilter === s
                    ? "bg-slate-900 text-white border-slate-900"
                    : "border-slate-200 text-slate-500 bg-white hover:border-slate-300"
                }`}
              >
                {s === "todos" ? "Todas" : s === "interno" ? "Vendas Diretas" : "iFood"}
              </button>
            ))}
          </div>
        </div>
        )}
      </div>

      {/* Content Area */}
      {activeTab === "insights" ? (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="p-6 border-blue-100 bg-blue-50/30 flex flex-col justify-between">
              <div>
                <p className="text-[10px] font-black uppercase text-blue-600 tracking-widest mb-1 flex items-center gap-1">
                  Faturamento Pendente
                  <HelpTooltip content="Valor total das vendas (dinheiro que vai entrar) referente aos pedidos que ainda não foram marcados como Entregues." />
                </p>
                <h4 className="text-3xl font-black text-blue-900">{formatBRL(insights?.totalRevenue || 0)}</h4>
              </div>
              <p className="text-[10px] text-blue-600 font-bold mt-4">Total a receber de pedidos em aberto</p>
            </Card>
            <Card className="p-6 border-orange-100 bg-orange-50/30 flex flex-col justify-between">
              <div>
                <p className="text-[10px] font-black uppercase text-orange-600 tracking-widest mb-1 flex items-center gap-1">
                  Custo de Produção Est.
                  <HelpTooltip content="Custo estimado para fabricar/comprar os itens dos pedidos em aberto, com base nos custos dos produtos e insumos." />
                </p>
                <h4 className="text-3xl font-black text-orange-900">{formatBRL(insights?.totalCost || 0)}</h4>
              </div>
              <div className="flex items-center gap-2 mt-4">
                <div className="flex-1 h-1.5 bg-orange-200 rounded-full overflow-hidden">
                  <div className="h-full bg-orange-500" style={{ width: `${(insights?.totalCost || 0) / (insights?.totalRevenue || 1) * 100}%` }} />
                </div>
                <span className="text-[10px] font-black text-orange-600">{Math.round((insights?.totalCost || 0) / (insights?.totalRevenue || 1) * 100)}%</span>
              </div>
            </Card>
            <Card className="p-6 border-emerald-100 bg-emerald-50/30 flex flex-col justify-between">
              <div>
                <p className="text-[10px] font-black uppercase text-emerald-600 tracking-widest mb-1 flex items-center gap-1">
                  Lucro Presumido
                  <HelpTooltip content="Faturamento Pendente subtraído do Custo de Produção. É a estimativa real de dinheiro livre que estes pedidos vão gerar." />
                </p>
                <h4 className="text-3xl font-black text-emerald-900">{formatBRL(insights?.presumedProfit || 0)}</h4>
              </div>
              <div className="mt-4 flex items-center justify-between">
                <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">Margem Média</span>
                <span className="text-lg font-black text-emerald-900">{insights?.margin.toFixed(1)}%</span>
              </div>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Planejamento de Produção */}
            <Card className="p-6 shadow-sm border-slate-100">
              <div className="flex items-center gap-3 mb-6">
                <div className="h-10 w-10 rounded-xl bg-violet-100 flex items-center justify-center">
                  <Factory className="h-5 w-5 text-violet-600" />
                </div>
                <div>
                  <h3 className="font-bold">O Que Produzir Agora</h3>
                  <p className="text-xs text-muted-foreground">Consolidado de pedidos Novos e Confirmados</p>
                </div>
              </div>

              <div className="space-y-3">
                {Object.values(insights?.itemsToProduce || {}).length === 0 ? (
                  <p className="text-center py-10 text-sm text-slate-400 italic">Nada para produzir no momento.</p>
                ) : (
                  Object.values(insights?.itemsToProduce || {}).sort((a,b) => b.qtd - a.qtd).map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-100">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center font-black text-slate-400">
                          {item.qtd}
                        </div>
                        <div>
                          <p className="font-bold text-sm text-slate-900">{item.nome}</p>
                          <p className="text-[10px] text-slate-500 uppercase font-bold">Custo: {formatBRL(item.custoUnit * item.qtd)}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-xs font-black text-slate-900 uppercase">Faltam {item.qtd} un</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>

            {/* Margem por Cliente */}
            <Card className="p-6 shadow-sm border-slate-100">
              <div className="flex items-center gap-3 mb-6">
                <div className="h-10 w-10 rounded-xl bg-emerald-100 flex items-center justify-center">
                  <User className="h-5 w-5 text-emerald-600" />
                </div>
                <div>
                  <h3 className="font-bold">Rentabilidade por Cliente</h3>
                  <p className="text-xs text-muted-foreground">Volume de compras vs. Margem gerada</p>
                </div>
              </div>

              <div className="space-y-4">
                {Object.values(insights?.clientMargins || {}).length === 0 ? (
                  <p className="text-center py-10 text-sm text-slate-400 italic">Sem dados de clientes pendentes.</p>
                ) : (
                  Object.values(insights?.clientMargins || {}).sort((a,b) => b.totalMargem - a.totalMargem).map((client, idx) => (
                    <div key={idx} className="space-y-2">
                      <div className="flex justify-between items-center">
                        <div>
                          <p className="font-bold text-sm text-slate-900">{client.nome}</p>
                          <p className="text-[10px] text-slate-500">{client.telefone || 'Sem telefone'}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-black text-emerald-600 text-sm">{formatBRL(client.totalMargem)}</p>
                          <p className="text-[9px] text-slate-400 uppercase font-bold">Lucro Gerado</p>
                        </div>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-emerald-500" style={{ width: `${(client.totalMargem / (client.totalVendas || 1)) * 100}%` }} />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </div>
        </div>
      ) : activeTab === "loja_config" ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
          <div className="lg:col-span-2 space-y-6">
            <Card className="p-6 border-emerald-100 shadow-sm">
              <div className="flex items-center gap-3 mb-8">
                <div className="h-12 w-12 rounded-2xl bg-emerald-100 flex items-center justify-center shadow-inner">
                  <Store className="h-6 w-6 text-emerald-600" />
                </div>
                <div>
                  <h3 className="text-xl font-black text-slate-900">Identidade da Loja</h3>
                  <p className="text-sm text-slate-500">Personalize como seus clientes veem sua marca</p>
                </div>
                <div className="ml-auto flex flex-col items-end gap-1">
                  <div className="flex items-center gap-3 bg-emerald-50 p-2 px-3 rounded-2xl border border-emerald-100">
                    <Label htmlFor="loja-ativa" className="text-[10px] font-black uppercase text-emerald-700 cursor-pointer">Exibir Loja Online</Label>
                    <Switch id="loja-ativa" checked={lojaConfig.ativa ?? false}
                      onCheckedChange={v => setLojaConfig(prev => ({ ...prev, ativa: v }))} />
                  </div>
                  <p className="text-[9px] text-slate-400 font-bold uppercase tracking-tighter">Se desligado, o link da loja fica inacessível</p>
                </div>
              </div>

              <div className="space-y-6">
                <div className="grid sm:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Nome da Loja</Label>
                    <Input placeholder={config?.companyName || "Ex: Padaria da Maria"}
                      className="h-12 rounded-xl"
                      value={lojaConfig.nomeLoja || ""}
                      onChange={e => setLojaConfig(prev => ({ ...prev, nomeLoja: e.target.value }))} />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Link (Slug)</Label>
                    <div className="relative">
                      <Globe className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <Input placeholder="ex: padaria-da-maria"
                        className="pl-10 h-12 rounded-xl"
                        value={lojaConfig.slug || ""}
                        onChange={e => setLojaConfig(prev => ({ ...prev, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") }))} />
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Breve Descrição / Slogan</Label>
                  <Input placeholder="Ex: Os melhores pães artesanais da região."
                    className="h-12 rounded-xl"
                    value={lojaConfig.descricao || ""}
                    onChange={e => setLojaConfig(prev => ({ ...prev, descricao: e.target.value }))} />
                </div>

                <div className="grid sm:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Mensagem de Boas-Vindas</Label>
                    <Input placeholder="Ex: Bem-vindo! Faça seu pedido aqui."
                      className="h-12 rounded-xl"
                      value={lojaConfig.mensagemBoasVindas || ""}
                      onChange={e => setLojaConfig(prev => ({ ...prev, mensagemBoasVindas: e.target.value }))} />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs font-bold text-slate-500 uppercase tracking-widest">WhatsApp p/ Pedidos</Label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <Input placeholder="(00) 00000-0000"
                        className="pl-10 h-12 rounded-xl"
                        value={lojaConfig.whatsappContato || ""}
                        onChange={e => setLojaConfig(prev => ({ ...prev, whatsappContato: maskPhone(e.target.value) }))} />
                    </div>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-6 pt-4">
                  <div className="space-y-2">
                    <Label className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                      <ImageIcon className="h-3 w-3" /> Imagem de Capa (Banner)
                    </Label>
                    <div className="flex items-center gap-4 p-2 border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
                      {lojaConfig.heroImage ? (
                        <div className="relative group shrink-0">
                          <img src={lojaConfig.heroImage} className="h-12 w-20 rounded border bg-white object-cover" alt="Banner" />
                          <button 
                            onClick={() => setLojaConfig(prev => ({ ...prev, heroImage: "" }))}
                            className="absolute -top-2 -right-2 bg-red-500 text-white p-1 rounded-full shadow-lg opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ) : (
                        <div className="h-12 w-20 shrink-0 border-2 border-dashed border-slate-200 flex items-center justify-center rounded text-slate-400 text-[10px] text-center font-bold leading-tight">
                          SEM<br/>IMAGEM
                        </div>
                      )}
                      
                      <div className="flex-1 min-w-0">
                        <p className="text-[10px] text-slate-500 mb-1 italic truncate">Formatos: JPG, PNG. Ideal: 16:9.</p>
                        <Button variant="outline" size="sm" onClick={() => document.getElementById("banner-input")?.click()} className="h-8 text-xs px-2">
                          <Upload className="h-3 w-3 mr-1.5" /> {lojaConfig.heroImage ? "Alterar" : "Upload"}
                        </Button>
                        <input id="banner-input" type="file" accept="image/*" className="hidden" onChange={handleBannerUpload} />
                      </div>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                      <Palette className="h-3 w-3" /> Cor de Fundo da Loja
                    </Label>
                    <div className="flex gap-2">
                      <Input type="color" 
                        className="w-12 h-12 p-1 rounded-xl cursor-pointer"
                        value={lojaConfig.corFundo || "#f8fafc"}
                        onChange={e => setLojaConfig(prev => ({ ...prev, corFundo: e.target.value }))} />
                      <Input 
                        className="h-12 rounded-xl flex-1 uppercase"
                        value={lojaConfig.corFundo || "#f8fafc"}
                        onChange={e => setLojaConfig(prev => ({ ...prev, corFundo: e.target.value }))} />
                    </div>
                  </div>
                </div>


                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-5 bg-slate-50 rounded-2xl border border-slate-100 mt-4">
                  <div className="flex gap-4 items-center">
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-sm ${lojaConfig.aceitandoPedidos ? 'bg-emerald-500 text-white' : 'bg-slate-300 text-slate-500'}`}>
                      <ShoppingCart className="h-6 w-6" />
                    </div>
                    <div>
                      <Label htmlFor="aceitando" className="text-base font-black block text-slate-900">Operação de Vendas</Label>
                      <p className="text-xs text-slate-500 font-medium">{lojaConfig.aceitandoPedidos ? 'A loja está aceitando novos pedidos normalmente' : 'As vendas estão pausadas no momento (botão de comprar desativado)'}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 bg-white p-2 px-4 rounded-xl border border-slate-200">
                    <span className={`text-[10px] font-black uppercase ${lojaConfig.aceitandoPedidos ? 'text-emerald-600' : 'text-slate-400'}`}>
                      {lojaConfig.aceitandoPedidos ? 'ABERTA' : 'PAUSADA'}
                    </span>
                    <Switch id="aceitando" checked={lojaConfig.aceitandoPedidos ?? true}
                      onCheckedChange={v => setLojaConfig(prev => ({ ...prev, aceitandoPedidos: v }))} />
                  </div>
                </div>

                <div className="space-y-4 mt-8">
                  <div className="flex items-center gap-2 mb-2">
                    <Clock className="h-4 w-4 text-emerald-600" />
                    <h4 className="font-black text-slate-900 uppercase text-xs tracking-widest">Horário de Funcionamento Semanal</h4>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"].map((dia, idx) => {
                      const configDia = lojaConfig.horariosSemana?.[idx] || { aberto: true, inicio: "08:00", fim: "23:00" };
                      return (
                        <div key={idx} className="flex items-center justify-between p-3 bg-white border border-slate-100 rounded-xl hover:border-emerald-200 transition-colors">
                          <div className="flex items-center gap-3">
                            <Switch 
                              checked={configDia.aberto} 
                              onCheckedChange={(v) => {
                                const newHours = { ...lojaConfig.horariosSemana };
                                newHours[idx] = { ...configDia, aberto: v };
                                setLojaConfig(prev => ({ ...prev, horariosSemana: newHours }));
                              }}
                            />
                            <span className={`text-xs font-bold w-16 ${configDia.aberto ? 'text-slate-900' : 'text-slate-400'}`}>{dia}</span>
                          </div>
                          
                          <div className="flex items-center gap-2">
                            <Input 
                              type="time" 
                              className="h-8 w-24 text-[11px] rounded-lg disabled:opacity-30" 
                              disabled={!configDia.aberto}
                              value={configDia.inicio}
                              onChange={(e) => {
                                const newHours = { ...lojaConfig.horariosSemana };
                                newHours[idx] = { ...configDia, inicio: e.target.value };
                                setLojaConfig(prev => ({ ...prev, horariosSemana: newHours }));
                              }}
                            />
                            <span className="text-[10px] text-slate-400 font-bold">às</span>
                            <Input 
                              type="time" 
                              className="h-8 w-24 text-[11px] rounded-lg disabled:opacity-30" 
                              disabled={!configDia.aberto}
                              value={configDia.fim}
                              onChange={(e) => {
                                const newHours = { ...lojaConfig.horariosSemana };
                                newHours[idx] = { ...configDia, fim: e.target.value };
                                setLojaConfig(prev => ({ ...prev, horariosSemana: newHours }));
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-4 mt-8 pt-8 border-t border-slate-100">
                  <div className="flex items-center gap-2 mb-2">
                    <Truck className="h-4 w-4 text-emerald-600" />
                    <h4 className="font-black text-slate-900 uppercase text-xs tracking-widest">Taxas e Regras de Entrega</h4>
                  </div>

                  <div className="flex bg-slate-100 p-1.5 rounded-2xl border w-full">
                    {[
                      { id: "distancia", label: "Km", icon: Truck },
                      { id: "bairro", label: "Bairro", icon: Globe },
                      { id: "raio", label: "Mapa/Raio", icon: MapPin }
                    ].map(m => (
                      <button 
                        key={m.id}
                        onClick={() => setLojaConfig(prev => ({ ...prev, modoTaxaEntrega: m.id as any }))}
                        className={cn(
                          "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-[10px] font-black uppercase transition-all",
                          lojaConfig.modoTaxaEntrega === m.id ? "bg-white text-emerald-600 shadow-sm" : "text-slate-400 hover:text-slate-600"
                        )}
                      >
                        <m.icon className="h-3.5 w-3.5" /> {m.label}
                      </button>
                    ))}
                  </div>

                  {lojaConfig.modoTaxaEntrega === "distancia" && (
                    <div className="space-y-4 animate-in fade-in duration-300">
                      <div className="p-5 bg-emerald-50/30 rounded-3xl border border-emerald-100/50 space-y-4">
                        <div className="space-y-2">
                          <Label className="text-[10px] font-black text-emerald-700 uppercase tracking-widest">Endereço da Loja (Base p/ KM)</Label>
                          <div className="flex gap-2">
                            <Input 
                              placeholder="Ex: Rua Tal, 123, São Paulo - SP" 
                              value={lojaConfig.enderecoLojaCompleto || ""}
                              onChange={e => setLojaConfig(prev => ({ ...prev, enderecoLojaCompleto: e.target.value }))}
                              className="h-11 rounded-xl bg-white"
                            />
                            <Button variant="secondary" className="h-11 rounded-xl px-4 font-bold shrink-0" onClick={geocodeStore}>
                              Localizar
                            </Button>
                          </div>
                          {lojaConfig.latLoja && (
                            <p className="text-[9px] text-emerald-600 font-bold uppercase flex items-center gap-1">
                              <CheckCircle2 className="h-3 w-3" /> Coordenadas Salvas: {lojaConfig.latLoja.toFixed(4)}, {lojaConfig.lngLoja?.toFixed(4)}
                            </p>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-4 pt-2">
                          <div className="space-y-2">
                            <Label className="text-[10px] font-black text-emerald-700 uppercase">Taxa Base R$</Label>
                            <Input type="number" value={lojaConfig.taxaEntregaBase} onChange={e => setLojaConfig(prev => ({ ...prev, taxaEntregaBase: parseFloat(e.target.value) || 0 }))} className="h-10 rounded-xl" />
                          </div>
                          <div className="space-y-2">
                            <Label className="text-[10px] font-black text-emerald-700 uppercase">R$ por KM</Label>
                            <Input type="number" value={lojaConfig.taxaPorKm} onChange={e => setLojaConfig(prev => ({ ...prev, taxaPorKm: parseFloat(e.target.value) || 0 }))} className="h-10 rounded-xl" />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {lojaConfig.modoTaxaEntrega === "bairro" && (
                    <div className="space-y-4 animate-in fade-in duration-300">
                      <div className="p-5 bg-blue-50/30 rounded-3xl border border-blue-100/50 space-y-4">
                        <div className="space-y-2">
                          <Label className="text-[10px] font-black text-blue-700 uppercase tracking-widest">Listar Bairros por Região</Label>
                          <div className="flex gap-2">
                            <Input 
                              placeholder="Digite um CEP de base..." 
                              value={baseCep}
                              onChange={e => setBaseCep(maskCEP(e.target.value))}
                              className="h-11 rounded-xl bg-white"
                            />
                            <Button variant="secondary" disabled={fetchingNeighborhoods} className="h-11 rounded-xl px-4 font-bold shrink-0" onClick={fetchNeighborhoods}>
                              {fetchingNeighborhoods ? <Loader2 className="h-4 w-4 animate-spin" /> : "Listar"}
                            </Button>
                          </div>
                        </div>

                        {allNeighborhoods.length > 0 && (
                          <div className="space-y-3">
                            <Label className="text-[10px] font-black text-blue-700 uppercase">Selecione e defina a taxa:</Label>
                            <div className="max-h-60 overflow-y-auto pr-2 grid gap-2">
                              {allNeighborhoods.map(name => {
                                const active = (lojaConfig.taxasPorBairro || []).find(t => t.bairro === name);
                                return (
                                  <div key={name} className={cn("p-3 rounded-2xl border transition-all flex items-center justify-between", active ? "bg-white border-blue-200 shadow-sm" : "bg-slate-50 border-slate-100 opacity-60")}>
                                    <div className="flex items-center gap-3">
                                      <Switch 
                                        checked={!!active} 
                                        onCheckedChange={(val) => {
                                          let list = [...(lojaConfig.taxasPorBairro || [])];
                                          if (val) list.push({ bairro: name, taxa: 0 });
                                          else list = list.filter(t => t.bairro !== name);
                                          setLojaConfig(prev => ({ ...prev, taxasPorBairro: list }));
                                        }} 
                                      />
                                      <span className="text-xs font-bold text-slate-700">{name}</span>
                                    </div>
                                    {active && (
                                      <div className="flex items-center gap-2">
                                        <span className="text-[10px] font-black text-slate-400">R$</span>
                                        <Input 
                                          type="number" 
                                          value={active.taxa} 
                                          onChange={e => {
                                            const list = (lojaConfig.taxasPorBairro || []).map(t => t.bairro === name ? { ...t, taxa: parseFloat(e.target.value) || 0 } : t);
                                            setLojaConfig(prev => ({ ...prev, taxasPorBairro: list }));
                                          }}
                                          className="h-8 w-20 text-xs font-bold rounded-lg text-right"
                                        />
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {lojaConfig.modoTaxaEntrega === "raio" && (
                    <div className="space-y-4 animate-in fade-in duration-300">
                      <div className="p-5 bg-orange-50/30 rounded-3xl border border-orange-100/50 space-y-4">
                        <div className="flex items-center justify-between">
                          <Label className="text-[10px] font-black text-orange-700 uppercase tracking-widest">Mapa de Zonas de Entrega</Label>
                          {!lojaConfig.latLoja && <p className="text-[10px] text-red-500 font-bold">Configure o endereço da loja primeiro!</p>}
                        </div>
                        <ZoneMapper 
                          center={[lojaConfig.latLoja || -23.5505, lojaConfig.lngLoja || -46.6333]}
                          zones={lojaConfig.zonasRaio || []}
                          onChange={zones => setLojaConfig(prev => ({ ...prev, zonasRaio: zones }))}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </Card>


            <Card className="p-6 border-slate-100 shadow-sm">
               <div className="flex items-center gap-3 mb-6">
                <div className="h-10 w-10 rounded-xl bg-blue-100 flex items-center justify-center">
                  <Package className="h-5 w-5 text-blue-600" />
                </div>
                <div>
                  <h3 className="font-bold">Produtos no Catálogo</h3>
                  <p className="text-xs text-muted-foreground">Selecione quais produtos serão vendidos online</p>
                </div>
              </div>
              
              {produtos.length === 0 ? (
                <div className="text-center py-10 border border-dashed rounded-2xl">
                  <p className="text-sm text-slate-400">Nenhum produto cadastrado no sistema.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-80 overflow-y-auto pr-2 custom-scrollbar">
                  {produtos.map(p => {
                    const selected = (lojaConfig.produtosExibidos || []).includes(p.id!);
                    return (
                      <label key={p.id} className={`flex items-center gap-3 p-4 rounded-2xl border-2 cursor-pointer transition-all ${selected ? "border-emerald-500 bg-emerald-50/50" : "border-slate-100 hover:border-emerald-200"}`}>
                        <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all ${selected ? 'bg-emerald-600 border-emerald-600' : 'border-slate-300'}`}>
                          {selected && <CheckCircle2 className="h-3.5 w-3.5 text-white" />}
                        </div>
                        <input type="checkbox" checked={selected} onChange={() => toggleProduto(p.id!)} className="hidden" />
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-sm truncate">{p.nome}</p>
                          <p className="text-[10px] text-emerald-600 font-black">{formatBRL(p.precoVendaSugerido || 0)}</p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>

          <div className="space-y-6">
            <Card className="p-6 border-slate-100 shadow-sm sticky top-24">
              <h3 className="font-black text-slate-900 mb-4 flex items-center gap-2">
                <ExternalLink className="h-4 w-4" /> Link da Sua Loja
              </h3>
              
              {publicUrl ? (
                <div className="space-y-4">
                  <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl break-all">
                    <p className="text-xs font-mono text-slate-600 mb-2">{publicUrl}</p>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="flex-1 h-9 rounded-xl text-xs font-bold"
                        onClick={() => { navigator.clipboard.writeText(publicUrl); setLinkCopied(true); setTimeout(() => setLinkCopied(false), 2000); }}>
                        {linkCopied ? <CheckCircle2 className="h-3 w-3 mr-1" /> : <Copy className="h-3 w-3 mr-1" />}
                        Copiar Link
                      </Button>
                      <Button variant="outline" size="sm" className="flex-1 h-9 rounded-xl text-xs font-bold" asChild>
                        <a href={publicUrl} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="h-3 w-3 mr-1" /> Acessar
                        </a>
                      </Button>
                    </div>
                  </div>

                  <div className="p-4 bg-emerald-50 border border-emerald-100 rounded-2xl">
                    <p className="text-xs font-bold text-emerald-800 mb-1">Dica de Ouro! 💡</p>
                    <p className="text-[10px] text-emerald-700 leading-relaxed">
                      Coloque este link na bio do seu Instagram para facilitar os pedidos dos seus clientes!
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic">Defina um nome e salve para gerar o link.</p>
              )}

              <div className="mt-8 pt-8 border-t border-slate-100">
                <div className="flex items-center gap-3 mb-5">
                  <div className="h-10 w-10 rounded-xl bg-orange-100 flex items-center justify-center">
                    <Bell className="h-5 w-5 text-orange-600" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-bold text-sm">Alertas Sonoros</h3>
                    <p className="text-[10px] text-muted-foreground">Novos pedidos online</p>
                  </div>
                  <Switch 
                    checked={config?.notificacaoSomAtivada ?? false} 
                    onCheckedChange={(val) => updateConfig("notificacaoSomAtivada", val)} 
                  />
                </div>

                <div className="space-y-2">
                  {TONS_NOTIFICACAO.map((tom) => (
                    <button
                      key={tom.id}
                      onClick={() => {
                        updateConfig("notificacaoSomArquivo", tom.url);
                        testarSom(tom.url);
                      }}
                      className={`w-full flex items-center justify-between p-3 rounded-xl border text-[11px] transition-all ${
                        config?.notificacaoSomArquivo === tom.url 
                        ? "border-orange-500 bg-orange-50/50 font-black text-orange-900" 
                        : "border-slate-100 hover:bg-slate-50 text-slate-600"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Music className="h-3 w-3" />
                        {tom.label}
                      </span>
                      {config?.notificacaoSomArquivo === tom.url && <Volume2 className="h-3 w-3" />}
                    </button>
                  ))}
                </div>
              </div>

              <Button onClick={saveLojaConfig} disabled={savingLoja} className="w-full h-14 font-black text-base bg-emerald-600 hover:bg-emerald-700 mt-8 rounded-2xl shadow-lg shadow-emerald-200">
                {savingLoja ? <Loader2 className="h-5 w-5 animate-spin mr-2" /> : <Store className="h-5 w-5 mr-2" />}
                Salvar Tudo
              </Button>
            </Card>
          </div>
        </div>
      ) : activeTab === "ifood_config" ? (
        <div className="max-w-4xl mx-auto space-y-6 mt-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
           <Card className="p-8 border-red-100 shadow-xl overflow-hidden relative">
              <div className="absolute top-0 right-0 p-8 opacity-5">
                 <div className="w-32 h-32 bg-red-600 rounded-full flex items-center justify-center text-6xl text-white font-black">iF</div>
              </div>
              
              <div className="flex items-center gap-4 mb-8">
                <div className="h-14 w-14 rounded-2xl bg-red-600 flex items-center justify-center shadow-lg shadow-red-200">
                   <div className="text-white font-black text-xl">iF</div>
                </div>
                <div>
                  <h3 className="text-2xl font-black text-slate-900">Integração iFood</h3>
                  <p className="text-slate-500">Conecte sua loja e gerencie pedidos automaticamente</p>
                </div>
                <div className="ml-auto flex items-center gap-3">
                  <TutorialComp tutorialId="ifood_integra" />
                  <div className="flex items-center gap-3 bg-slate-50 p-3 rounded-2xl border border-slate-100">
                    <Label htmlFor="ifood-ativo" className="text-xs font-black uppercase text-slate-400">Ativar Integração</Label>
                    <Switch id="ifood-ativo" checked={ifoodConfig.ifoodEnabled ?? false}
                      onCheckedChange={v => setIfoodConfig(prev => ({ ...prev, ifoodEnabled: v }))} />
                  </div>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-8">
                 <div className="space-y-6">
                    <div className="space-y-2">
                      <Label className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                        Client ID <HelpTooltip content="O Client ID é fornecido pelo iFood no Portal do Parceiro (portal.ifood.com.br) na seção de Integrações." />
                      </Label>
                      <Input placeholder="Seu Client ID do iFood"
                        className="h-12 rounded-xl bg-slate-50/50"
                        value={ifoodConfig.ifoodClientId || ""}
                        onChange={e => setIfoodConfig(prev => ({ ...prev, ifoodClientId: e.target.value }))} />
                    </div>
                    
                    <div className="space-y-2">
                      <Label className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                        Client Secret <HelpTooltip content="A chave secreta gerada junto com o seu Client ID. Nunca compartilhe esta chave." />
                      </Label>
                      <Input type="password" placeholder="••••••••••••"
                        className="h-12 rounded-xl bg-slate-50/50"
                        value={ifoodConfig.ifoodClientSecret || ""}
                        onChange={e => setIfoodConfig(prev => ({ ...prev, ifoodClientSecret: e.target.value }))} />
                    </div>

                    <div className="space-y-2">
                      <Label className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                        Merchant ID (ID da Loja) <HelpTooltip content="O código identificador único da sua loja. Você pode vê-lo no painel principal do portal do parceiro." />
                      </Label>
                      <Input placeholder="Ex: 00000000-0000-0000-0000-000000000000"
                        className="h-12 rounded-xl bg-slate-50/50"
                        value={ifoodConfig.ifoodMerchantId || ""}
                        onChange={e => setIfoodConfig(prev => ({ ...prev, ifoodMerchantId: e.target.value }))} />
                    </div>

                    <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                      <div>
                        <Label htmlFor="sandbox" className="text-sm font-bold block">Modo Sandbox (Testes)</Label>
                        <p className="text-[10px] text-slate-500 uppercase font-black">Use para validar sem afetar pedidos reais</p>
                      </div>
                      <Switch id="sandbox" checked={ifoodConfig.ifoodSandbox ?? true}
                        onCheckedChange={v => setIfoodConfig(prev => ({ ...prev, ifoodSandbox: v }))} />
                    </div>
                 </div>

                 <div className="space-y-6">
                    <div className="p-6 bg-slate-900 text-white rounded-3xl space-y-4">
                       <h4 className="font-bold flex items-center gap-2">
                          <Star className="h-4 w-4 text-yellow-400" />
                          Como funciona?
                       </h4>
                       <ul className="space-y-3">
                          <li className="text-xs flex gap-3">
                             <div className="h-5 w-5 rounded-full bg-white/10 flex items-center justify-center shrink-0">1</div>
                             <span>Acesse <strong>portal.ifood.com.br</strong> e vá em <strong>Configurações &gt; Integrações</strong>.</span>
                          </li>
                          <li className="text-xs flex gap-3">
                             <div className="h-5 w-5 rounded-full bg-white/10 flex items-center justify-center shrink-0">2</div>
                             <span>Solicite a integração e copie o <strong>Client ID</strong> e <strong>Client Secret</strong> gerados.</span>
                          </li>
                          <li className="text-xs flex gap-3">
                             <div className="h-5 w-5 rounded-full bg-white/10 flex items-center justify-center shrink-0">3</div>
                             <span>Ative a integração aqui e o sistema buscará novos pedidos a cada 30 segundos.</span>
                          </li>
                          <li className="text-xs flex gap-3">
                             <div className="h-5 w-5 rounded-full bg-white/10 flex items-center justify-center shrink-0">4</div>
                             <span>Avançar status aqui atualiza automaticamente o status no seu painel iFood.</span>
                          </li>
                       </ul>
                    </div>

                    <div className="p-6 border border-red-100 bg-red-50/30 rounded-3xl">
                       <p className="text-xs text-red-800 leading-relaxed">
                          <strong>Atenção:</strong> A integração iFood exige uma conexão estável com a internet. Os pedidos são sincronizados apenas quando o Precifica está aberto.
                       </p>
                    </div>

                    <Button onClick={saveIFoodConfig} disabled={savingLoja} className="w-full h-12 bg-red-600 hover:bg-red-700 text-white font-bold rounded-2xl shadow-lg shadow-red-100">
                       {savingLoja ? <Loader2 className="h-5 w-5 animate-spin" /> : "SALVAR CONFIGURAÇÕES IFOOD"}
                    </Button>
                 </div>
              </div>
           </Card>
        </div>
      ) : activeTab === "todos" ? (
        <div className="flex flex-nowrap lg:grid lg:grid-cols-3 xl:grid-cols-5 gap-4 overflow-x-auto pb-4 snap-x">
          {(["novo", "confirmado", "em_preparo", "pronto", "entregue"] as PedidoStatus[]).map(status => {
            const cfg = STATUS_CONFIG[status];
            const Icon = cfg.icon;
            const list = groupedByStatus[status];
            return (
              <div key={status} className={`min-w-[280px] lg:min-w-0 snap-center rounded-2xl border-2 ${cfg.border} ${cfg.bg} p-3 min-h-[200px] flex flex-col`}>
                <div className={`flex items-center gap-2 mb-3 ${cfg.color}`}>
                  <Icon className="h-4 w-4" />
                  <span className="text-xs font-black uppercase tracking-widest">{cfg.label}</span>
                  <span className={`ml-auto text-xs font-black px-2 py-0.5 rounded-full ${cfg.badge}`}>{list.length}</span>
                </div>
                <div className="space-y-2 flex-1 overflow-y-auto pr-1">
                  {list.map(p => {
                    const next = NEXT_STATUS[p.status];
                    return (
                    <div key={p.id}
                      className="w-full text-left bg-white rounded-xl border border-slate-100 p-3 shadow-sm hover:shadow-md transition-all relative">
                      <div className="cursor-pointer" onClick={() => { setSelectedPedido(p); setNotaOperador(p.notaOperador || ""); }}>
                        <div className="flex items-center justify-between gap-1 mb-2">
                          <div className="flex items-center gap-1.5">
                             {p.origem === "ifood" && <div className="w-4 h-4 bg-red-600 rounded-sm flex items-center justify-center text-[7px] text-white font-black shrink-0">iF</div>}
                             <span className="text-[10px] font-black text-slate-400">{p.numero}</span>
                          </div>
                          <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
                        </div>
                        <p className="font-bold text-slate-900 text-sm truncate">{p.nomeCliente}</p>
                        <p className="text-xs text-slate-500">{formatBRL(p.total)}</p>
                        {p.isUrgente && <p className="text-[9px] text-orange-600 font-black mt-1">⚡ URGENTE</p>}
                        {p.dataEntregaSolicitada && !p.isUrgente && <p className="text-[9px] text-blue-600 font-bold mt-1">📅 {formatDate(p.dataEntregaSolicitada)}</p>}
                        {p.dataEntregaProposta && <p className="text-[9px] text-emerald-600 font-bold mt-1">🚚 {formatDate(p.dataEntregaProposta)}</p>}
                      </div>
                      
                      {next && (
                        <div className="mt-3 pt-2 border-t border-slate-50">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              updateStatus(p, next);
                            }}
                            className={`w-full py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all border border-slate-200 hover:border-slate-300 text-slate-600 hover:${STATUS_CONFIG[next].color} hover:${STATUS_CONFIG[next].bg}`}
                          >
                            Avançar p/ {STATUS_CONFIG[next].label}
                          </button>
                        </div>
                      )}
                    </div>
                    )})}
                  {list.length === 0 && <p className="text-xs text-center text-slate-400 italic py-4">Vazio</p>}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* List View for filtered tab */
        <div className="space-y-3">
          {filtered.length === 0 && (
            <div className="text-center py-16 text-muted-foreground">
              <Package className="h-10 w-10 mx-auto mb-3 opacity-40" />
              <p className="font-semibold">Nenhum pedido encontrado</p>
            </div>
          )}
          {filtered.map(p => {
            const cfg = STATUS_CONFIG[p.status as PedidoStatus];
            const Icon = cfg.icon;
            return (
              <div key={p.id}
                className="w-full text-left bg-card border border-border rounded-2xl p-4 hover:bg-muted/20 transition-all shadow-sm">
                <div className="cursor-pointer" onClick={() => { setSelectedPedido(p); setNotaOperador(p.notaOperador || ""); }}>
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-1">
                        <div className="flex items-center gap-1.5">
                           {p.origem === "ifood" && <div className="w-4 h-4 bg-red-600 rounded-sm flex items-center justify-center text-[7px] text-white font-black shrink-0">iF</div>}
                           <span className="text-xs font-black text-muted-foreground">{p.numero}</span>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${cfg.badge}`}>
                          <Icon className="h-3 w-3 inline mr-1" />{cfg.label}
                        </span>
                      </div>
                      <p className="font-bold text-foreground truncate">{p.nomeCliente}</p>
                      <p className="text-xs text-muted-foreground">{p.itens?.length} item(s) · {formatBRL(p.total)}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs text-muted-foreground">{formatDateTime(p.dataPedido)}</p>
                      {p.isUrgente && <p className="text-[10px] text-orange-600 font-black animate-pulse">⚡ URGENTE</p>}
                      {p.dataEntregaSolicitada && !p.isUrgente && <p className="text-[10px] text-blue-600 font-bold">📅 {formatDate(p.dataEntregaSolicitada)}</p>}
                      {p.dataEntregaProposta && <p className="text-[10px] text-emerald-600 font-bold">🚚 {formatDate(p.dataEntregaProposta)}</p>}
                    </div>
                  </div>
                </div>
                
                {NEXT_STATUS[p.status] && (
                  <div className="mt-4 pt-3 border-t border-border flex justify-end">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        updateStatus(p, NEXT_STATUS[p.status]);
                      }}
                      className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all border border-border hover:border-slate-300 text-slate-600 hover:${STATUS_CONFIG[NEXT_STATUS[p.status]].color} hover:${STATUS_CONFIG[NEXT_STATUS[p.status]].bg}`}
                    >
                      Avançar para {STATUS_CONFIG[NEXT_STATUS[p.status]].label}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ─── Drawer de Detalhes ─────────────────────────────────────────────── */}
      {selectedPedido && (
        <div className="fixed inset-0 z-50 flex" onClick={() => setSelectedPedido(null)}>
          <div className="flex-1 bg-black/30 backdrop-blur-sm" />
          <div className="w-full max-w-md bg-background border-l border-border overflow-y-auto"
            onClick={e => e.stopPropagation()}>
            <div className="p-6 space-y-5">
              {/* Header */}
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-black text-muted-foreground uppercase tracking-widest">{selectedPedido.numero}</p>
                  <h2 className="text-2xl font-black text-foreground mt-0.5">{selectedPedido.nomeCliente}</h2>
                  <p className="text-xs text-muted-foreground mt-1">{formatDateTime(selectedPedido.dataPedido)}</p>
                </div>
                {(() => {
                  const cfg = STATUS_CONFIG[selectedPedido.status as PedidoStatus];
                  const Icon = cfg.icon;
                  return (
                    <span className={`px-3 py-1.5 rounded-full text-xs font-black border ${cfg.badge} ${cfg.border}`}>
                      <Icon className="h-3.5 w-3.5 inline mr-1" />{cfg.label}
                    </span>
                  );
                })()}
              </div>

              {/* Urgency / Scheduling Info */}
              {(selectedPedido.isUrgente || selectedPedido.dataEntregaSolicitada) && (
                <div className={`p-4 rounded-2xl border flex items-center justify-between ${selectedPedido.isUrgente ? 'bg-orange-50 border-orange-100' : 'bg-blue-50 border-blue-100'}`}>
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center ${selectedPedido.isUrgente ? 'bg-orange-200' : 'bg-blue-200'}`}>
                      {selectedPedido.isUrgente ? <AlertCircle className="h-4 w-4 text-orange-700" /> : <CalendarIcon className="h-4 w-4 text-blue-700" />}
                    </div>
                    <div>
                      <p className={`text-xs font-black uppercase ${selectedPedido.isUrgente ? 'text-orange-900' : 'text-blue-900'}`}>
                        {selectedPedido.isUrgente ? "Urgência" : "Agendamento"}
                      </p>
                      <p className="text-[11px] text-muted-foreground font-medium">
                        {selectedPedido.isUrgente ? "Cliente solicita entrega imediata" : `Solicitado para: ${formatDate(selectedPedido.dataEntregaSolicitada)}`}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Contact info */}
              <div className="space-y-2">
                {selectedPedido.telefoneCliente && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Phone className="h-4 w-4 shrink-0" />
                    <a href={`https://wa.me/${selectedPedido.telefoneCliente.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer" className="hover:text-emerald-600 font-medium">
                      {maskPhone(selectedPedido.telefoneCliente)}
                    </a>
                  </div>
                )}
                {selectedPedido.enderecoEntrega && (
                  <div className="flex items-start gap-2 text-sm text-muted-foreground">
                    <MapPin className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{selectedPedido.enderecoEntrega}</span>
                  </div>
                )}
                {selectedPedido.observacoes && (
                  <div className="flex items-start gap-2 text-sm text-muted-foreground">
                    <MessageSquare className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{selectedPedido.observacoes}</span>
                  </div>
                )}
              </div>

              {/* Items */}
              <div className="bg-muted/30 rounded-2xl p-4 border border-border">
                <h3 className="text-xs font-black text-muted-foreground uppercase tracking-widest mb-3">Itens do Pedido</h3>
                <div className="space-y-2">
                  {selectedPedido.itens?.map((item, i) => (
                    <PedidoItemRow 
                      key={i} 
                      item={item} 
                      index={i} 
                      selectedPedido={selectedPedido} 
                      setSelectedPedido={setSelectedPedido} 
                    />
                  ))}
                </div>
                <div className="border-t border-border mt-3 pt-3 flex justify-between font-black">
                  <span>Total do Pedido</span>
                  <span className="text-emerald-600">{formatBRL(selectedPedido.total)}</span>
                </div>
              </div>

              {/* Delivery date */}
              {selectedPedido.dataEntregaProposta && (
                <div className="flex items-center gap-3 bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-sm">
                  <CalendarIcon className="h-4 w-4 text-emerald-600 shrink-0" />
                  <div>
                    <p className="text-xs font-bold text-emerald-600 uppercase">Entrega Proposta</p>
                    <p className="font-black text-emerald-800">{formatDate(selectedPedido.dataEntregaProposta)}</p>
                  </div>
                </div>
              )}

              {/* Nota do operador */}
              <div className="space-y-1">
                <label className="text-xs font-black text-muted-foreground uppercase">Nota para o cliente</label>
                <textarea rows={2} value={notaOperador} onChange={e => setNotaOperador(e.target.value)}
                  className="w-full border border-border rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-background resize-none"
                  placeholder="Ex: Seu pedido está sendo preparado com carinho!" />
                <Button variant="outline" size="sm" onClick={async () => {
                  await db.pedidos.update(selectedPedido.id!, { notaOperador, synced: 0 });
                  toast.success("Nota salva!");
                }}>Salvar nota</Button>
              </div>

              {/* Actions */}
              <div className="space-y-2 pt-2">
                {selectedPedido.telefoneCliente && (
                  <Button 
                    className="w-full h-12 font-bold bg-[#25D366] hover:bg-[#20bd5a] text-white border-0 shadow-md shadow-green-500/20" 
                    onClick={() => {
                      let fone = selectedPedido.telefoneCliente.replace(/\D/g, "");
                      if (!fone.startsWith("55") && fone.length > 0) fone = "55" + fone;
                      window.open(`https://wa.me/${fone}`, "_blank");
                    }}
                  >
                    <MessageSquare className="h-5 w-5 mr-2" /> Falar no WhatsApp
                  </Button>
                )}

                {selectedPedido.status !== "entregue" && selectedPedido.status !== "cancelado" && (
                  <>
                    {NEXT_STATUS[selectedPedido.status] && (
                      <Button className="w-full h-12 font-bold" onClick={() => updateStatus(selectedPedido, NEXT_STATUS[selectedPedido.status])}>
                        {selectedPedido.status === "pronto" ? (
                          <><Truck className="h-4 w-4 mr-2" /> Confirmar Entrega e Baixar Estoque</>
                        ) : (
                          <><ChevronRight className="h-4 w-4 mr-2" /> Avançar Status</>
                        )}
                      </Button>
                    )}
                    <Button variant="outline" className="w-full h-12 font-bold border-emerald-200 text-emerald-600 hover:bg-emerald-50"
                      onClick={() => { setDataEntrega(""); setDateModal(true); }}>
                      <CalendarIcon className="h-4 w-4 mr-2" />
                      {selectedPedido.dataEntregaProposta ? "Alterar Data de Entrega" : "Propor Data de Entrega"}
                    </Button>
                    <Button variant="outline" className="w-full h-11 text-red-500 border-red-200 hover:bg-red-50"
                      onClick={() => cancelarPedido(selectedPedido)}>
                      <XCircle className="h-4 w-4 mr-2" /> Cancelar Pedido
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── Modal Data de Entrega ───────────────────────────────────────────── */}
      <Dialog open={dateModal} onOpenChange={setDateModal}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CalendarIcon className="h-5 w-5 text-emerald-600" />
              Propor Data de Entrega
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <p className="text-sm text-muted-foreground">
              Escolha a data estimada para entrega do pedido <strong>{selectedPedido?.numero}</strong>.
              O cliente poderá ver essa data ao acompanhar o pedido.
            </p>
            <Input type="date" value={dataEntrega} onChange={e => setDataEntrega(e.target.value)}
              min={new Date().toISOString().split("T")[0]} className="h-12 text-base" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDateModal(false)}>Cancelar</Button>
            <Button onClick={salvarData} disabled={!dataEntrega || saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirmar Data"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
