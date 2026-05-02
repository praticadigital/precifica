import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { db, MODULOS_DISPONIVEIS } from "@/lib/db";
import { getSupabaseClient } from "@/lib/supabase";
import { motion, useScroll, useTransform } from "framer-motion";
import { 
  CheckCircle2, 
  ArrowRight, 
  BarChart3, 
  Package, 
  Factory, 
  ShieldCheck, 
  Zap, 
  MessageCircle,
  MousePointer2,
  Sparkles,
  TrendingUp,
  Target,
  TrendingDown,
  ClipboardCheck,
  Truck
} from "lucide-react";

// Default plan values (fallback if Admin Master hasn't configured)
const DEFAULT_PLANS = {
  basico:       { nome: "Básico",        valor: 49.90,  modulos: ["dashboard", "produtos", "vendas", "clientes"] },
  intermediario:{ nome: "Intermediário", valor: 99.90,  modulos: ["dashboard", "insumos", "produtos", "producao", "vendas", "despesas", "recebimentos", "avarias", "clientes", "usuarios"] },
  empresarial:  { nome: "Empresarial",   valor: 199.90, modulos: MODULOS_DISPONIVEIS.map(m => m.id) },
};

export default function Landing() {
  const navigate = useNavigate();
  const [isScrolled, setIsScrolled] = useState(false);
  const { scrollYProgress } = useScroll();
  const [planPrices, setPlanPrices] = useState(DEFAULT_PLANS);

  // Load plan prices from Admin Master config (stored in local IndexedDB or Supabase)
  useEffect(() => {
    const loadPrices = async () => {
      try {
        // 1. Mostrar dados locais imediatamente (rápido)
        const cfg = await db.configSistema.get("config");
        if (cfg?.planos) {
          setPlanPrices({
            basico:        { nome: cfg.planos.basico.nome,        valor: cfg.planos.basico.valor,        modulos: cfg.planos.basico.modulos || DEFAULT_PLANS.basico.modulos },
            intermediario: { nome: cfg.planos.intermediario.nome, valor: cfg.planos.intermediario.valor, modulos: cfg.planos.intermediario.modulos || DEFAULT_PLANS.intermediario.modulos },
            empresarial:   { nome: cfg.planos.empresarial.nome,   valor: cfg.planos.empresarial.valor,   modulos: cfg.planos.empresarial.modulos || DEFAULT_PLANS.empresarial.modulos },
          });
        }

        // 2. Buscar versão do Supabase em background se estiver online
        if (navigator.onLine) {
          const supabase = await getSupabaseClient();
          if (supabase) {
            const { data, error } = await supabase
              .from("config_sistema")
              .select("planos")
              .eq("id", "config")
              .maybeSingle();

            if (data?.planos) {
              setPlanPrices({
                basico:        { nome: data.planos.basico.nome,        valor: data.planos.basico.valor,        modulos: data.planos.basico.modulos || DEFAULT_PLANS.basico.modulos },
                intermediario: { nome: data.planos.intermediario.nome, valor: data.planos.intermediario.valor, modulos: data.planos.intermediario.modulos || DEFAULT_PLANS.intermediario.modulos },
                empresarial:   { nome: data.planos.empresarial.nome,   valor: data.planos.empresarial.valor,   modulos: data.planos.empresarial.modulos || DEFAULT_PLANS.empresarial.modulos },
              });
              await db.configSistema.put({ id: "config", planos: data.planos, synced: 1 });
            }
          }
        }
      } catch (e) {
        console.error("Erro ao carregar preços:", e);
      }
    };
    
    // Pequeno delay para priorizar a renderização inicial do DOM
    const timer = setTimeout(loadPrices, 500);
    return () => clearTimeout(timer);
  }, []);

  // Helper to format price as "99,90"
  const formatPrice = (v: number) =>
    v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(".", ",");

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleStartTrial = (planId?: string) => {
    navigate(`/cadastrar${planId ? `?plano=${planId}` : ""}`);
  };

  const handleLogin = () => {
    navigate("/login");
  };

  const handleDemo = async () => {
    try {
      toast.loading("Iniciando demonstração...", { id: "demo-loading" });
      localStorage.setItem("precifica_demo_active", "true");
      const demoUser = {
        id: "demo_visitor",
        name: "Visitante Demonstrativo",
        email: "demo@precifica.pro",
        role: "admin",
        isDemo: true,
        plano: "empresarial",
        modulos_acesso: [
          ...MODULOS_DISPONIVEIS.map(m => m.id),
          ...MODULOS_DISPONIVEIS.flatMap(m => m.subModulos?.map(s => s.id) || []),
          "dash_geral", "dash_vendas", "dash_operacoes", "dash_estoque",
          "insumos_cadastro", "insumos_precos", "insumos_estoque", "insumos_compras",
          "produtos_proprios", "produtos_revenda", "produtos_precos", "produtos_catalogo",
          "producao", "materiais", "catalogo", "perdas", "lancamento", "estoque", "historico", "gestao",
          "pedidos_gestao", "pedidos_loja", "pedidos_cupom",
          "entrega_hub", "entrega_gestao", "entrega_configs",
          "despesas_lancamento", "despesas_historico", "despesas_categorias", "despesas_DRE",
          "recebimentos", "avarias", "qualidade", "clientes", "usuarios", "ajustes"
        ]
      };
      localStorage.setItem("precifica_user", JSON.stringify(demoUser));
      window.location.href = "/dashboard?seed=true";
    } catch (error) {
      console.error("Erro ao iniciar demo:", error);
      toast.error("Ocorreu um erro ao preparar a demonstração.");
      localStorage.removeItem("precifica_demo_active");
      localStorage.removeItem("precifica_user");
    }
  };

  const features = [
    {
      title: "Custo Real & Lucro Exato",
      description: "Saiba centavo por centavo o custo de suas receitas considerando insumos, mão de obra e rendimento.",
      icon: BarChart3,
      color: "from-blue-500 to-indigo-600",
      accent: "bg-blue-50"
    },
    {
      title: "Estoque Inteligente",
      description: "Baixa automática no estoque ao registrar produção. Ganhe tempo e evite faltas inesperadas.",
      icon: Package,
      color: "from-emerald-500 to-teal-600",
      accent: "bg-emerald-50"
    },
    {
      title: "Rastreio de Produção",
      description: "Histórico detalhado de tudo que foi produzido, com cálculo automático de CMVs e perdas.",
      icon: Factory,
      color: "from-orange-500 to-amber-600",
      accent: "bg-orange-50"
    },
    {
      title: "Logística e Entregas",
      description: "Gerencie rotas de entrega, acompanhe o motoboy em tempo real e estime tempos de conclusão.",
      icon: Truck,
      color: "from-blue-400 to-cyan-600",
      accent: "bg-blue-50"
    },
    {
      title: "Auditoria & Segurança",
      description: "Seus dados blindados com sincronização em nuvem. Controle total de quem acessa o quê.",
      icon: ShieldCheck,
      color: "from-violet-500 to-purple-600",
      accent: "bg-violet-50"
    }
  ];

  const plans = [
    {
      id: "basico",
      name: planPrices.basico.nome,
      price: formatPrice(planPrices.basico.valor),
      description: "Para quem está começando.",
      features: MODULOS_DISPONIVEIS.filter(m => planPrices.basico.modulos.includes(m.id)).map(m => m.label),
      btnText: "Fazer Teste",
      popular: false,
    },
    {
      id: "intermediario",
      name: planPrices.intermediario.nome,
      price: formatPrice(planPrices.intermediario.valor),
      description: "O controle que sua produção merece.",
      features: MODULOS_DISPONIVEIS.filter(m => planPrices.intermediario.modulos.includes(m.id)).map(m => m.label),
      btnText: "Fazer Teste",
      popular: true,
    },
    {
      id: "empresarial",
      name: planPrices.empresarial.nome,
      price: formatPrice(planPrices.empresarial.valor),
      description: "Para operações de alto desempenho.",
      features: MODULOS_DISPONIVEIS.filter(m => planPrices.empresarial.modulos.includes(m.id)).map(m => m.label),
      btnText: "Fazer Teste",
      popular: false,
    }
  ];

  return (
    <div className="min-h-screen bg-[#f8fafc] font-inter selection:bg-emerald-100 overflow-x-hidden relative text-slate-900">
      {/* Crystal Atmospheric Background */}
      <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
        <div className="absolute inset-0 bg-gradient-to-b from-white via-slate-50 to-slate-100" />
        {/* Blurs reduzidos no mobile para melhor performance */}
        <div className="absolute top-0 right-0 w-[50vw] h-[50vh] bg-emerald-100/40 rounded-full blur-[80px] md:blur-[120px] -translate-y-1/2 translate-x-1/4" />
        <div className="absolute bottom-0 left-0 w-[60vw] h-[60vh] bg-teal-100/30 rounded-full blur-[100px] md:blur-[150px] translate-y-1/3 -translate-x-1/4" />
        
        {/* Subtle Pattern */}
        <div className="absolute inset-0 bg-[radial-gradient(#e2e8f0_1px,transparent_1px)] [background-size:32px_32px] opacity-[0.4]" />
      </div>

      {/* Scroll Progress Bar */}
      <motion.div 
        className="fixed top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-600 to-teal-500 z-[100] origin-left" 
        style={{ scaleX: scrollYProgress }}
      />

      {/* Navbar */}
      <motion.nav 
        initial={{ y: -100 }}
        animate={{ y: 0 }}
        className={`fixed top-0 w-full z-50 transition-all duration-300 ${
          isScrolled 
            ? "bg-white/70 backdrop-blur-md border-b border-slate-200 py-3 shadow-sm" 
            : "bg-transparent py-6"
        }`}
      >
        <div className="max-w-7xl mx-auto px-6 flex items-center justify-between">
          <motion.div 
            whileHover={{ scale: 1.02 }}
            className="flex items-center gap-2 cursor-pointer"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          >
            <img 
              src="/logo.png" 
              alt="Precifica" 
              className="h-8 md:h-9 w-auto" 
              fetchPriority="high"
              loading="eager" 
            />
          </motion.div>



          <div className="hidden lg:flex items-center gap-10 text-sm font-semibold text-slate-600">
            <a href="#funcionalidades" className="hover:text-emerald-600 transition-colors">Funcionalidades</a>
            <a href="#precos" className="hover:text-emerald-600 transition-colors">Preços</a>
            <button 
              onClick={() => window.open("https://wa.me/5511991327253", "_blank")}
              className="hover:text-emerald-600 transition-colors flex items-center gap-2"
            >
              Suporte <MessageCircle className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-4">
            <Button variant="ghost" className="font-semibold text-slate-600 hover:text-emerald-600" onClick={handleLogin}>
              Entrar
            </Button>
            <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
              <Button className="font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-lg shadow-emerald-200" onClick={handleStartTrial}>
                Criar Conta
              </Button>
            </motion.div>
          </div>
        </div>
      </motion.nav>

      {/* Hero Section */}
      <section className="relative pt-40 pb-20 flex flex-col items-center">
        <div className="max-w-7xl mx-auto px-6 relative z-10 text-center">
          <div className="text-center mb-16">
            <motion.div 
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              whileHover={{ scale: 1.05 }}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 text-xs font-bold uppercase tracking-wider mb-8 shadow-[0_0_15px_rgba(16,185,129,0.3)] hover:shadow-[0_0_25px_rgba(16,185,129,0.5)] transition-shadow"
            >
              <motion.div animate={{ rotate: [0, 15, -15, 0] }} transition={{ repeat: Infinity, duration: 2 }}>
                <Sparkles className="h-3.5 w-3.5 text-emerald-500" /> 
              </motion.div>
              10 dias grátis para testar
            </motion.div>

            <motion.h1 
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-4xl md:text-6xl lg:text-7xl font-extrabold tracking-tight text-slate-900 leading-[1.1] mb-8"
            >
              Assuma o controle total <br className="hidden md:block" />
              <span className="italic bg-clip-text text-transparent bg-gradient-to-r from-emerald-600 via-teal-400 to-emerald-600 inline-block">
                do lucro da sua empresa.
              </span>
            </motion.h1>

            <motion.p 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="text-lg md:text-xl text-slate-600 max-w-3xl mx-auto font-medium"
            >
              A plataforma definitiva para pequenos e médios produtores que buscam clareza financeira, gestão de estoque e precificação estratégica.
            </motion.p>

            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
              className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4"
            >
              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                <Button size="lg" className="w-full sm:w-auto h-14 px-8 text-lg font-bold rounded-2xl bg-emerald-600 hover:bg-emerald-700 shadow-xl shadow-emerald-200" onClick={handleStartTrial}>
                  Começar Agora
                </Button>
              </motion.div>
              <motion.button 
                whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                className="text-slate-600 hover:text-emerald-600 font-bold text-lg flex items-center gap-2 transition-colors px-6 h-14"
                onClick={handleDemo}
              >
                Ver demonstração <ArrowRight className="h-5 w-5" />
              </motion.button>
            </motion.div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[1.1fr,1fr] gap-12 lg:gap-20 items-center">
            {/* Dashboard Preview */}
            <motion.div 
               initial={{ opacity: 0, y: 40 }}
               animate={{ opacity: 1, y: 0 }}
               transition={{ duration: 0.8, ease: "easeOut" }}
               className="relative"
            >
              <div className="relative group p-2 bg-white rounded-[2.5rem] shadow-2xl border border-slate-200 overflow-hidden hover:shadow-[0_20px_50px_rgba(16,185,129,0.3)] transition-shadow duration-700">
                <img 
                  src="/dashboard-preview.png" 
                  alt="Dashboard Precifica" 
                  className="w-full h-auto rounded-[2rem] shadow-inner"
                  loading="lazy"
                  decoding="async"
                  onError={(e) => e.currentTarget.src = "https://images.unsplash.com/photo-1460925895917-afdab827c52f?q=80&w=2426&auto=format&fit=crop"}
                />
              </div>
              
              {/* Floating Stat Card */}
              <motion.div 
                initial={{ y: 20, opacity: 0 }}
                whileInView={{ y: 0, opacity: 1 }}
                className="absolute -right-6 -bottom-6 bg-white p-5 rounded-2xl shadow-xl border border-slate-100 hidden md:flex items-center gap-4"
              >
                <div className="h-12 w-12 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center">
                  <TrendingUp className="h-6 w-6" />
                </div>
                <div className="text-left">
                  <p className="text-xs font-bold text-slate-400 uppercase">Margem de Lucro</p>
                  <p className="text-xl font-bold text-slate-900">+32%</p>
                </div>
              </motion.div>
            </motion.div>

            {/* Value Props */}
            <div className="text-left space-y-8">
              <div className="space-y-5">
                {[
                  { icon: TrendingDown, text: "Pare de trabalhar de graça: precifique com segurança e garanta sua margem de lucro real.", color: "text-rose-500", bg: "bg-rose-50" },
                  { icon: Target, text: "Dinheiro no bolso: saiba exatamente quanto você ganha em cada venda, sem surpresas.", color: "text-emerald-600", bg: "bg-emerald-50" },
                  { icon: ClipboardCheck, text: "Fim da dor de cabeça com impostos: organize suas vendas e facilite sua declaração anual.", color: "text-teal-600", bg: "bg-teal-50" },
                  { icon: Zap, text: "Gestão profissional: automatize estoque e produção para focar no crescimento da sua empresa.", color: "text-amber-600", bg: "bg-amber-50" }
                ].map((item, idx) => (
                  <motion.div 
                    key={idx}
                    initial={{ opacity: 0, x: 20 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.1 * idx }}
                    whileHover={{ scale: 1.03, x: -5 }}
                    className="flex items-center gap-4 group p-3 -mx-3 rounded-2xl hover:bg-white hover:shadow-lg hover:shadow-slate-200/50 transition-all cursor-pointer border border-transparent hover:border-slate-100"
                  >
                    <div className={`h-12 w-12 ${item.bg} ${item.color} rounded-2xl flex items-center justify-center shrink-0 group-hover:scale-110 group-hover:rotate-6 transition-all duration-300 shadow-sm`}>
                       <item.icon className="h-6 w-6" />
                    </div>
                    <p className="text-slate-700 font-semibold text-base md:text-lg leading-snug">{item.text}</p>
                  </motion.div>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-4 pt-4">
                <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                  <Button size="lg" className="w-full sm:w-auto h-16 px-10 text-lg font-bold rounded-2xl bg-emerald-600 hover:bg-emerald-700 shadow-xl shadow-emerald-200 group" onClick={handleStartTrial}>
                    Testar Grátis <ArrowRight className="ml-2 h-5 w-5 transition-transform group-hover:translate-x-1" />
                  </Button>
                </motion.div>
                <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                  <Button size="lg" variant="outline" className="w-full sm:w-auto h-16 px-10 text-lg font-bold rounded-2xl border-2 border-slate-200 bg-white hover:bg-slate-50 group" onClick={handleDemo}>
                    Ver Demonstração <MousePointer2 className="ml-2 h-4 w-4 text-emerald-600" />
                  </Button>
                </motion.div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="funcionalidades" className="py-24 bg-white/50 backdrop-blur-sm border-y border-slate-100">
        <div className="max-w-7xl mx-auto px-6">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-20"
          >
            <h2 className="text-3xl md:text-5xl font-bold text-slate-900 mb-6">Tudo o que você precisa <br /> para <span className="text-emerald-600">profissionalizar sua gestão.</span></h2>
            <p className="text-slate-600 text-lg max-w-2xl mx-auto">Funcionalidades pensadas para quem produz e quer crescer com pé no chão.</p>
          </motion.div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            {features.map((feature, i) => (
              <motion.div 
                key={i}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-50px" }}
                transition={{ delay: i * 0.1 }}
                whileHover={{ y: -8 }}
                className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-xl shadow-slate-200/50 group"
              >
                <div className={`w-14 h-14 rounded-2xl ${feature.accent} flex items-center justify-center mb-6 text-emerald-600 group-hover:scale-110 transition-transform`}>
                  <feature.icon className="h-7 w-7" />
                </div>
                <h3 className="text-xl font-bold text-slate-900 mb-3">{feature.title}</h3>
                <p className="text-slate-600 font-medium leading-relaxed text-sm">{feature.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="precos" className="py-24">
        <div className="max-w-7xl mx-auto px-6 text-center">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="mb-16"
          >
            <h2 className="text-3xl md:text-5xl font-bold text-slate-900 mb-4">Escolha seu Plano</h2>
            <p className="text-slate-600 text-lg">Transparência total, sem taxas escondidas.</p>
          </motion.div>
          
          <div className="grid lg:grid-cols-3 gap-8 items-stretch max-w-6xl mx-auto">
            {plans.map((plan, i) => (
              <motion.div 
                key={i}
                initial={{ opacity: 0, y: 40 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-50px" }}
                transition={{ delay: i * 0.15, duration: 0.5 }}
                whileHover={{ y: -10 }}
                className={`flex flex-col p-10 rounded-[2.5rem] transition-all relative ${
                  plan.popular 
                    ? "bg-white border-2 border-emerald-600 shadow-2xl z-10 lg:scale-105" 
                    : "bg-white/70 border border-slate-200 shadow-xl"
                }`}
              >
                {plan.popular && (
                  <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-emerald-600 text-white px-5 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest">
                    Mais Escolhido
                  </div>
                )}
                
                <h3 className="text-2xl font-bold mb-1 text-slate-900">{plan.name}</h3>
                <p className="text-slate-500 mb-8 text-sm font-semibold">{plan.description}</p>
                
                <div className="flex items-baseline gap-1 mb-10 justify-center">
                  <span className="text-slate-400 text-lg font-bold">R$</span>
                  <span className="text-6xl font-black text-slate-900 tracking-tighter">{plan.price}</span>
                  <span className="text-slate-400 text-sm font-bold">/mês</span>
                </div>

                <div className="space-y-4 mb-10 text-left">
                  {plan.features.map((f, j) => (
                    <div key={j} className="flex items-center gap-3 text-slate-600 font-semibold text-sm">
                       <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                       {f}
                    </div>
                  ))}
                </div>

                <Button 
                  className={`mt-auto h-14 rounded-xl text-lg font-bold transition-all ${
                    plan.popular ? "bg-emerald-600 hover:bg-emerald-700 shadow-emerald-200 shadow-lg" : "bg-slate-900 hover:bg-slate-800"
                  }`} 
                  onClick={() => handleStartTrial(plan.id)}
                >
                  {plan.btnText}
                </Button>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-6">
        <div className="max-w-6xl mx-auto">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95, y: 40 }}
            whileInView={{ opacity: 1, scale: 1, y: 0 }}
            viewport={{ once: true, margin: "-50px" }}
            transition={{ duration: 0.6 }}
            className="relative bg-gradient-to-br from-emerald-600 to-teal-700 rounded-[3rem] p-12 md:p-20 text-center overflow-hidden shadow-2xl shadow-emerald-300"
          >
            {/* Background Effects */}
            <div className="absolute top-0 right-0 w-96 h-96 bg-white/10 rounded-full blur-[80px] -translate-y-1/2 translate-x-1/2" />
            
            <div className="relative z-10">
              <h2 className="text-3xl md:text-5xl font-bold text-white mb-8">Pronto para transformar sua empresa?</h2>
              <p className="text-emerald-100 text-lg md:text-xl mb-12 max-w-2xl mx-auto font-medium">Experimente o Precifica gratuitamente por 10 dias e veja a diferença no seu dia a dia.</p>
              
              <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
                <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                  <Button size="lg" className="w-full sm:w-auto h-16 px-12 text-lg font-bold rounded-2xl bg-white text-emerald-600 hover:bg-emerald-50 shadow-xl" onClick={handleStartTrial}>
                    Criar Minha Conta Grátis
                  </Button>
                </motion.div>
                <motion.button 
                  whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                  className="text-white hover:text-emerald-100 font-bold text-lg flex items-center gap-2 transition-colors"
                  onClick={handleDemo}
                >
                  Ver demo sem cadastro <ArrowRight className="h-5 w-5" />
                </motion.button>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="pt-20 pb-10 border-t border-slate-200">
        <motion.div 
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="max-w-7xl mx-auto px-6"
        >
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-12 mb-16">
             <div className="space-y-6">
                <img src="/logo.png" alt="Precifica" className="h-8 w-auto" />
                <p className="text-slate-500 font-medium text-sm leading-relaxed">Gestão inteligente para produtores que valorizam cada centavo de lucro.</p>
             </div>
             
             <div className="space-y-6">
                <p className="text-slate-900 font-bold text-sm uppercase tracking-wider">Navegação</p>
                <ul className="space-y-3 text-slate-500 font-semibold text-sm">
                   <li><a href="#funcionalidades" className="hover:text-emerald-600 transition-colors">Funcionalidades</a></li>
                   <li><a href="#precos" className="hover:text-emerald-600 transition-colors">Planos & Preços</a></li>
                   <li><button onClick={handleLogin} className="hover:text-emerald-600">Acessar Sistema</button></li>
                </ul>
             </div>

             <div className="space-y-6">
                <p className="text-slate-900 font-bold text-sm uppercase tracking-wider">Legal</p>
                <ul className="space-y-3 text-slate-500 font-semibold text-sm">
                   <li><Link to="/termos" className="hover:text-emerald-600">Termos de Uso</Link></li>
                   <li><Link to="/privacidade" className="hover:text-emerald-600">Privacidade</Link></li>
                </ul>
             </div>

             <div className="space-y-6">
                <p className="text-slate-900 font-bold text-sm uppercase tracking-wider">Contato</p>
                <a href="https://wa.me/5511991327253" className="text-emerald-600 font-bold text-lg hover:underline block">WhatsApp Suporte</a>
             </div>
          </div>
          
          <div className="pt-8 border-t border-slate-100 flex flex-col md:flex-row items-center justify-between gap-4">
             <p className="text-slate-400 text-xs font-semibold">© 2026 <a href="https://praticadigital.dev.br" target="_blank" rel="noopener noreferrer" className="hover:text-emerald-600 transition-colors">Prática Digital</a>. Todos os direitos reservados.</p>
             <div className="flex gap-4 opacity-50 grayscale hover:grayscale-0 transition-all">
                <ShieldCheck className="h-6 w-6 text-slate-400" />
                <TrendingUp className="h-6 w-6 text-slate-400" />
             </div>
          </div>
        </motion.div>
      </footer>
    </div>
  );
}
