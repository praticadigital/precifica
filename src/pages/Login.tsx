import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";

import { getSupabaseClient } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { Lock, Mail, Loader2, Calendar, CheckCircle2, ArrowLeft } from "lucide-react";

import { dateBR } from "@/lib/format";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [selectedDate, setSelectedDate] = useState("");
  const [pendingUser, setPendingUser] = useState<any>(null);
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // ─── Login Master Hardcoded (sempre funciona, independe do Supabase) ───
      if (email === "master@precifica.com" && password === "master123") {
        localStorage.setItem("precifica_user", JSON.stringify({ role: "master", email }));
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
        
        // Atualiza a sessão no Supabase para derrubar outros dispositivos
        await supabase
          .from("perfis")
          .update({ last_session_id: sessionId })
          .eq("id", data.user.id);

        const userData = { 
          id: data.user.id, 
          email: data.user.email,
          role: perfil?.role || "admin",
          expiresAt: perfil?.expiresAt,
          sessionId: sessionId,
          permissoes: perfil?.permissoes || null,
        };

        // Se for Admin e não tiver data de vencimento, obriga a escolher
        if (userData.role === "admin" && !userData.expiresAt) {
          setPendingUser(userData);
          setShowDatePicker(true);
          setLoading(false);
          return;
        }

        localStorage.setItem("precifica_user", JSON.stringify(userData));
        toast.success("Login realizado com sucesso!");
        navigate("/dashboard");
      }

    } catch (error: any) {
      toast.error(error.message || "Erro ao realizar login");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-secondary/30 p-4">
      <Card className="w-full max-w-md p-8 shadow-2xl border-none">
        <div className="flex flex-col items-center mb-8">
          <div className="bg-white rounded-2xl px-4 py-3 mb-6 shadow-sm border border-border/30">
            <img src="/logo.png" alt="Precifica" className="h-16 w-auto object-contain mix-blend-darken" />
          </div>
          <h1 className="text-2xl font-black tracking-tight text-foreground">Acesse sua conta</h1>
          <p className="text-muted-foreground text-sm">Gerencie sua produção e lucros</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">E-mail</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input 
                id="email" 
                type="email" 
                placeholder="seu@email.com" 
                className="pl-10 h-11"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Senha</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input 
                id="password" 
                type="password" 
                placeholder="••••••••" 
                className="pl-10 h-11"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
          </div>

          <Button type="submit" className="w-full h-11 font-bold text-base shadow-lg shadow-primary/20" disabled={loading}>
            {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : "Entrar no Sistema"}
          </Button>

          <div className="text-center mt-6 space-y-4">
            <p className="text-sm text-muted-foreground">
              Não tem uma conta?{" "}
              <Link to="/cadastrar" className="text-primary font-black hover:underline">
                Começar teste grátis
              </Link>
            </p>
            <p className="text-xs text-muted-foreground">
              Esqueceu sua senha? Entre em contato com seu administrador.
            </p>
          </div>
        </form>
      </Card>
      
      <Link to="/" className="fixed bottom-8 text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-2">
        <ArrowLeft className="h-4 w-4" /> Voltar para o Site
      </Link>


      {/* Modal de Escolha de Vencimento */}
      {showDatePicker && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
          <Card className="w-full max-w-md p-8 shadow-2xl border-primary/20">
            <div className="text-center mb-6">
              <div className="h-12 w-12 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <Calendar className="h-6 w-6 text-primary" />
              </div>
              <h2 className="text-xl font-bold">Bem-vindo ao Precifica!</h2>
              <p className="text-sm text-muted-foreground mt-2">
                Para começar, escolha o dia da sua primeira renovação mensal.
              </p>
            </div>

            <div className="space-y-4">
               <div>
                  <Label>Data da Primeira Renovação</Label>
                  <Input 
                    type="date" 
                    className="h-11 mt-1"
                    min={new Date().toISOString().split("T")[0]}
                    max={new Date(Date.now() + 32 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]}
                    value={selectedDate}
                    onChange={e => setSelectedDate(e.target.value)}
                  />
                  <p className="text-[10px] text-muted-foreground mt-2 text-center uppercase font-bold">
                    O vencimento pode ser definido para no máximo 1 mês à frente.
                  </p>
               </div>

               <Button 
                onClick={async () => {
                  if (!selectedDate) return toast.error("Selecione uma data");
                  setLoading(true);
                  try {
                    const supabase = await getSupabaseClient();
                    const expiresAt = new Date(selectedDate).getTime();
                    
                    await supabase!
                      .from("perfis")
                      .update({ expiresAt })
                      .eq("id", pendingUser.id);
                    
                    const finalUser = { ...pendingUser, expiresAt };
                    localStorage.setItem("precifica_user", JSON.stringify(finalUser));
                    
                    toast.success("Data definida! Aproveite o sistema.");
                    navigate("/dashboard");
                  } catch (e: any) {

                    toast.error("Erro ao salvar data");
                  } finally {
                    setLoading(false);
                  }
                }} 
                className="w-full h-11" 
                disabled={loading}
               >
                 {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirmar e Entrar"}
               </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
