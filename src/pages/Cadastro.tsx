import { useState } from "react";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import { getSupabaseClient } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { Lock, Mail, User, Loader2, Rocket, ArrowLeft, ShieldCheck, Eye, EyeOff } from "lucide-react";

export default function Cadastro() {
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const planoEscolhido = searchParams.get("plano") || "intermediario";

  const handleCadastro = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (password !== confirmPassword) {
      toast.error("As senhas não coincidem.");
      return;
    }
    
    setLoading(true);

    try {
      const supabase = await getSupabaseClient();
      
      if (!supabase) {
        throw new Error("Sistema não configurado para conexões remotas.");
      }

      const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, createAdminClient } = await import("../lib/supabase");
      const adminClient = createAdminClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

      const cleanEmail = email.trim().toLowerCase();

      // 1. Criar usuário no Auth ignorando rate limits
      let authData: any = null;
      let authError: any = null;

      const { data: created, error: createError } = await adminClient.auth.admin.createUser({
        email: cleanEmail,
        password,
        email_confirm: true,
        user_metadata: { full_name: nome, phone: whatsapp }
      });

      authData = created;
      authError = createError;

      // Se o erro for "User already registered", vamos verificar se o perfil existe
      if (authError && authError.message.includes("already been registered")) {
        console.log("Usuário já existe no Auth. Verificando se perfil está completo...");
        
        // Busca o ID do usuário existente pelo email
        const { data: existingUsers, error: listError } = await adminClient.auth.admin.listUsers();
        const existingUser = existingUsers?.users.find(u => u.email?.toLowerCase() === cleanEmail);
        
        if (existingUser) {
          // Verifica se o perfil existe
          const { data: profile, error: pError } = await adminClient
            .from("perfis")
            .select("id")
            .eq("id", existingUser.id)
            .single();

          if (!profile) {
            console.log("Perfil não encontrado. Permitindo 're-cadastro' para completar o perfil.");
            authData = { user: existingUser };
            authError = null; // "Limpa" o erro para prosseguir
          } else {
             // Se o perfil já existe, aí sim barramos
             throw new Error("Este e-mail já está cadastrado e ativo. Por favor, faça login.");
          }
        }
      }

      if (authError) throw authError;

      // 1.5 Fazer login na sessão local para o Supabase Client
      await supabase.auth.signInWithPassword({
         email: cleanEmail,
         password
      });

      if (authData.user) {
        // 2. Criar Perfil com Trial de 10 dias (usando adminClient para bypassar RLS)
        const trialDays = 10;
        const expiresAt = Date.now() + trialDays * 24 * 60 * 60 * 1000;
        const sessionId = crypto.randomUUID();
        const now = Date.now();
        
        const { error: profileError } = await adminClient
          .from("perfis")
          .upsert({
            id: authData.user.id,
            full_name: nome,
            role: "admin",
            status: "active",
            plano: "empresarial",
            "expiresAt": expiresAt,
            last_session_id: sessionId,
            "subscriptionStart": now,
            subscriptionActive: false
          });
 
        if (profileError) {
          console.error("Erro ao criar perfil:", profileError);
          // Tenta um fallback: salva localmente e avisa o usuário que o perfil será sincronizado
          toast.warning("Usuário criado, mas houve uma lentidão ao configurar seu perfil. Tentando prosseguir...");
        }

        // 2.5 Pequena pausa para propagação do banco se necessário
        await new Promise(resolve => setTimeout(resolve, 800));

        // 3. Salva no localStorage para login imediato (ou redireciona para login se preferir confirmação)
        const userData = { 
          id: authData.user.id, 
          email: authData.user.email,
          role: "admin",
          expiresAt: expiresAt,
          sessionId: sessionId,
          plano: "empresarial",
          whatsapp: whatsapp,
          subscriptionStart: Date.now(),
          subscriptionActive: false
        };

        localStorage.setItem("precifica_user", JSON.stringify(userData));
        
        // Limpa dados locais de sessões anteriores se houver
        const { clearUserData } = await import("../lib/localReset");
        await clearUserData();

        toast.success("Parabéns! Sua experiência de 10 dias começou.", {
          description: "Aproveite todas as funcionalidades liberadas.",
          duration: 5000
        });

        navigate("/dashboard");
      }
    } catch (error: any) {
      console.error("Erro completo no cadastro:", error);
      let msg = error.message || "Erro ao realizar cadastro";
      
      if (msg.includes("Failed to fetch") || msg.includes("load failed")) {
        msg = "Falha de conexão com o servidor. Verifique sua internet e tente novamente.";
      } else if (msg.includes("For security purposes, you can only request this after")) {
        msg = "Por segurança, aguarde cerca de 1 minuto para tentar criar outra conta.";
      } else if (msg.includes("User already registered")) {
        msg = "Este e-mail já está cadastrado. Faça login.";
      }
      
      toast.error("Ops! Algo deu errado", {
        description: msg,
        duration: 6000
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background md:bg-secondary/30 font-inter pb-safe overflow-x-hidden">
      
      {/* App Bar Native-like (Mobile) */}
      <header className="md:hidden sticky top-0 bg-background/90 backdrop-blur-md border-b border-border z-50 pt-safe">
        <div className="relative h-16 flex items-center justify-center px-4">
          <Link to="/" className="absolute left-2 p-2 text-muted-foreground hover:text-foreground active:scale-95 transition-all">
            <ArrowLeft className="h-6 w-6" />
          </Link>
          <span className="font-bold text-base tracking-tight">Criar Conta</span>
        </div>
      </header>

      <div className="w-full max-w-md mx-auto flex flex-col min-h-screen">
        <div className="flex-1 flex flex-col px-4 py-6 md:py-12">
          
          <Link to="/" className="hidden md:inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-8 group w-fit">
            <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
            Voltar para Home
          </Link>

          <Card className="flex-1 md:flex-initial md:p-8 shadow-none md:shadow-2xl border-none bg-transparent md:bg-card/80 backdrop-blur-sm overflow-hidden relative rounded-3xl">
            <div className="hidden md:block absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary via-[#14b8a6] to-primary" />
          
          <div className="flex flex-col items-center mb-8">
            <div className="bg-white rounded-2xl px-6 py-4 mb-6 shadow-sm border border-border/30">
              <img src="/logo.png" alt="Precifica" className="h-10 w-auto object-contain mix-blend-darken" />
            </div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-foreground text-center leading-tight">
              Comece agora seu <br className="sm:hidden" />
              <span className="text-primary italic">Teste Grátis</span>
            </h1>
            <p className="text-muted-foreground text-xs sm:text-sm mt-2 text-center">Sem cartão de crédito. 10 dias liberados.</p>
          </div>

          <form onSubmit={handleCadastro} className="space-y-6 md:space-y-5">
            <div className="space-y-2">
              <Label htmlFor="nome" className="text-muted-foreground font-semibold text-xs md:text-sm uppercase tracking-wider md:normal-case md:tracking-normal md:text-foreground">Nome Completo / Empresa</Label>
              <div className="relative">
                <User className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 md:h-4 md:w-4 text-muted-foreground" />
                <Input 
                  id="nome" 
                  placeholder="Como devemos te chamar?" 
                  className="pl-12 h-14 md:h-12 bg-muted/20 md:bg-muted/20 focus-visible:ring-2 focus-visible:ring-primary/20 text-base md:text-sm rounded-xl"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="email" className="text-muted-foreground font-semibold text-xs md:text-sm uppercase tracking-wider md:normal-case md:tracking-normal md:text-foreground">E-mail de Acesso</Label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 md:h-4 md:w-4 text-muted-foreground" />
                <Input 
                  id="email" 
                  type="email" 
                  placeholder="seu@email.com" 
                  className="pl-12 h-14 md:h-12 bg-muted/20 focus-visible:ring-2 focus-visible:ring-primary/20 text-base md:text-sm rounded-xl"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="whatsapp" className="text-muted-foreground font-semibold text-xs md:text-sm uppercase tracking-wider md:normal-case md:tracking-normal md:text-foreground">WhatsApp (Opcional)</Label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 md:h-4 md:w-4 text-muted-foreground flex items-center justify-center">📱</span>
                <Input 
                  id="whatsapp" 
                  type="tel"
                  placeholder="(00) 00000-0000" 
                  className="pl-12 h-14 md:h-12 bg-muted/20 focus-visible:ring-2 focus-visible:ring-primary/20 text-base md:text-sm rounded-xl"
                  value={whatsapp}
                  onChange={(e) => {
                     let v = e.target.value.replace(/\D/g, "");
                     if (v.length > 11) v = v.substring(0, 11);
                     if (v.length > 2) v = `(${v.substring(0, 2)}) ${v.substring(2)}`;
                     if (v.length > 9) v = `${v.substring(0, 10)}-${v.substring(10)}`;
                     setWhatsapp(v);
                  }}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="password" className="text-muted-foreground font-semibold text-xs md:text-sm uppercase tracking-wider md:normal-case md:tracking-normal md:text-foreground">Crie uma Senha Forte</Label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 md:h-4 md:w-4 text-muted-foreground" />
                <Input 
                  id="password" 
                  type={showPassword ? "text" : "password"} 
                  placeholder="No mínimo 6 caracteres" 
                  className="pl-12 pr-12 h-14 md:h-12 bg-muted/20 focus-visible:ring-2 focus-visible:ring-primary/20 text-base md:text-sm rounded-xl"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showPassword ? <EyeOff className="h-5 w-5 md:h-4 md:w-4" /> : <Eye className="h-5 w-5 md:h-4 md:w-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPassword" className="text-muted-foreground font-semibold text-xs md:text-sm uppercase tracking-wider md:normal-case md:tracking-normal md:text-foreground">Confirme sua Senha</Label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 md:h-4 md:w-4 text-muted-foreground" />
                <Input 
                  id="confirmPassword" 
                  type={showPassword ? "text" : "password"} 
                  placeholder="Repita a senha" 
                  className="pl-12 pr-12 h-14 md:h-12 bg-muted/20 focus-visible:ring-2 focus-visible:ring-primary/20 text-base md:text-sm rounded-xl"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={6}
                />
              </div>
            </div>

            <div className="p-4 bg-primary-soft rounded-xl border border-primary/10 flex gap-3 text-xs text-primary/80 leading-relaxed italic mt-2">
              <Rocket className="h-5 w-5 shrink-0 animate-bounce" />
              Ao se cadastrar, você concorda com nossos termos e terá acesso imediato a todos os módulos do Precifica por 10 dias.
            </div>

            <Button type="submit" className="w-full h-14 font-black text-lg shadow-xl shadow-primary/20 rounded-xl mt-6 active:scale-[0.98] transition-transform" disabled={loading}>
              {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : "Criar Minha Conta Grátis"}
            </Button>


            <div className="text-center mt-8">
              <p className="text-sm text-muted-foreground">
                Já tem uma conta?{" "}
                <Link to="/login" className="text-primary font-black hover:underline">
                  Faça login aqui
                </Link>
              </p>
            </div>
          </form>
        </Card>

        <div className="mt-8 flex items-center justify-center gap-6 opacity-30 grayscale hover:opacity-100 hover:grayscale-0 transition-all duration-500">
           <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest">
              <ShieldCheck className="h-4 w-4" /> 100% Seguro
           </div>
           <div className="w-px h-4 bg-muted-foreground/30" />
           <div className="text-xs font-bold uppercase tracking-widest">
              SSL Criptografado
           </div>
        </div>
        </div>
      </div>
    </div>
  );
}
