import { useNavigate, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { seedDatabase } from "@/lib/seedData";
import { motion, AnimatePresence, useScroll, useTransform, useSpring } from "framer-motion";
import { 
  CheckCircle2, 
  ArrowRight, 
  BarChart3, 
  Package, 
  Factory, 
  ShieldCheck, 
  Zap, 
  MessageCircle,
  ExternalLink,
  MousePointer2,
  Sparkles,
  TrendingUp,
  Target,
  TrendingDown,
  ClipboardCheck
} from "lucide-react";

export default function Landing() {
  const navigate = useNavigate();
  const { scrollYProgress } = useScroll();
  const scale = useTransform(scrollYProgress, [0, 0.2], [1, 1.05]);
  const opacity = useTransform(scrollYProgress, [0, 0.2], [1, 0.8]);

  const handleStartTrial = () => {
    navigate("/cadastrar");
  };

  const handleLogin = () => {
    navigate("/login");
  };

  const handleDemo = async () => {
    try {
      toast.loading("Iniciando demonstração...", { id: "demo-loading" });
      
      // 1. Set global demo flag
      localStorage.setItem("precifica_demo_active", "true");
      
      // 2. Mock a user session (Master access)
      const demoUser = {
        id: "demo_visitor",
        name: "Visitante Demonstrativo",
        email: "demo@precifica.pro",
        role: "master"
      };
      localStorage.setItem("precifica_user", JSON.stringify(demoUser));

      // 3. Trigger reload and seed
      // We don't seed here because the 'db' instance in this window is still 
      // pointing to the production database name (cached at module load).
      // By redirecting, the new window will re-evaluate db.ts, see the flag,
      // use the 'demo_db' name, and then handle the seeding via URL parameter.
      window.location.href = "/dashboard?seed=true";
    } catch (error) {
      console.error("Erro ao iniciar demo:", error);
      toast.error("Ocorreu um erro ao preparar a demonstração.");
      localStorage.removeItem("precifica_demo_active");
      localStorage.removeItem("precifica_user");
    }
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: { 
      opacity: 1,
      transition: { staggerChildren: 0.15 }
    }
  } as const;

  const itemVariants = {
    hidden: { y: 30, opacity: 0 },
    visible: { 
      y: 0, 
      opacity: 1,
      transition: { type: "spring", damping: 20, stiffness: 100 }
    }
  } as const;

  const features = [
    {
      title: "Custo Real & Lucro Exato",
      description: "Saiba centavo por centavo o custo de suas receitas considerando insumos, mão de obra e rendimento.",
      icon: BarChart3,
      color: "from-blue-500 to-indigo-600",
      accent: "bg-blue-500/10"
    },
    {
      title: "Estoque Inteligente",
      description: "Baixa automática no estoque ao registrar produção. Ganhe tempo e evite faltas inesperadas.",
      icon: Package,
      color: "from-emerald-500 to-teal-600",
      accent: "bg-emerald-500/10"
    },
    {
      title: "Rastreio de Produção",
      description: "Histórico detalhado de tudo que foi produzido, com cálculo automático de CMVs e perdas.",
      icon: Factory,
      color: "from-orange-500 to-amber-600",
      accent: "bg-orange-500/10"
    },
    {
      title: "Auditoria & Segurança",
      description: "Seus dados blindados com sincronização em nuvem. Controle total de quem acessa o quê.",
      icon: ShieldCheck,
      color: "from-violet-500 to-purple-600",
      accent: "bg-violet-500/10"
    }
  ];

  const plans = [
    {
      id: "basico",
      name: "Básico",
      price: "49,90",
      description: "Para quem está começando.",
      features: ["Produtos e Vendas", "Clientes", "Dashboard Essencial", "Suporte Comum"],
      btnText: "Iniciar Teste",
      popular: false,
    },
    {
      id: "intermediario",
      name: "Intermediário",
      price: "99,90",
      description: "O controle que sua produção merece.",
      features: ["Tudo do Básico", "Gestão de Insumos", "Controle de Produção", "Gestão de Despesas", "Suporte Prioritário"],
      btnText: "Mudar de Nível",
      popular: true,
    },
    {
      id: "empresarial",
      name: "Empresarial",
      price: "199,90",
      description: "Para operações de alto desempenho.",
      features: ["Tudo do Intermediário", "Usuários Ilimitados", "Múltiplas Filiais", "Auditoria Antifurto", "Suporte VIP 24h"],
      btnText: "Falar com Consultor",
      popular: false,
    }
  ];

  return (
    <div className="min-h-screen bg-white font-inter selection:bg-primary/20 overflow-x-hidden">
      {/* Scroll Progress Bar */}
      <motion.div 
        className="fixed top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-primary to-emerald-500 z-[100] origin-left" 
        style={{ scaleX: scrollYProgress }}
      />

      {/* Navbar with Glass Effect */}
      <motion.nav 
        initial={{ y: -100 }}
        animate={{ y: 0 }}
        className="fixed top-0 w-full z-50 bg-white/60 backdrop-blur-2xl border-b border-primary/5"
      >
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <motion.div 
            whileHover={{ scale: 1.02 }}
            className="flex items-center gap-2 cursor-pointer group"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          >
            <img src="/logo.png" alt="Precifica" className="h-9 w-auto" />
          </motion.div>


          <div className="hidden lg:flex items-center gap-10 text-sm font-bold text-muted-foreground">
            <a href="#funcionalidades" className="hover:text-primary transition-all relative group">
               Funcionalidades
               <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-primary transition-all group-hover:w-full" />
            </a>
            <a href="#precos" className="hover:text-primary transition-all relative group">
               Preços
               <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-primary transition-all group-hover:w-full" />
            </a>
            <button 
              onClick={() => window.open("https://wa.me/5511991327253?text=Olá! Gostaria de falar com o suporte do Precifica.", "_blank")}
              className="hover:text-primary transition-all flex items-center gap-2 group"
            >
              Suporte <MessageCircle className="h-4 w-4 opacity-0 group-hover:opacity-100 transition-opacity" />
            </button>
          </div>

          <div className="flex items-center gap-4">
            <Button variant="ghost" className="font-bold text-foreground" onClick={handleLogin}>
              Entrar
            </Button>
            <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
              <Button className="font-black shadow-xl shadow-primary/20 rounded-2xl h-12 px-8" onClick={handleStartTrial}>
                Criar Conta
              </Button>
            </motion.div>
          </div>
        </div>
      </motion.nav>

      {/* Modern Hero Section */}
      <section className="relative pt-48 pb-32 overflow-hidden flex flex-col items-center">
        {/* State-of-the-art Mesh Background */}
        <div className="absolute inset-0 -z-10">
           <div className="absolute top-0 left-1/4 w-[800px] h-[800px] bg-primary/10 rounded-full blur-[120px] mix-blend-multiply opacity-70 animate-pulse" />
           <div className="absolute bottom-0 right-1/4 w-[600px] h-[600px] bg-emerald-400/5 rounded-full blur-[100px] mix-blend-multiply opacity-50" />
           <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-[0.03] brightness-0 contrast-100" />
           <div className="absolute inset-0 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] [background-size:40px_40px] opacity-20" />
        </div>
        
        <div className="max-w-7xl mx-auto px-6">
          {/* Section 1: Centered Headline */}
          <div className="text-center mb-20 lg:mb-24">
            <motion.div 
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-50 border border-emerald-100 text-emerald-600 text-[10px] font-black uppercase tracking-widest mb-8 shadow-sm"
            >
              <Sparkles className="h-3 w-3 fill-current" /> 10 dias de experiência grátis
            </motion.div>

            <motion.h1 
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, type: "spring" }}
              className="text-4xl md:text-7xl lg:text-8xl font-black tracking-tight text-slate-900 leading-[1] mb-8"
            >
              Assuma o controle total <br className="hidden md:block" />
              <span className="bg-gradient-to-r from-primary via-emerald-500 to-teal-400 bg-clip-text text-transparent">do lucro da sua empresa</span>
            </motion.h1>

            <motion.p 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, duration: 0.8 }}
              className="text-xl md:text-2xl text-slate-500 max-w-4xl mx-auto font-medium leading-relaxed"
            >
              O Precifica é o braço direito do pequeno e médio empreendedor, eliminando a "bagunça" financeira e trazendo clareza real sobre lucros e impostos.
            </motion.p>
          </div>

          {/* Section 2: Split-Screen Content (Solutions & Preview) */}
          <div className="grid grid-cols-1 lg:grid-cols-[1.1fr,1fr] gap-16 lg:gap-24 items-center mb-12">
            
            {/* Left Col: The Proof (Dashboard Preview) */}
            <motion.div 
               initial={{ opacity: 0, x: -50 }}
               whileInView={{ opacity: 1, x: 0 }}
               viewport={{ once: true }}
               className="order-2 lg:order-1 relative"
            >
              <div className="relative group perspective-2000">
                 <motion.div 
                   whileHover={{ rotateX: 1, rotateY: -1, scale: 1.01 }}
                   className="relative bg-white p-2.5 rounded-[3rem] shadow-[0_50px_100px_-20px_rgba(0,0,0,0.15)] border border-slate-100 overflow-hidden transition-all duration-1000"
                 >
                    <img 
                      src="/dashboard-preview.png" 
                      alt="Precifica Pro Platform" 
                      className="w-full h-auto rounded-[2.2rem] transition-all duration-1000 group-hover:scale-[1.02]"
                      onError={(e) => e.currentTarget.src = "https://images.unsplash.com/photo-1460925895917-afdab827c52f?q=80&w=2426&auto=format&fit=crop"}
                    />
                    <div className="absolute inset-0 rounded-[2.2rem] shadow-[inset_0_0_80px_rgba(255,255,255,0.4)] pointer-events-none" />
                 </motion.div>

                 <motion.div 
                   initial={{ x: -20, opacity: 0 }}
                   whileInView={{ x: 0, opacity: 1 }}
                   className="absolute left-[-5%] top-1/2 -translate-y-1/2 bg-white/95 backdrop-blur-3xl p-6 rounded-3xl shadow-2xl border border-white/50 hidden xl:flex items-center gap-4 z-40 scale-[0.8] origin-right"
                 >
                   <div className="h-14 w-14 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center shrink-0 shadow-inner">
                      <TrendingUp className="h-7 w-7" />
                   </div>
                   <div className="text-left whitespace-nowrap px-2">
                      <p className="text-xs font-black uppercase text-slate-400 tracking-widest">Crescimento</p>
                      <p className="text-2xl font-black text-slate-900 tracking-tight">+28.4%</p>
                   </div>
                 </motion.div>
              </div>
            </motion.div>

            {/* Right Col: The Value (Solutions & CTAs) */}
            <div className="order-1 lg:order-2 text-left">
              {/* Solutions List */}
              <div className="space-y-6 mb-12">
                {[
                  { icon: TrendingDown, text: "Pare de trabalhar de graça: precifique com segurança e garanta sua margem de lucro real.", color: "text-red-500", bg: "bg-red-50" },
                  { icon: Target, text: "Dinheiro no bolso: saiba exatamente quanto você ganha em cada venda, sem surpresas.", color: "text-primary", bg: "bg-primary/10" },
                  { icon: ClipboardCheck, text: "Fim da dor de cabeça com impostos: organize suas vendas e facilite sua declaração anual.", color: "text-blue-500", bg: "bg-blue-50" },
                  { icon: Zap, text: "Gestão profissional: automatize estoque e produção para focar no crescimento da sua empresa.", color: "text-amber-500", bg: "bg-amber-50" }
                ].map((item, idx) => (
                  <motion.div 
                    key={idx}
                    initial={{ opacity: 0, x: 20 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.1 * idx }}
                    className="flex items-center gap-4 group"
                  >
                    <div className={`h-12 w-12 ${item.bg} ${item.color} rounded-2xl flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform shadow-sm`}>
                       <item.icon className="h-6 w-6" />
                    </div>
                    <p className="text-slate-600 font-bold text-base md:text-lg leading-snug">{item.text}</p>
                  </motion.div>
                ))}
              </div>

              <motion.div 
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="flex flex-col sm:flex-row items-center gap-4"
              >
                <Button size="lg" className="w-full sm:w-auto h-16 px-10 text-lg font-black rounded-2xl shadow-xl shadow-primary/20 group relative overflow-hidden" onClick={handleStartTrial}>
                  <span className="relative z-10 flex items-center gap-2">
                     Teste Grátis Agora <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
                  </span>
                </Button>
                <Button size="lg" variant="outline" className="w-full sm:w-auto h-16 px-10 text-lg font-bold rounded-2xl border-2 bg-white/50 backdrop-blur hover:bg-slate-50 transition-all group" onClick={handleDemo}>
                  Ver Demonstração <MousePointer2 className="ml-2 h-4 w-4 text-primary opacity-0 group-hover:opacity-100 transition-all" />
                </Button>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Header Section - Dark Theme Alternation */}
      <section id="funcionalidades" className="py-24 bg-slate-900 overflow-hidden relative">
        <div className="absolute inset-0 opacity-20 [background-image:radial-gradient(#ffffff22_1px,transparent_1px)] [background-size:20px_20px]" />
        <div className="max-w-7xl mx-auto px-6 relative z-10">
          <div className="flex flex-col md:flex-row items-end justify-between gap-10 mb-24">
             <div className="max-w-2xl">
               <motion.h2 
                 initial={{ opacity: 0, x: -20 }}
                 whileInView={{ opacity: 1, x: 0 }}
                 className="text-4xl md:text-6xl font-black text-white leading-tight mb-6"
               >
                 Tecnologia para quem <br /> <span className="text-primary italic">leva o negócio a sério.</span>
               </motion.h2>
               <p className="text-slate-400 text-lg">Saia do "achismo" e tome decisões baseadas em dados reais de produção e vendas.</p>
             </div>
             <motion.div 
               whileHover={{ scale: 1.05 }}
               className="h-24 w-24 bg-primary/20 backdrop-blur-xl rounded-3xl flex items-center justify-center border border-white/10"
             >
                <Zap className="h-12 w-12 text-primary fill-primary/30" />
             </motion.div>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            {features.map((feature, i) => (
              <motion.div 
                key={i}
                initial={{ opacity: 0, y: 40 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
                whileHover={{ y: -8, transition: { duration: 0.2 } }}
                className="bg-white/5 backdrop-blur-md border border-white/10 p-10 rounded-[3rem] group relative overflow-hidden"
              >
                <div className={`absolute -right-8 -top-8 w-32 h-32 bg-gradient-to-br ${feature.color} opacity-0 group-hover:opacity-5 transition-opacity duration-500 rounded-full blur-2xl`} />
                
                <div className={`w-16 h-16 rounded-2xl ${feature.accent} flex items-center justify-center mb-10 text-primary transition-all group-hover:scale-110 group-hover:shadow-[0_0_20px_rgba(20,184,166,0.2)]`}>
                  <feature.icon className="h-8 w-8" />
                </div>
                
                <h3 className="text-2xl font-black text-white mb-4 tracking-tight">{feature.title}</h3>
                <p className="text-slate-400 leading-relaxed">{feature.description}</p>
                
                <div className="mt-10 h-1 w-0 bg-primary group-hover:w-full transition-all duration-700 rounded-full" />
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Section with Interactive Cards */}
      <section id="precos" className="py-40 bg-zinc-50 relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-6 text-center">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            className="mb-24"
          >
            <h2 className="text-5xl md:text-7xl font-black tracking-tighter mb-6">Investimento que se <br /> <span className="text-primary italic">paga em 30 dias.</span></h2>
            <p className="text-slate-500 text-lg max-w-xl mx-auto">Escolha o plano ideal para o tamanho da sua operação e escale sem limites.</p>
          </motion.div>
          
          <div className="grid lg:grid-cols-3 gap-10 items-stretch">
            {plans.map((plan, i) => (
              <motion.div 
                key={i}
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                whileHover={{ y: -12 }}
                className={`flex flex-col p-12 rounded-[4rem] transition-all bg-white relative ${
                  plan.popular 
                    ? "border-4 border-primary shadow-[0_50px_100px_-30px_rgba(20,184,166,0.3)] z-10" 
                    : "border border-slate-100 shadow-xl"
                }`}
              >
                {plan.popular && (
                  <div className="absolute -top-6 left-1/2 -translate-x-1/2 bg-primary text-white px-8 py-2.5 rounded-full text-xs font-black uppercase tracking-[0.2em] shadow-xl shadow-primary/40 flex items-center gap-2">
                    <Sparkles className="h-3.5 w-3.5" /> RECOMENDADO
                  </div>
                )}
                
                <h3 className="text-4xl font-black mb-2 tracking-tight">{plan.name}</h3>
                <p className="text-slate-400 mb-10 font-bold">{plan.description}</p>
                
                <div className="flex items-baseline gap-2 mb-12">
                  <span className="text-slate-400 text-xl font-bold">R$</span>
                  <span className="text-7xl font-black tracking-tighter text-slate-900">{plan.price}</span>
                  <span className="text-slate-400 text-lg font-bold">/mês</span>
                </div>

                <div className="space-y-6 mb-16 text-left">
                  {plan.features.map((f, j) => (
                    <div key={j} className="flex items-center gap-4 text-slate-600 font-bold">
                       <div className="h-6 w-6 rounded-full bg-emerald-50 flex items-center justify-center shrink-0">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                       </div>
                       {f}
                    </div>
                  ))}
                </div>

                <motion.div whileTap={{ scale: 0.95 }} className="mt-auto">
                  <Button 
                    className={`w-full h-16 rounded-3xl text-xl font-black shadow-lg transition-all ${
                      plan.popular ? "bg-primary hover:bg-emerald-600 shadow-primary/20" : "bg-slate-900 hover:bg-slate-800"
                    }`} 
                    onClick={handleStartTrial}
                  >
                    {plan.btnText}
                  </Button>
                </motion.div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Floating CTA with Advanced Gradient */}
      <section className="py-44 bg-primary relative overflow-hidden mx-6 lg:mx-20 rounded-[5rem] mb-20 shadow-2xl shadow-primary/40">
        <div className="absolute inset-0 bg-gradient-to-br from-primary via-emerald-600 to-teal-500 opacity-90" />
        <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-white opacity-10 rounded-full blur-[120px] -translate-y-1/2 translate-x-1/3" />
        
        <div className="max-w-4xl mx-auto px-6 text-center relative z-10">
          <motion.h2 
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            className="text-5xl md:text-7xl font-black text-white mb-16 leading-tight tracking-tighter"
          >
            Sua empresa merece <br /> <span className="italic opacity-80 underline decoration-white/20">precisão de verdade.</span>
          </motion.h2>
          <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
            <Button size="lg" className="h-24 px-16 text-2xl font-black rounded-[2.5rem] bg-white text-primary hover:bg-slate-50 shadow-2xl transition-all" onClick={handleStartTrial}>
              Experimentar de Graça
            </Button>
          </motion.div>
        </div>
      </section>

      {/* Designer Footer */}
      <footer className="pt-32 pb-16 bg-white">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-16 mb-24">
             <div className="col-span-1 lg:col-span-1">
                <div className="flex items-center gap-3 mb-8">
                   <img src="/logo.png" alt="Precifica" className="h-10 w-auto" />
                   <span className="font-black text-2xl tracking-tighter text-foreground">Precifica</span>
                </div>
                <p className="text-slate-400 font-medium leading-relaxed mb-10">Simplificando a vida do pequeno e médio produtor com tecnologia de ponta para gestão financeira.</p>
                <div className="flex gap-4">
                   <div className="h-10 w-10 bg-slate-50 flex items-center justify-center rounded-xl hover:bg-primary/10 transition-colors cursor-pointer"><MessageCircle className="h-5 w-5 text-slate-400" /></div>
                   <div className="h-10 w-10 bg-slate-50 flex items-center justify-center rounded-xl hover:bg-primary/10 transition-colors cursor-pointer"><TrendingUp className="h-5 w-5 text-slate-400" /></div>
                </div>
             </div>
             
             <div className="space-y-6">
                <p className="text-slate-900 font-black text-xs uppercase tracking-[0.2em]">Navegação</p>
                <ul className="space-y-4 text-slate-500 font-bold text-sm">
                   <li><a href="#funcionalidades" className="hover:text-primary transition-colors">Funcionalidades</a></li>
                   <li><a href="#precos" className="hover:text-primary transition-colors">Planos & Preços</a></li>
                   <li><button onClick={handleLogin} className="hover:text-primary transition-colors">Acessar Sistema</button></li>
                </ul>
             </div>

             <div className="space-y-6">
                <p className="text-slate-900 font-black text-xs uppercase tracking-[0.2em]">Legal</p>
                <ul className="space-y-4 text-slate-500 font-bold text-sm">
                   <li><Link to="/termos" className="hover:text-primary transition-colors">Termos de Uso</Link></li>
                   <li><Link to="/privacidade" className="hover:text-primary transition-colors">Política de Privacidade</Link></li>
                </ul>
             </div>

             <div className="space-y-6">
                <p className="text-slate-900 font-black text-xs uppercase tracking-[0.2em]">Siga-nos</p>
                <a 
                  href="https://wa.me/5511991327253" 
                  className="p-6 bg-slate-50 rounded-3xl block hover:bg-slate-100 transition-colors group"
                >
                   <p className="text-xs font-black text-primary mb-1 uppercase tracking-widest">Dúvidas?</p>
                   <p className="text-slate-700 font-black text-lg group-hover:text-primary transition-colors">Fale no WhatsApp Master</p>
                </a>
             </div>
          </div>
          
          <div className="pt-16 border-t border-slate-100 flex flex-col md:flex-row items-center justify-between gap-6">
             <p className="text-slate-400 text-sm font-medium">© 2026 <a href="https://www.praticadigital.dev.br" target="_blank" rel="noopener noreferrer" className="hover:text-primary font-bold transition-colors">Prática Digital</a>. Todos os direitos reservados.</p>
             <div className="flex gap-4">
                <ShieldCheck className="h-8 w-8 text-slate-200" />
                <Zap className="h-8 w-8 text-slate-200" />
             </div>
          </div>
        </div>
      </footer>

      {/* Premium Dynamic FAB */}
      <AnimatePresence>
        <motion.button 
          initial={{ scale: 0, rotate: -45, y: 100 }}
          animate={{ scale: 1, rotate: 0, y: 0 }}
          whileHover={{ scale: 1.1, y: -5 }}
          whileTap={{ scale: 0.9 }}
          onClick={() => window.open("https://wa.me/5511991327253", "_blank")}
          className="fixed bottom-10 right-10 w-20 h-20 bg-[#25D366] text-white rounded-[2rem] flex items-center justify-center shadow-[0_25px_60px_-10px_rgba(37,211,102,0.6)] z-[100] group overflow-hidden"
        >
          <motion.div
            animate={{ scale: [1, 1.1, 1] }}
            transition={{ duration: 2, repeat: Infinity }}
          >
            <MessageCircle className="h-10 w-10 fill-current" />
          </motion.div>
          <span className="absolute right-24 bg-slate-900 text-white px-8 py-3.5 rounded-2xl text-xs font-black shadow-2xl opacity-0 group-hover:opacity-100 transition-all duration-300 whitespace-nowrap pointer-events-none tracking-widest uppercase border border-white/10">
             Falar com Master Master
          </span>
          <motion.div 
            animate={{ x: ["-100%", "200%"] }}
            transition={{ duration: 1.5, repeat: Infinity, delay: 2 }}
            className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent -rotate-45"
          />
        </motion.button>
      </AnimatePresence>
    </div>
  );
}
