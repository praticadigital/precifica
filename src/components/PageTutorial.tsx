import { useState } from "react";
import { BookOpen, X, Info } from "lucide-react";
import { Card } from "@/components/ui/card";

interface TutorialSection {
  title: string;
  description: string;
}

interface PageTutorialProps {
  title?: string;
  description?: string;
  sections?: TutorialSection[];
  tutorialId?: string;
}

const TUTORIALS_DATA: Record<string, { title: string, description: string, sections: TutorialSection[] }> = {
  entregas: {
    title: "Logística e Entregas",
    description: "Gerencie o despacho de pedidos e acompanhe as entregas.",
    sections: [
      { title: "Pedidos Pendentes", description: "Mostra todos os pedidos com status 'Pronto'. Clique em 'Iniciar Rota' quando o motoboy sair com o pedido." },
      { title: "Em Rota", description: "Pedidos que estão com o motoboy. Clique em 'Confirmar' quando a entrega for concluída." },
      { title: "Tempo Médio", description: "Ajuste o tempo médio por entrega para que o sistema calcule a previsão de retorno do motoboy." }
    ]
  },
  pedidos: {
    title: "Gestão de Pedidos",
    description: "Controle todo o fluxo de vendas, desde a captação até o preparo.",
    sections: [
      { title: "Status do Pedido", description: "Mova os pedidos clicando neles. O fluxo é: Novo -> Confirmado -> Em Preparo -> Pronto -> Em Rota -> Entregue." },
      { title: "Novo Pedido", description: "Você pode registrar vendas manuais no botão 'Novo Pedido', ou receber automaticamente pela Loja Online." },
      { title: "Aba Insights", description: "Calcula automaticamente a projeção de custo de produção baseado nas receitas, e o faturamento pendente dos pedidos na tela." },
      { title: "Loja Online", description: "Configure o catálogo que seu cliente final acessa. Lá ele faz o pedido e cai direto aqui nesta tela como 'Novo'." }
    ]
  },
  producao: {
    title: "Módulo de Produção",
    description: "Gerencie a fabricação de produtos, fichas técnicas e controle de estoque por lotes.",
    sections: [
      { title: "Produção Diária", description: "Clique em 'Produzir Lote' para registrar a fabricação de um produto. O sistema automaticamente dará baixa nos insumos usados, baseando-se na Ficha Técnica." },
      { title: "Estoque Atual", description: "Visualize o saldo atual de cada lote produzido. Fique atento aos alertas de validade (em laranja/vermelho)." },
      { title: "Ficha Técnica", description: "Acesse a receita de cada produto para definir quais insumos (e em qual quantidade) são usados para fabricá-lo. Fundamental para o cálculo de custo exato." },
      { title: "Indicadores", description: "Acompanhe os custos consolidados de produção no período selecionado." }
    ]
  },
  insumos: {
    title: "Insumos e Matérias-Primas",
    description: "Controle os itens que você compra para fabricar seus produtos.",
    sections: [
      { title: "Cadastro Base", description: "Crie o insumo informando a unidade base de consumo (ex: grama, ml). Essa unidade será usada para descontar da receita do produto." },
      { title: "Lançamento de Compras", description: "Sempre que comprar um insumo, registre uma 'Compra'. O sistema permite que você compre em Quilos e ele converte automaticamente para Gramas." },
      { title: "Preço Médio", description: "Se você comprar o mesmo insumo várias vezes por preços diferentes, o sistema calcula o Preço Médio automaticamente e usa ele no custo da Ficha Técnica." },
      { title: "Histórico e Validade", description: "Expanda um insumo para ver o histórico de todas as compras que você já fez dele, com as marcas e quantidades restantes." }
    ]
  },
  produtos: {
    title: "Catálogo de Produtos",
    description: "Seu cardápio de vendas. Tudo que o cliente pode comprar deve ser cadastrado aqui.",
    sections: [
      { title: "Ficha Técnica Integrada", description: "Durante a criação/edição de um produto Próprio, você pode montar a receita com os insumos. O sistema já calcula o Custo de Produção exato." },
      { title: "Loja Online / Cardápio Digital", description: "Faça upload de fotos e crie categorias para organizar como os produtos aparecem no link que você envia para os clientes." },
      { title: "Tipos de Produto", description: "Você pode vender produtos 'Próprios' (que precisam ser fabricados usando insumos) ou produtos de 'Revenda' (como refrigerantes, que entram inteiros no estoque)." },
      { title: "Estoque e Vendas", description: "Se o produto for 'Próprio', cada venda dará baixa nos lotes da aba Produção." }
    ]
  },
  vendas: {
    title: "Ponto de Venda (PDV)",
    description: "Registre vendas diretas e acompanhe o histórico financeiro de saídas.",
    sections: [
      { title: "Caixa Livre (PDV)", description: "Selecione produtos, defina quantidades e registre a venda. O sistema dá baixa automática no estoque e calcula o lucro." },
      { title: "Histórico de Vendas", description: "Consulte todas as vendas já realizadas. Filtre por período, status de pagamento e unidade operacional." },
      { title: "Pagamento a Prazo", description: "Vendas podem ser registradas como 'A Prazo'. O valor pendente aparecerá na aba Entradas até ser confirmado." },
      { title: "Modo Tela Cheia", description: "Clique no ícone de maximizar para usar o PDV em modo caixa, ideal para atendimento rápido no balcão." }
    ]
  },
  entradas: {
    title: "Entradas e Recebimentos",
    description: "Controle todo o dinheiro que entra no seu caixa.",
    sections: [
      { title: "Recebimentos Pendentes", description: "Vendas a prazo que ainda não foram pagas aparecem aqui. Confirme o recebimento quando o cliente pagar." },
      { title: "Entradas Manuais", description: "Registre recebimentos avulsos que não vêm de vendas (ex: empréstimos, aportes, devoluções)." },
      { title: "Filtros e Relatórios", description: "Filtre por período e exporte PDF com o extrato de todas as entradas para controle financeiro." }
    ]
  },
  saidas: {
    title: "Saídas e Despesas",
    description: "Registre todos os gastos do negócio para ter controle total do fluxo de caixa.",
    sections: [
      { title: "Categorias de Despesa", description: "Organize suas saídas por tipo: Aluguel, Energia, Funcionários, Marketing, etc. Isso facilita a análise no Dashboard." },
      { title: "Lançamento Rápido", description: "Cadastre despesas fixas ou variáveis com valor, data e descrição para manter o controle financeiro em dia." },
      { title: "Impacto no Dashboard", description: "Todas as despesas registradas aqui são usadas no cálculo do Lucro Líquido que aparece no Dashboard." }
    ]
  },
  impostos: {
    title: "Gestão de Impostos",
    description: "Configure e acompanhe a carga tributária do seu negócio.",
    sections: [
      { title: "Alíquota Padrão", description: "Defina a porcentagem de impostos que incide sobre as suas vendas. O sistema calcula automaticamente o valor devido." },
      { title: "Simulação", description: "Veja uma estimativa de quanto será pago em impostos com base no faturamento do período selecionado." },
      { title: "Impacto na Margem", description: "O imposto é considerado no cálculo de margem líquida, ajudando você a precificar corretamente." }
    ]
  },
  ifood_integra: {
    title: "Integração iFood",
    description: "Conecte seu sistema Precifica diretamente com sua loja no iFood.",
    sections: [
      { title: "Portal do Parceiro", description: "Para obter suas credenciais, acesse 'portal.ifood.com.br', vá em 'Configurações' e depois em 'Integrações'." },
      { title: "Client ID e Secret", description: "No portal do iFood, solicite o acesso à API. Eles fornecerão o Client ID e o Client Secret necessários para a conexão segura." },
      { title: "Merchant ID", description: "Este é o identificador único da sua loja. Você o encontra no topo do seu painel do iFood ou na URL após o login no portal." },
      { title: "Modo Sandbox", description: "Recomendamos deixar o Modo Sandbox ativado inicialmente para testar a recepção de pedidos sem afetar sua operação real." }
    ]
  },
  qualidade: {
    title: "Controle de Qualidade",
    description: "Monitore indicadores de satisfação e padrão operacional.",
    sections: [
      { title: "Avaliações de Clientes", description: "Acompanhe o feedback dos pedidos entregues e identifique pontos de melhoria." },
      { title: "Índice de Perdas", description: "Veja o percentual de avarias e desperdícios em relação à produção total." },
      { title: "Tempo de Atendimento", description: "Monitore o tempo médio desde o pedido até a entrega para otimizar a operação." }
    ]
  },
  revenda: {
    title: "Estoque de Revenda",
    description: "Gerencie produtos comprados prontos para revender (ex: bebidas, embalagens).",
    sections: [
      { title: "Entrada de Mercadoria", description: "Registre a compra de produtos de revenda com preço de custo, quantidade e fornecedor." },
      { title: "Markup Automático", description: "O sistema calcula o markup com base no preço de custo e no preço de venda que você definiu no Catálogo." },
      { title: "Estoque Atual", description: "Veja o saldo disponível de cada produto de revenda e receba alertas quando estiver abaixo do mínimo." }
    ]
  },
  clientes: {
    title: "Carteira de Clientes",
    description: "Gerencie seus compradores recorrentes e acompanhe o histórico de cada um.",
    sections: [
      { title: "Cadastro de Cliente", description: "Registre nome, telefone e endereço para facilitar o preenchimento automático em pedidos futuros." },
      { title: "Histórico de Compras", description: "Veja tudo que o cliente já comprou, o ticket médio dele, e identifique os mais lucrativos." },
      { title: "Integração com Pedidos", description: "Ao selecionar um cliente na venda ou pedido, os dados são preenchidos automaticamente." }
    ]
  },
  perdas: {
    title: "Registro de Perdas e Avarias",
    description: "Controle desperdícios e produtos descartados para melhorar a eficiência.",
    sections: [
      { title: "Lançamento de Perda", description: "Registre quando um produto é perdido (queimou, venceu, caiu). O estoque é abatido automaticamente." },
      { title: "Motivos", description: "Categorize a causa da perda para identificar padrões (ex: 'Validade', 'Erro de produção', 'Acidente')." },
      { title: "Impacto Financeiro", description: "O custo das perdas é calculado com base no custo de produção, mostrando o prejuízo real." }
    ]
  },
  auditoria: {
    title: "Auditoria e Solicitações",
    description: "Acompanhe todas as ações dos operadores e aprove/rejeite solicitações pendentes.",
    sections: [
      { title: "Solicitações Pendentes", description: "Operadores sem permissão de exclusão enviam solicitações que o admin aprova ou rejeita aqui." },
      { title: "Log de Atividades", description: "Veja o histórico de quem fez o quê: vendas, exclusões, cancelamentos — tudo com hora e usuário." }
    ]
  },
  aprendizado: {
    title: "Central de Aprendizado",
    description: "Materiais educativos para você dominar todas as funcionalidades do sistema.",
    sections: [
      { title: "Guias por Módulo", description: "Tutoriais passo a passo para cada área do sistema: produção, vendas, financeiro, entregas." },
      { title: "Dicas de Precificação", description: "Aprenda a calcular markup, margem de lucro e ponto de equilíbrio de forma simples." },
      { title: "Novidades", description: "Fique por dentro das novas funcionalidades e melhorias lançadas no sistema." }
    ]
  },
  ajustes: {
    title: "Ajustes do Sistema",
    description: "Configure backup, sincronização e preferências gerais do aplicativo.",
    sections: [
      { title: "Sincronização", description: "Ative a sincronização em nuvem para manter seus dados seguros e acessíveis em qualquer dispositivo." },
      { title: "Backup Local", description: "Exporte seus dados em formato JSON para ter uma cópia de segurança no seu computador." },
      { title: "Dados do App", description: "Veja informações técnicas como versão, espaço utilizado e status da conexão." }
    ]
  },
  usuarios: {
    title: "Gestão de Usuários",
    description: "Controle os acessos de operadores e defina permissões por módulo.",
    sections: [
      { title: "Criar Operador", description: "Adicione colaboradores com e-mail e senha. Cada um terá seu próprio login." },
      { title: "Permissões por Módulo", description: "Defina exatamente quais abas e funções cada operador pode acessar (ex: só Vendas, ou Vendas + Estoque)." },
      { title: "Segurança", description: "Operadores não podem excluir dados — apenas solicitar. O admin aprova na aba Auditoria." }
    ]
  }
};

export default function PageTutorial({ title, description, sections, tutorialId }: PageTutorialProps) {
  const [isOpen, setIsOpen] = useState(false);

  const data = tutorialId && TUTORIALS_DATA[tutorialId] 
    ? TUTORIALS_DATA[tutorialId] 
    : { title: title || "", description: description || "", sections: sections || [] };

  if (!data.title && !data.sections.length) return null;

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="flex items-center gap-2 px-3 py-1.5 text-xs font-bold text-primary bg-primary/10 hover:bg-primary/20 rounded-full transition-colors border border-primary/20 shadow-sm"
      >
        <BookOpen className="h-3.5 w-3.5" />
        Tutorial da Tela
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-[200] bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
          <Card className="w-full max-w-2xl bg-card border-border shadow-2xl animate-in zoom-in-95 duration-300 relative flex flex-col max-h-[90vh]">
            <button 
              onClick={() => setIsOpen(false)} 
              className="absolute top-4 right-4 p-2 bg-muted hover:bg-muted/80 rounded-full text-muted-foreground transition-colors z-10"
            >
              <X className="h-4 w-4" />
            </button>
            
            <div className="p-6 border-b border-border/50 bg-muted/30 rounded-t-xl shrink-0">
              <div className="flex items-center gap-3 mb-2">
                <div className="h-10 w-10 bg-primary/10 flex items-center justify-center rounded-xl text-primary">
                  <BookOpen className="h-5 w-5" />
                </div>
                <h2 className="text-xl font-black text-foreground">Tutorial: {data.title}</h2>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed pl-[52px]">
                {data.description}
              </p>
            </div>

            <div className="p-6 overflow-y-auto space-y-6">
              {data.sections.map((section, idx) => (
                <div key={idx} className="space-y-2 bg-background p-4 rounded-xl border border-border/50 shadow-sm relative overflow-hidden group hover:border-primary/30 transition-colors">
                  <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary/20 group-hover:bg-primary transition-colors"></div>
                  <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                    <Info className="h-4 w-4 text-primary" />
                    {section.title}
                  </h3>
                  <p className="text-xs text-muted-foreground leading-relaxed pl-6">
                    {section.description}
                  </p>
                </div>
              ))}
            </div>
            
            <div className="p-4 border-t border-border/50 bg-muted/30 rounded-b-xl shrink-0 flex justify-end">
               <button 
                 onClick={() => setIsOpen(false)}
                 className="px-6 py-2 bg-primary text-primary-foreground text-sm font-bold rounded-lg hover:bg-primary/90 transition-colors shadow-sm"
               >
                 Entendi
               </button>
            </div>
          </Card>
        </div>
      )}
    </>
  );
}
