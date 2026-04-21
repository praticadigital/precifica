import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";

export default function Privacidade() {
  const navigate = useNavigate();
  return (
    <div className="min-h-screen bg-background p-8 md:p-24 font-inter">
      <div className="max-w-3xl mx-auto">
        <Button variant="ghost" className="mb-8" onClick={() => navigate(-1)}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Voltar
        </Button>
        <h1 className="text-4xl font-black mb-8">Política de Privacidade</h1>
        <div className="prose prose-slate max-w-none space-y-6 text-muted-foreground">
          <p>Sua privacidade é nossa prioridade. Esta política descreve como tratamos seus dados no Precifica:</p>
          
          <h2 className="text-xl font-bold text-foreground mt-8">1. Coleta de Dados</h2>
          <p>Coletamos apenas as informações necessárias para o funcionamento do sistema: nome, e-mail e dados de produção/vendas que você insere.</p>
          
          <h2 className="text-xl font-bold text-foreground mt-8">2. Segurança</h2>
          <p>Utilizamos criptografia SSL e os serviços seguros da Supabase para garantir que sua base de dados esteja sempre protegida contra acessos não autorizados.</p>
          
          <h2 className="text-xl font-bold text-foreground mt-8">3. Uso das Informações</h2>
          <p>Seus dados são privados. Não vendemos ou compartilhamos suas informações de produção, clientes ou vendas com terceiros.</p>
          
          <h2 className="text-xl font-bold text-foreground mt-8">4. Seus Direitos</h2>
          <p>Você pode solicitar a exclusão de sua conta e de todos os seus dados a qualquer momento entrando em contato com o suporte.</p>
        </div>
      </div>
    </div>
  );
}
