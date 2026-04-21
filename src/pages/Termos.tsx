import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";

export default function Termos() {
  const navigate = useNavigate();
  return (
    <div className="min-h-screen bg-background p-8 md:p-24 font-inter">
      <div className="max-w-3xl mx-auto">
        <Button variant="ghost" className="mb-8" onClick={() => navigate(-1)}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Voltar
        </Button>
        <h1 className="text-4xl font-black mb-8">Termos de Uso</h1>
        <div className="prose prose-slate max-w-none space-y-6 text-muted-foreground">
          <p>Bem-vindo ao Precifica. Ao utilizar nossos serviços, você concorda com os seguintes termos:</p>
          
          <h2 className="text-xl font-bold text-foreground mt-8">1. Uso do Sistema</h2>
          <p>O Precifica é fornecido "como está". O usuário é responsável pela precisão dos dados inseridos e pela gestão de sua própria produção.</p>
          
          <h2 className="text-xl font-bold text-foreground mt-8">2. Período de Experiência</h2>
          <p>Oferecemos 10 dias de uso gratuito. Após este período, o acesso será bloqueado até que um plano de assinatura seja ativado via PIX.</p>
          
          <h2 className="text-xl font-bold text-foreground mt-8">3. Pagamentos e Reembolsos</h2>
          <p>As assinaturas são mensais. Por se tratar de um serviço digital de acesso imediato, não oferecemos reembolsos após a ativação do plano.</p>
          
          <h2 className="text-xl font-bold text-foreground mt-8">4. Responsabilidade</h2>
          <p>Não nos responsabilizamos por perdas financeiras decorrentes de erros de precificação ou decisões de negócio baseadas no sistema.</p>
        </div>
      </div>
    </div>
  );
}
