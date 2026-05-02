import { useEffect, useState, useMemo } from "react";
import { useParams, Link } from "react-router-dom";
import { getSupabaseClient } from "@/lib/supabase";
import { db, LojaConfig, Produto, PedidoItem } from "@/lib/db";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShoppingCart, Plus, Minus, Trash2, ChevronRight, Package,
  MapPin, Phone, User, MessageSquare, CheckCircle2, Loader2,
  ArrowLeft, ExternalLink, Clock, AlertCircle, X, Download,
  Truck, Store
} from "lucide-react";
import { maskPhone } from "@/lib/format";
import CardapioProduto from "@/components/CardapioProduto";
import CheckoutDelivery, { CheckoutData } from "@/components/CheckoutDelivery";
import { Star, Zap, Flame, Info } from "lucide-react";

interface CartItem extends PedidoItem {}

function formatBRL(v: number) {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function LojaPublica() {
  const { slug } = useParams<{ slug: string }>();
  const [lojaConfig, setLojaConfig] = useState<LojaConfig | null>(null);
  const [branding, setBranding] = useState<{ brandColor?: string; companyLogo?: string; companyName?: string } | null>(null);
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  // Cart
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);

  // Customization modal
  const [customizeProduto, setCustomizeProduto] = useState<Produto | null>(null);

  // Steps
  const [step, setStep] = useState<"loja" | "checkout" | "sucesso">("loja");
  const [submitting, setSubmitting] = useState(false);
  const [numeroPedido, setNumeroPedido] = useState("");

  // PWA install
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [showInstallBanner, setShowInstallBanner] = useState(false);

  // Category
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  useEffect(() => {
    loadLoja();
    // PWA install prompt
    const handler = (e: any) => { e.preventDefault(); setInstallPrompt(e); setShowInstallBanner(true); };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, [slug]);

  async function loadLoja() {
    setLoading(true);
    try {
      let cfgData = null;
      let usedSupabase = false;

      const supabase = await getSupabaseClient();
      if (supabase) {
        try {
          const { data } = await supabase
            .from("loja_config")
            .select("*")
            .eq("slug", slug)
            .eq("ativa", true)
            .single();
          if (data) { cfgData = data; usedSupabase = true; }
        } catch (e) {
          console.error("Erro ao buscar no supabase", e);
        }
      }

      if (!cfgData) {
        const cfg = await db.lojaConfig.get("loja");
        if (cfg && cfg.slug === slug && cfg.ativa) cfgData = cfg;
      }

      if (!cfgData) { setNotFound(true); setLoading(false); return; }

      setLojaConfig(cfgData as LojaConfig);

      if (usedSupabase && cfgData.user_id) {
        const { data: brandData } = await supabase!
          .from("config").select("brandColor, companyLogo, companyName").eq("user_id", cfgData.user_id).single();
        if (brandData) setBranding(brandData);
      } else {
        const localCfg = await db.config.get("settings");
        if (localCfg) setBranding({ brandColor: localCfg.brandColor, companyLogo: localCfg.companyLogo, companyName: localCfg.companyName });
      }

      if (cfgData.produtosExibidos?.length > 0) {
        if (usedSupabase) {
          const { data: prods } = await supabase!
            .from("produtos")
            .select("id, nome, precoVendaSugerido, descricao, imagemUrlLoja, categoria, tipoCardapio, tamanhos, maxSabores, gruposAdicionais, isDestaque, precoPromocional, isCombo, comboItens")
            .in("id", cfgData.produtosExibidos);
          setProdutos((prods || []) as Produto[]);
        } else {
          const prods = await db.produtos.where("id").anyOf(cfgData.produtosExibidos).toArray();
          setProdutos(prods);
        }
      }
    } catch (e) {
      setNotFound(true);
    } finally {
      setLoading(false);
    }
  }

  const primaryColor = branding?.brandColor || "#10b981";
  const secondaryColor = primaryColor + "15";

  // Horário de funcionamento (Avançado)
  const isOpen = useMemo(() => {
    if (!lojaConfig) return true;
    
    const now = new Date();
    const todayStr = now.toISOString().split("T")[0];
    
    // Verifica Feriado
    if (lojaConfig.feriados?.includes(todayStr)) return false;
    
    // Verifica Horários da Semana
    if (lojaConfig.horariosSemana) {
      const day = now.getDay(); // 0=domingo, 1=segunda...
      const configDia = lojaConfig.horariosSemana[day];
      if (configDia && !configDia.aberto) return false;
      if (configDia) {
        const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
        return hhmm >= configDia.inicio && hhmm <= configDia.fim;
      }
    }

    // Fallback para horário legado
    if (!lojaConfig.horarioAbertura || !lojaConfig.horarioFechamento) return true;
    const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    return hhmm >= lojaConfig.horarioAbertura && hhmm <= lojaConfig.horarioFechamento;
  }, [lojaConfig]);

  function addToCart(item: CartItem) {
    // For customized items, always add as new entry
    if (item.personalizacao) {
      setCart(prev => [...prev, item]);
    } else {
      const existing = cart.find(c => c.produtoId === item.produtoId && !c.personalizacao);
      if (existing) {
        setCart(cart.map(c =>
          c.produtoId === item.produtoId && !c.personalizacao
            ? { ...c, quantidade: c.quantidade + item.quantidade, subtotal: (c.quantidade + item.quantidade) * c.precoUnitario }
            : c
        ));
      } else {
        setCart([...cart, item]);
      }
    }
    toast.success(`${item.nomeProduto} adicionado!`);
    setCustomizeProduto(null);
  }

  function handleProductClick(produto: Produto) {
    const tipo = produto.tipoCardapio || "simples";
    if (tipo === "simples" && !produto.gruposAdicionais?.length && !produto.tamanhos?.length) {
      // Add directly
      if (!produto.id || !produto.precoVendaSugerido) return;
      addToCart({
        produtoId: produto.id,
        nomeProduto: produto.nome,
        precoUnitario: produto.precoVendaSugerido,
        quantidade: 1,
        subtotal: produto.precoVendaSugerido,
      });
    } else {
      setCustomizeProduto(produto);
    }
  }

  function removeFromCart(index: number) {
    setCart(prev => prev.filter((_, i) => i !== index));
  }

  function updateCartQty(index: number, delta: number) {
    setCart(prev => prev.map((item, i) => {
      if (i !== index) return item;
      const newQty = item.quantidade + delta;
      if (newQty <= 0) return item;
      return { ...item, quantidade: newQty, subtotal: newQty * item.precoUnitario };
    }));
  }

  const cartTotal = cart.reduce((s, c) => s + c.subtotal, 0);
  const cartCount = cart.reduce((s, c) => s + c.quantidade, 0);

  async function handleCheckout(data: CheckoutData) {
    if (cart.length === 0) return toast.error("Carrinho vazio");
    setSubmitting(true);
    try {
      const total = await db.pedidos.count();
      const numero = `PED-${String(total + 1).padStart(4, "0")}`;
      const totalComTaxa = cartTotal + data.taxaEntrega;
      
      const pedido = {
        numero,
        status: "novo" as const,
        nomeCliente: data.nome,
        telefoneCliente: data.telefone,
        modoRecebimento: data.modoRecebimento,
        ruaEntrega: data.rua,
        numeroEntrega: data.numero,
        bairroEntrega: data.bairro,
        cepEntrega: data.cep,
        observacoes: data.observacoes,
        formaPagamento: data.formaPagamento,
        trocoPara: data.trocoPara,
        taxaEntrega: data.taxaEntrega,
        itens: cart,
        total: totalComTaxa,
        dataPedido: Date.now(),
        lojaAdminId: lojaConfig?.id,
        synced: 0,
      };

      await db.pedidos.add(pedido);

      const supabase = await getSupabaseClient();
      if (supabase) {
        const { id: _id, synced: _s, ...rest } = pedido as any;
        await supabase.from("pedidos").insert(rest);
      }

      setNumeroPedido(numero);
      setStep("sucesso");
    } catch (e: any) {
      toast.error("Erro ao enviar pedido. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  }

  const handleInstall = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === "accepted") { setInstallPrompt(null); setShowInstallBanner(false); }
  };

  // ─── Loading ─────────────────────────────────────────────────────────────────
  if (loading) return (
    <div className="min-h-screen bg-white flex items-center justify-center">
      <Loader2 className="h-10 w-10 animate-spin" style={{ color: primaryColor }} />
    </div>
  );

  if (notFound) return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-4 p-6 text-center">
      <Package className="h-16 w-16 text-slate-300" />
      <h1 className="text-2xl font-bold text-slate-700">Loja não encontrada</h1>
      <p className="text-slate-500">Verifique o link recebido ou entre em contato com o vendedor.</p>
    </div>
  );

  if ((!lojaConfig?.aceitandoPedidos || !isOpen) && step !== "sucesso") return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-4 p-6 text-center">
      <div className="w-20 h-20 bg-slate-200 rounded-full flex items-center justify-center mb-2">
        <Clock className="h-10 w-10 text-slate-400" />
      </div>
      <h1 className="text-2xl font-bold text-slate-700">{lojaConfig?.nomeLoja}</h1>
      {!lojaConfig?.aceitandoPedidos ? (
        <p className="text-slate-500 font-medium">No momento não estamos aceitando novos pedidos.<br />Volte em breve!</p>
      ) : (
        <div className="space-y-1">
          <p className="text-slate-500 font-medium">Estamos fora do horário de atendimento.</p>
          <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">
            Horário: {lojaConfig?.horarioAbertura} às {lojaConfig?.horarioFechamento}
          </p>
        </div>
      )}
      {lojaConfig?.whatsappContato && (
        <a href={`https://wa.me/${lojaConfig.whatsappContato.replace(/\D/g, "")}`}
          target="_blank" rel="noopener noreferrer"
          className="mt-4 inline-flex items-center gap-2 text-white px-6 py-3 rounded-2xl font-bold shadow-lg shadow-primary/20 hover:scale-105 transition-all"
          style={{ backgroundColor: primaryColor }}>
          Falar no WhatsApp
        </a>
      )}
    </div>
  );

  // ─── Sucesso ─────────────────────────────────────────────────────────────────
  if (step === "sucesso") return (
    <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
      className="min-h-screen bg-white flex flex-col items-center justify-center gap-6 p-6 text-center">
      <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", bounce: 0.5, delay: 0.2 }}
        className="w-24 h-24 rounded-full flex items-center justify-center shadow-inner"
        style={{ backgroundColor: secondaryColor }}>
        <CheckCircle2 className="h-12 w-12" style={{ color: primaryColor }} />
      </motion.div>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
        <h1 className="text-3xl font-black text-slate-900 mb-2">Pedido enviado! 🎉</h1>
        <p className="text-slate-600 text-lg">Seu número de pedido é</p>
        <div className="mt-3 text-5xl font-black tracking-tighter" style={{ color: primaryColor }}>{numeroPedido}</div>
      </motion.div>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }} className="text-slate-500 text-sm max-w-sm">
        Acompanhe o status em tempo real pelo link abaixo.
      </motion.p>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8 }} className="flex flex-col sm:flex-row gap-4 mt-4 w-full max-w-sm">
        <Link to={`/pedido/${numeroPedido}`}
          className="flex-1 inline-flex items-center justify-center gap-2 text-white px-6 py-4 rounded-2xl font-bold transition-all shadow-lg hover:scale-[1.02]"
          style={{ backgroundColor: primaryColor }}>
          Acompanhar <ExternalLink className="h-4 w-4" />
        </Link>
        {lojaConfig?.whatsappContato && (
          <a href={`https://wa.me/${lojaConfig.whatsappContato.replace(/\D/g, "")}?text=Olá! Meu pedido é ${numeroPedido}`}
            target="_blank" rel="noopener noreferrer"
            className="flex-1 inline-flex items-center justify-center gap-2 bg-green-500 text-white px-6 py-4 rounded-2xl font-bold hover:bg-green-600 transition-all shadow-lg hover:scale-[1.02]">
            WhatsApp <MessageSquare className="h-4 w-4" />
          </a>
        )}
      </motion.div>
    </motion.div>
  );

  // ─── Checkout ────────────────────────────────────────────────────────────────
  if (step === "checkout") return (
    <CheckoutDelivery
      cart={cart}
      cartTotal={cartTotal}
      lojaConfig={lojaConfig!}
      branding={branding}
      onBack={() => setStep("loja")}
      onSubmit={handleCheckout}
      submitting={submitting}
    />
  );

  // ─── Catálogo ────────────────────────────────────────────────────────────────
  const categories = Array.from(new Set(produtos.map(p => p.categoria).filter(Boolean)));
  const filteredProducts = selectedCategory
    ? produtos.filter(p => p.categoria === selectedCategory)
    : produtos;

  return (
    <div className="min-h-screen pb-32 transition-colors duration-500" style={{ backgroundColor: lojaConfig?.corFundo || "#FDFDFD" }}>
      
      {/* Banner PWA Install */}
      <AnimatePresence>
        {showInstallBanner && (
          <motion.div
            initial={{ y: -60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -60, opacity: 0 }}
            className="sticky top-0 z-50 flex items-center justify-between px-4 py-3 text-white"
            style={{ backgroundColor: primaryColor }}
          >
            <div className="flex items-center gap-3">
              <Download className="h-5 w-5" />
              <p className="text-xs font-bold">Adicione à sua tela inicial para acesso rápido!</p>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={handleInstall}
                className="px-3 py-1.5 bg-white/20 rounded-lg text-xs font-black uppercase tracking-wider hover:bg-white/30 transition-all">
                Instalar
              </button>
              <button onClick={() => setShowInstallBanner(false)} className="p-1 hover:bg-white/20 rounded-lg">
                <X className="h-4 w-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Fechado */}
      {!isOpen && (
        <div className="px-4 py-3 bg-red-500 text-white text-center">
          <p className="text-xs font-black uppercase tracking-wider">
            🕐 Estamos fechados · Horário: {lojaConfig?.horarioAbertura} às {lojaConfig?.horarioFechamento}
          </p>
        </div>
      )}

      {/* Hero Header */}
      <div className="relative h-52 sm:h-72 bg-slate-900 overflow-hidden">
        <div className="absolute inset-0 opacity-40 bg-gradient-to-t from-black via-transparent to-transparent z-10" />
        <div className="absolute inset-0 bg-center bg-cover scale-105 blur-[1px] transition-all duration-700"
          style={{ backgroundImage: `url('${lojaConfig?.heroImage || "https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&q=80&w=2070"}')` }}
        />
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center text-white p-6">
          {branding?.companyLogo ? (
            <motion.img initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }}
              src={branding.companyLogo} className="h-16 w-auto mb-3 drop-shadow-2xl bg-white rounded-2xl p-2 object-contain" alt="Logo" />
          ) : (
            <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }}
              className="h-16 w-16 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center mb-3 border border-white/30">
              <Package className="h-8 w-8" />
            </motion.div>
          )}
          <motion.h1 initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}
            className="text-3xl font-black tracking-tighter text-center">
            {lojaConfig?.nomeLoja}
          </motion.h1>
          {lojaConfig?.mensagemBoasVindas && (
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}
              className="text-sm font-medium opacity-80 mt-1 max-w-md text-center">
              {lojaConfig.mensagemBoasVindas}
            </motion.p>
          )}
          {/* Badges: delivery/retirada + horário */}
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }}
            className="flex gap-2 mt-3">
            {(lojaConfig?.modoEntrega === "delivery" || lojaConfig?.modoEntrega === "ambos") && (
              <span className="px-3 py-1 bg-white/20 backdrop-blur-sm rounded-full text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                <Truck className="h-3 w-3" /> Delivery
              </span>
            )}
            {(lojaConfig?.modoEntrega === "retirada" || lojaConfig?.modoEntrega === "ambos") && (
              <span className="px-3 py-1 bg-white/20 backdrop-blur-sm rounded-full text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                <Store className="h-3 w-3" /> Retirada
              </span>
            )}
            {lojaConfig?.tempoMedioPreparoMin && (
              <span className="px-3 py-1 bg-white/20 backdrop-blur-sm rounded-full text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                <Clock className="h-3 w-3" /> ~{lojaConfig.tempoMedioPreparoMin}min
              </span>
            )}
          </motion.div>
        </div>
      </div>

      {/* Categories */}
      {categories.length > 0 && (
        <div className="sticky top-0 z-30 bg-white/90 backdrop-blur-xl border-b border-slate-100 overflow-x-auto no-scrollbar">
          <div className="max-w-4xl mx-auto px-4 py-3 flex gap-2">
            <button onClick={() => setSelectedCategory(null)}
              className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all whitespace-nowrap ${
                selectedCategory === null ? "text-white shadow-lg" : "bg-slate-100 text-slate-500 hover:bg-slate-200"
              }`}
              style={selectedCategory === null ? { backgroundColor: primaryColor } : {}}>
              Todos
            </button>
            {categories.map(cat => (
              <button key={cat} onClick={() => setSelectedCategory(cat!)}
                className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all whitespace-nowrap ${
                  selectedCategory === cat ? "text-white shadow-lg" : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                }`}
                style={selectedCategory === cat ? { backgroundColor: primaryColor } : {}}>
                {cat}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Product Grid */}
      <div className="max-w-5xl mx-auto p-4">
      {/* Highlights Section */}
      {produtos.some(p => p.isDestaque) && !selectedCategory && (
        <div className="max-w-5xl mx-auto px-4 py-8">
           <div className="flex items-center gap-2 mb-6">
              <div className="h-8 w-8 bg-orange-100 rounded-full flex items-center justify-center text-orange-600">
                <Flame className="h-5 w-5 animate-pulse" />
              </div>
              <h2 className="text-xl font-black text-slate-900 tracking-tight uppercase italic">Mais Pedidos 🔥</h2>
           </div>
           <div className="flex gap-4 overflow-x-auto pb-4 no-scrollbar">
              {produtos.filter(p => p.isDestaque).map(p => (
                <motion.div 
                  key={p.id} 
                  whileTap={{ scale: 0.95 }}
                  onClick={() => handleProductClick(p)}
                  className="min-w-[280px] bg-white rounded-3xl border border-orange-100 shadow-xl shadow-orange-900/5 overflow-hidden flex flex-col cursor-pointer group"
                >
                   <div className="relative h-40">
                      <img src={p.imagemUrlLoja || "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&q=80&w=1000"} 
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" alt={p.nome} />
                      <div className="absolute top-2 left-2 px-3 py-1 bg-orange-600 text-white text-[9px] font-black rounded-full uppercase tracking-widest shadow-lg">DESTAQUE</div>
                      {p.precoPromocional && (
                        <div className="absolute top-2 right-2 px-3 py-1 bg-red-600 text-white text-[9px] font-black rounded-full uppercase tracking-widest shadow-lg">OFERTA</div>
                      )}
                   </div>
                   <div className="p-4 bg-gradient-to-b from-orange-50/50 to-white">
                      <h3 className="font-black text-slate-900 leading-tight">{p.nome}</h3>
                      <p className="text-[10px] text-slate-500 mt-1 line-clamp-1 italic">{p.descricao}</p>
                      <div className="mt-3 flex items-center justify-between">
                         <div className="flex flex-col">
                            {p.precoPromocional ? (
                              <>
                                <span className="text-[10px] text-slate-400 line-through font-bold">{formatBRL(p.precoVendaSugerido || 0)}</span>
                                <span className="text-lg font-black text-orange-600 tracking-tighter">{formatBRL(p.precoPromocional)}</span>
                              </>
                            ) : (
                              <span className="text-lg font-black text-slate-900 tracking-tighter">{formatBRL(p.precoVendaSugerido || 0)}</span>
                            )}
                         </div>
                         <div className="h-10 w-10 bg-orange-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-orange-200">
                            <Plus className="h-5 w-5" />
                         </div>
                      </div>
                   </div>
                </motion.div>
              ))}
           </div>
        </div>
      )}
      </div>

      {/* Product Grid */}
      <div className="max-w-5xl mx-auto p-4">
        <div className="flex items-center gap-2 mb-6">
           <div className="h-8 w-8 bg-primary/10 rounded-full flex items-center justify-center text-primary">
             <Zap className="h-5 w-5" />
           </div>
           <h2 className="text-xl font-black text-slate-900 tracking-tight uppercase">Cardápio Completo</h2>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="text-center py-20 text-slate-400">
            <Package className="h-16 w-16 mx-auto mb-4 opacity-20" />
            <p className="font-bold text-xl">Ops! Nada por aqui.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <AnimatePresence mode="popLayout">
              {filteredProducts.map((produto, idx) => {
                const inCart = cart.filter(c => c.produtoId === produto.id);
                const qtyInCart = inCart.reduce((s, c) => s + c.quantidade, 0);
                const hasCustomization = produto.tipoCardapio === "pizza" || produto.tipoCardapio === "montavel" || produto.gruposAdicionais?.length || produto.tamanhos?.length;

                return (
                  <motion.div key={produto.id} layout
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ delay: idx * 0.02 }}
                    className="group bg-white rounded-[2rem] border border-slate-100 overflow-hidden shadow-sm hover:shadow-2xl transition-all duration-500 flex flex-col"
                  >
                    <div className="relative h-44 sm:h-52 overflow-hidden cursor-pointer" onClick={() => handleProductClick(produto)}>
                      <img 
                        src={produto.imagemUrlLoja || "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&q=80&w=1000"} 
                        alt={produto.nome} 
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" 
                      />
                      
                      {/* Overlay Gradiente */}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-60" />

                      {/* Badges de Canto */}
                      <div className="absolute top-3 right-3 flex flex-col gap-2 items-end">
                        {produto.isCombo && (
                          <span className="px-3 py-1 bg-yellow-400 text-yellow-900 text-[10px] font-black uppercase rounded-full shadow-lg flex items-center gap-1">
                            <Layers className="h-3 w-3" /> COMBO
                          </span>
                        )}
                        {produto.precoPromocional && (
                          <span className="px-3 py-1 bg-red-600 text-white text-[10px] font-black uppercase rounded-full shadow-lg">PROMOÇÃO</span>
                        )}
                      </div>

                      {hasCustomization && (
                        <div className="absolute bottom-3 left-3 flex items-center gap-1.5 px-3 py-1.5 bg-white/90 backdrop-blur rounded-2xl shadow-lg border border-white/50">
                          <span className="text-[10px] font-black uppercase tracking-widest text-slate-900">
                             {produto.tipoCardapio === "pizza" ? "🍕 Monte sua Pizza" : "✨ Customize"}
                          </span>
                        </div>
                      )}

                      {qtyInCart > 0 && (
                        <div className="absolute top-3 left-3 w-10 h-10 rounded-2xl text-white text-xs font-black flex items-center justify-center shadow-xl animate-bounce"
                          style={{ backgroundColor: primaryColor }}>
                          {qtyInCart}
                        </div>
                      )}
                    </div>

                    <div className="p-5 flex-1 flex flex-col">
                      <div className="flex-1">
                        <h3 className="font-black text-slate-900 text-lg leading-tight group-hover:text-primary transition-colors">{produto.nome}</h3>
                        {produto.descricao && (
                          <p className="text-xs text-slate-400 mt-2 line-clamp-2 leading-relaxed">{produto.descricao}</p>
                        )}
                        
                        {produto.isCombo && produto.comboItens && (
                          <div className="mt-3 flex flex-wrap gap-1">
                             {produto.comboItens.map((ci, i) => {
                               const pItem = produtos.find(p => p.id === ci.produtoId);
                               return (
                                 <span key={i} className="text-[9px] bg-slate-50 border border-slate-100 text-slate-500 px-2 py-0.5 rounded-full font-bold">
                                   {ci.quantidade}x {pItem?.nome || "Item"}
                                 </span>
                               );
                             })}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between mt-6">
                        <div className="flex flex-col">
                           {produto.precoPromocional ? (
                             <div className="flex flex-col">
                               <span className="text-xs text-slate-400 line-through font-bold">{formatBRL(produto.precoVendaSugerido || 0)}</span>
                               <span className="text-2xl font-black tracking-tighter text-red-600">{formatBRL(produto.precoPromocional)}</span>
                             </div>
                           ) : (
                             <span className="text-2xl font-black tracking-tighter text-slate-900">
                               {produto.tamanhos?.length
                                 ? `${formatBRL(Math.min(...produto.tamanhos.map(t => t.preco)))}`
                                 : produto.precoVendaSugerido ? formatBRL(produto.precoVendaSugerido) : "---"}
                             </span>
                           )}
                        </div>

                        <button
                          onClick={() => handleProductClick(produto)}
                          disabled={!isOpen}
                          className="h-12 w-12 flex items-center justify-center rounded-[1.25rem] text-white transition-all shadow-xl shadow-primary/20 active:scale-90 hover:scale-105 disabled:opacity-40 disabled:grayscale"
                          style={{ backgroundColor: primaryColor }}>
                          <Plus className="h-6 w-6" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Footer */}
      <footer className="max-w-5xl mx-auto px-6 py-8 border-t border-slate-100 text-center">
        <p className="text-xs text-slate-400">
          {lojaConfig?.nomeLoja} · Feito com 💚 <a href="https://www.precifica.dev.br" target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors font-bold">Precifica</a>
        </p>
      </footer>

      {/* Customization Modal */}
      <AnimatePresence>
        {customizeProduto && (
          <CardapioProduto
            produto={customizeProduto}
            primaryColor={primaryColor}
            onAdd={addToCart}
            onClose={() => setCustomizeProduto(null)}
          />
        )}
      </AnimatePresence>

      {/* Cart Bottom Bar */}
      <AnimatePresence>
        {cartCount > 0 && !customizeProduto && (
          <motion.div
            initial={{ opacity: 0, y: 100 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 100 }}
            className="fixed bottom-0 inset-x-0 p-4 z-40 safe-area-bottom"
          >
            <button
              onClick={() => isOpen ? setStep("checkout") : toast.error("Estamos fechados no momento")}
              className="w-full max-w-lg mx-auto text-white py-4 px-6 rounded-2xl font-black text-base shadow-2xl flex items-center justify-between transition-all active:scale-95 hover:scale-[1.01]"
              style={{ backgroundColor: primaryColor, boxShadow: `0 15px 40px ${primaryColor}50` }}
            >
              <div className="flex items-center gap-3">
                <span className="bg-white/20 text-xs font-black w-7 h-7 rounded-full flex items-center justify-center">
                  {cartCount}
                </span>
                Ver Pedido
              </div>
              <div className="flex items-center gap-2">
                <span className="tracking-tighter">{formatBRL(cartTotal)}</span>
                <ChevronRight className="h-5 w-5" />
              </div>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
