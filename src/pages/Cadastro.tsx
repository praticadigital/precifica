import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { getSupabaseClient } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { Lock, Mail, User, Loader2, Rocket, ArrowLeft, ShieldCheck } from "lucide-react";

export default function Cadastro() {
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleCadastro = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const supabase = await getSupabaseClient();
      
      if (!supabase) {
        throw new Error("Sistema não configurado para conexões remotas.");
      }

      // 1. Criar usuário no Auth
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: nome,
          }
        }
      });

      if (authError) throw authError;

      if (authData.user) {
        // 2. Criar Perfil com Trial de 10 dias
        const trialDays = 10;
        const expiresAt = Date.now() + trialDays * 24 * 60 * 60 * 1000;
        const sessionId = crypto.randomUUID();

        // Insere o perfil. Nota: O trigger handle_new_user do Supabase pode já criar um perfil básico,
        // mas aqui forçamos os valores de trial e role do Admin que está se cadastrando.
        const { error: profileError } = await supabase
          .from("perfis")
          .upsert({
            id: authData.user.id,
            full_name: nome,
            role: "admin",
            expiresAt: expiresAt,
            last_session_id: sessionId,
            status: "active"
          });

        if (profileError) throw profileError;

        // 3. Salva no localStorage para login imediato (ou redireciona para login se preferir confirmação)
        const userData = { 
          id: authData.user.id, 
          email: authData.user.email,
          role: "admin",
          expiresAt: expiresAt,
          sessionId: sessionId,
        };

        localStorage.setItem("precifica_user", JSON.stringify(userData));
        
        toast.success("Parabéns! Sua experiência de 10 dias começou.", {
          description: "Aproveite todas as funcionalidades liberadas.",
          duration: 5000
        });

        navigate("/dashboard");
      }
    } catch (error: any) {
      toast.error(error.message || "Erro ao realizar cadastro");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-secondary/30 p-4 font-inter">
      <div className="w-full max-w-md relative">
        {/* Decorative elements */}
        <div className="absolute -top-12 -left-12 w-24 h-24 bg-primary/10 rounded-full blur-2xl -z-10" />
        <div className="absolute -bottom-12 -right-12 w-32 h-32 bg-primary/5 rounded-full blur-3xl -z-10" />

        <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6 group">
          <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
          Voltar para Home
        </Link>

        <Card className="p-8 shadow-2xl border-none bg-card/80 backdrop-blur-sm overflow-hidden relative">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary via-[#14b8a6] to-primary" />
          
          <div className="flex flex-col items-center mb-10">
            <div className="bg-white rounded-2xl px-4 py-3 mb-6 shadow-sm border border-border/30">
              <img src="/logo.png" alt="Precifica" className="h-12 w-auto object-contain mix-blend-darken" />
            </div>
            <h1 className="text-2xl font-black tracking-tight text-foreground text-center">Comece agora seu <span className="text-primary italic">Teste Grátis</span></h1>
            <p className="text-muted-foreground text-sm mt-2">Sem cartão de crédito. 10 dias liberados.</p>
          </div>

          <form onSubmit={handleCadastro} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="nome">Nome Completo / Empresa</Label>
              <div className="relative">
                <User className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input 
                  id="nome" 
                  placeholder="Como devemos te chamar?" 
                  className="pl-10 h-11 bg-muted/20 focus-visible:ring-1 focus-visible:ring-primary/20"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">E-mail de Acesso</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input 
                  id="email" 
                  type="email" 
                  placeholder="seu@email.com" 
                  className="pl-10 h-11 bg-muted/20 focus-visible:ring-1 focus-visible:ring-primary/20"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Crie uma Senha Forte</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input 
                  id="password" 
                  type="password" 
                  placeholder="No mínimo 6 caracteres" 
                  className="pl-10 h-11 bg-muted/20 focus-visible:ring-1 focus-visible:ring-primary/20"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                />
              </div>
            </div>

            <div className="p-4 bg-primary-soft rounded-xl border border-primary/10 flex gap-3 text-xs text-primary/80 leading-relaxed italic">
              <Rocket className="h-5 w-5 shrink-0 animate-bounce" />
              Ao se cadastrar, você concorda com nossos termos e terá acesso imediato a todos os módulos do Precifica por 10 dias.
            </div>

            <Button type="submit" className="w-full h-12 font-black text-lg shadow-xl shadow-primary/20 rounded-xl mt-4" disabled={loading}>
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
  );
}
