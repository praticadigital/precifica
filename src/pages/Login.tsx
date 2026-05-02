import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";

import { getSupabaseClient } from "@/lib/supabase";
import { clearIfUserChanged } from "@/lib/localReset";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { Lock, Mail, Loader2, Calendar, CheckCircle2, ArrowLeft, Eye, EyeOff } from "lucide-react";

import { dateBR } from "@/lib/format";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // ─── Login Master Hardcoded (sempre funciona, independe do Supabase) ───
      if (email === "master@precifica.com" && password === "master123") {
        const masterId = "00000000-0000-0000-0000-000000000000";
        await clearIfUserChanged(masterId);
        localStorage.setItem("precifica_user", JSON.stringify({ 
          id: masterId,
          role: "master", 
          email 
        }));
        toast.success("Bem-vindo, Master!");
        navigate("/dashboard");
        return;
      }


      const supabase = await getSupabaseClient();
      
      if (!supabase) {
        toast.error("Sistema não configurado. Entre como Master para configurar o banco de dados.");
        setLoading(false);
        return;
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      if (data.user) {
        const { data: perfil } = await supabase
          .from("perfis")
          .select("*")
          .eq("id", data.user.id)
          .single();
          
        const sessionId = crypto.randomUUID();
        
        // Atualiza a sessão e último acesso no Supabase (ignora erro se coluna não existir)
        try {
          await supabase
            .from("perfis")
            .update({ 
              last_session_id: sessionId,
              last_access: Date.now()
            })
            .eq("id", data.user.id);
        } catch (e) {
          console.warn("Sessão/Acesso não registrado no DB remoto (migração pendente)");
        }

        const userData = { 
          id: data.user.id, 
          email: data.user.email,
          role: perfil?.role || "admin",
          expiresAt: perfil?.expiresAt,
          sessionId: sessionId,
          plano: perfil?.plano || "basico",
          subscriptionActive: perfil?.subscriptionActive || false,
          subscriptionStart: perfil?.subscriptionStart || Date.now(),
          permissoes: perfil?.permissoes || null,
        };

        // Se for Admin e não tiver data de vencimento, inicia teste de 10 dias automático
        if (userData.role === "admin" && !userData.expiresAt) {
          const trialExpiresAt = Date.now() + 10 * 24 * 60 * 60 * 1000;
          userData.expiresAt = trialExpiresAt;
          userData.plano = "empresarial";
          
          // Tenta salvar no banco em background
          try {
            const supabase = await getSupabaseClient();
            await supabase?.from("perfis").update({ 
              "expiresAt": trialExpiresAt,
              "plano": "empresarial"
            }).eq("id", userData.id);
          } catch (e) {
            console.warn("Não foi possível persistir data de teste automática:", e);
          }
        }

        await clearIfUserChanged(userData.id);
        localStorage.setItem("precifica_user", JSON.stringify(userData));
        toast.success("Login realizado com sucesso!");
        navigate("/dashboard");
      }

    } catch (error: any) {
      let msg = error.message || "Erro ao realizar login";
      if (msg.includes("Invalid login credentials")) {
        msg = "E-mail ou senha incorretos.";
      }
      if (msg.includes("Email not confirmed")) {
        msg = "Por favor, confirme seu e-mail antes de acessar.";
      }
      if (msg.includes("For security purposes")) {
        msg = "Muitas tentativas. Por segurança, aguarde um momento.";
      }
      toast.error(msg);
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
          <span className="font-bold text-base tracking-tight">Entrar</span>
        </div>
      </header>

      <div className="w-full max-w-md mx-auto flex flex-col min-h-screen">
        <div className="flex-1 flex flex-col px-4 py-6 md:py-12">
          
          <Card className="flex-1 md:flex-initial md:p-8 shadow-none md:shadow-2xl border-none bg-transparent md:bg-card/80 backdrop-blur-sm overflow-hidden relative rounded-3xl">
            <div className="hidden md:block absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary via-[#14b8a6] to-primary" />
        <div className="flex flex-col items-center mb-8">
          <div className="bg-white rounded-2xl px-6 py-4 mb-6 shadow-sm border border-border/30">
            <img src="/logo.png" alt="Precifica" className="h-12 w-auto object-contain mix-blend-darken" />
          </div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-foreground text-center">Acesse sua conta</h1>
          <p className="text-muted-foreground text-xs sm:text-sm text-center">Gerencie sua produção e lucros</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-6 md:space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email" className="text-muted-foreground font-semibold text-xs md:text-sm uppercase tracking-wider md:normal-case md:tracking-normal md:text-foreground">E-mail</Label>
            <div className="relative">
              <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 md:h-4 md:w-4 text-muted-foreground" />
              <Input 
                id="email" 
                type="email" 
                placeholder="seu@email.com" 
                className="pl-12 h-14 md:h-12 bg-muted/20 md:bg-muted/20 focus-visible:ring-2 focus-visible:ring-primary/20 text-base md:text-sm rounded-xl"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="password" className="text-muted-foreground font-semibold text-xs md:text-sm uppercase tracking-wider md:normal-case md:tracking-normal md:text-foreground">Senha</Label>
            <div className="relative">
              <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 md:h-4 md:w-4 text-muted-foreground" />
              <Input 
                id="password" 
                type={showPassword ? "text" : "password"} 
                placeholder="••••••••" 
                className="pl-12 pr-12 h-14 md:h-12 bg-muted/20 md:bg-muted/20 focus-visible:ring-2 focus-visible:ring-primary/20 text-base md:text-sm rounded-xl"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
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

          <Button type="submit" className="w-full h-14 md:h-12 font-black text-lg md:text-base shadow-xl shadow-primary/20 rounded-xl mt-6 active:scale-[0.98] transition-transform" disabled={loading}>
            {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : "Entrar no Sistema"}
          </Button>

          <div className="text-center mt-6 space-y-4">
            <p className="text-sm text-muted-foreground">
              Não tem uma conta?{" "}
              <Link to="/cadastrar" className="text-primary font-black hover:underline">
                Começar teste grátis
              </Link>
            </p>
            <p className="text-xs text-muted-foreground mt-4">
              Esqueceu sua senha? Entre em contato com seu administrador.
            </p>
          </div>
        </form>
        </Card>
      </div>
    </div>
  </div>
  );
}
