interface TutorialSecao {
  titulo: string;
  conteudo: string;
  dicas?: string[];
}

interface Tutorial {
  titulo: string;
  resumo: string;
  secoes: TutorialSecao[];
}

export const TUTORIALS: Record<string, Tutorial> = {
  dashboard: {
    titulo: "Painel de Controle",
    resumo: "Visão geral do seu negócio com indicadores financeiros em tempo real.",
    secoes: [
      { titulo: "Cards de Resumo", conteudo: "Os cards no topo mostram Faturamento Bruto, Custo Total, Lucro Líquido e Margem de Lucro do período selecionado. Valores são calculados automaticamente a partir das vendas e custos registrados.", dicas: ["Vermelho indica prejuízo. Verde indica lucro positivo."] },
      { titulo: "Filtros de Período", conteudo: "Use os filtros para alternar entre visões: Semana Atual (dia a dia), Comparativo Semanal (semanas 1-4 do mês), Mês Atual (dia a dia), Comparativo Mensal e Comparativo Anual. Apenas períodos com dados reais são exibidos." },
      { titulo: "Gráfico de Evolução", conteudo: "O gráfico de barras mostra a evolução das vendas e custos no período selecionado. Passe o mouse sobre as barras para ver valores detalhados." },
      { titulo: "Ranking de Produtos", conteudo: "Lista os produtos mais vendidos no período, ordenados por receita gerada. Útil para identificar seus campeões de venda e focar a produção." },
      { titulo: "DRE Simplificada", conteudo: "O Demonstrativo de Resultado mostra a decomposição completa: Receita Bruta → Custos → Despesas → Avarias → Lucro Operacional. Essencial para entender onde o dinheiro está indo.", dicas: ["Exporte o relatório em PDF clicando no botão de exportação para apresentar ao contador."] },
    ],
  },

  insumos: {
    titulo: "Gestão de Insumos",
    resumo: "Cadastre matérias-primas e registre compras com preços variáveis para cálculo preciso de custo.",
    secoes: [
      { titulo: "Cadastrar Novo Insumo", conteudo: "Clique em '+ Novo Insumo' para abrir o formulário. Informe o nome (ex: Farinha de Trigo), a unidade de medida (kg, litro, unidade) e opcionalmente um código SKU." },
      { titulo: "Registrar Compra", conteudo: "Na aba 'Compras', registre cada aquisição com quantidade, valor total pago e fornecedor. O sistema calcula automaticamente o preço unitário médio ponderado.", dicas: ["Registre TODAS as compras, mesmo de fornecedores diferentes. O custo médio será recalculado automaticamente."] },
      { titulo: "Preço Médio Ponderado", conteudo: "O sistema usa o método de custo médio ponderado. Cada nova compra com preço diferente atualiza o custo unitário, que é usado nas fichas técnicas dos produtos." },
      { titulo: "Excluir Insumo", conteudo: "Use o ícone de lixeira para remover. Atenção: insumos vinculados a receitas não devem ser excluídos, pois isso pode afetar o cálculo de custo dos produtos." },
    ],
  },

  produtos: {
    titulo: "Catálogo de Produtos",
    resumo: "Gerencie seus produtos finais com fichas técnicas, preços sugeridos e controle de estoque.",
    secoes: [
      { titulo: "Novo Produto", conteudo: "Clique em '+ Novo Produto'. Preencha nome, categoria, preço de venda e opcionalmente SKU. O preço sugerido é calculado automaticamente pela ficha técnica." },
      { titulo: "Ficha Técnica (Receita)", conteudo: "Cada produto possui uma receita com os insumos necessários e suas quantidades. O custo do produto é a soma dos custos dos insumos multiplicados pelas quantidades utilizadas.", dicas: ["Atualize a ficha técnica sempre que mudar a receita. O custo será recalculado instantaneamente."] },
      { titulo: "Preço Sugerido", conteudo: "O sistema sugere um preço de venda baseado no custo + margem desejada. Você pode aceitar ou definir um preço manual diferente." },
      { titulo: "Estoque", conteudo: "O estoque é atualizado automaticamente pelas produções (entrada) e vendas (saída). O saldo atual aparece no card de cada produto." },
      { titulo: "Editar / Excluir", conteudo: "Use o menu de ações (⋮) de cada produto para editar informações ou excluir. Produtos com histórico de vendas são mantidos para preservar relatórios." },
    ],
  },

  producao: {
    titulo: "Produção",
    resumo: "Registre produções diárias e gerencie o estoque por lotes ou de forma simplificada.",
    secoes: [
      { titulo: "Registrar Produção (Admin)", conteudo: "Selecione o produto, informe a quantidade produzida e o sistema calcula o custo automaticamente com base na ficha técnica. O estoque é incrementado imediatamente." },
      { titulo: "Modo Lote vs Simplificado", conteudo: "Se 'Rastreamento de Lotes' estiver ativo nos Ajustes, cada produção gera um lote com código único. No modo simplificado, o estoque é acumulado sem distinção de lote.", dicas: ["O modo lote é ideal para alimentos perecíveis ou quando você precisa rastrear a origem de cada item vendido."] },
      { titulo: "Registro de Produção (Operador)", conteudo: "Colaboradores com função de operador só veem o formulário de registro de produção. Eles não têm acesso ao estoque ou histórico completo." },
      { titulo: "Histórico de Produções", conteudo: "Veja todas as produções registradas com data, quantidade, custo unitário e lote. Use para auditar a produtividade da equipe." },
      { titulo: "Controle de Estoque", conteudo: "A aba de estoque mostra o saldo atual de cada produto, com custo médio e valor total em estoque. Essencial para o inventário." },
    ],
  },

  vendas: {
    titulo: "Ponto de Venda (PDV)",
    resumo: "Registre vendas rapidamente com o caixa rápido e acompanhe o histórico completo.",
    secoes: [
      { titulo: "Caixa Rápido", conteudo: "O painel principal permite selecionar produtos, definir quantidades e registrar a venda em segundos. Toque no produto para adicionar ao carrinho." },
      { titulo: "Formas de Pagamento", conteudo: "Selecione entre Dinheiro, PIX, Cartão de Débito, Cartão de Crédito ou Fiado. Para fiados, vincule um cliente cadastrado.", dicas: ["Vendas no fiado geram automaticamente uma conta a receber na página de Recebimentos."] },
      { titulo: "Parcelamento", conteudo: "Ao escolher Cartão de Crédito, você pode parcelar a venda. Cada parcela aparecerá no fluxo de recebimentos com suas datas de vencimento." },
      { titulo: "Desconto", conteudo: "Aplique descontos em valor fixo (R$) ou percentual (%). O desconto é aplicado sobre o valor total da venda." },
      { titulo: "Vincular Cliente", conteudo: "Opcionalmente vincule a venda a um cliente cadastrado. Isso permite rastrear o histórico de compras por cliente." },
      { titulo: "Histórico de Vendas", conteudo: "A aba de histórico mostra todas as vendas com data, produtos, valor, forma de pagamento e cliente. Admins podem excluir registros incorretos." },
      { titulo: "Seletor de Operação", conteudo: "Se houver múltiplas operações (filiais), selecione qual unidade está registrando a venda. O filtro persiste entre sessões." },
    ],
  },

  revenda: {
    titulo: "Compras & Revenda",
    resumo: "Módulo para entrada de mercadorias prontas para revenda direta.",
    secoes: [
      { titulo: "Registrar Entrada", conteudo: "Registre mercadorias compradas prontas para revenda. Informe o produto, quantidade, custo unitário de aquisição e fornecedor. O estoque é atualizado automaticamente." },
      { titulo: "Pacotes e Fardos", conteudo: "Para produtos comprados em fardos (ex: 12 unidades), informe a quantidade total e o custo do fardo. O sistema divide para calcular o custo unitário.", dicas: ["Use este módulo para itens que você NÃO fabrica, apenas compra e revende."] },
      { titulo: "Diferença do Módulo de Produção", conteudo: "A Produção calcula custos pela ficha técnica (insumos). A Revenda registra o custo direto de aquisição. Ambos alimentam o mesmo estoque de produtos." },
      { titulo: "Histórico de Entradas", conteudo: "Acompanhe todas as entradas de mercadorias com data, fornecedor, custo e quantidades." },
    ],
  },

  avarias: {
    titulo: "Avarias e Desperdícios",
    resumo: "Registre perdas, quebras e desperdícios que impactam diretamente seu estoque e financeiro.",
    secoes: [
      { titulo: "Registrar Avaria", conteudo: "Selecione o produto afetado, informe a quantidade perdida e o motivo. O estoque é reduzido automaticamente e o custo da perda é contabilizado na DRE.", dicas: ["Sempre registre avarias para manter o estoque preciso e entender o real custo das perdas."] },
      { titulo: "Seleção de Lote", conteudo: "Se o rastreamento de lotes estiver ativo, selecione de qual lote específico saiu a perda. No modo simplificado, o sistema desconta dos lotes mais antigos primeiro (FIFO)." },
      { titulo: "Cliente Envolvido", conteudo: "Opcionalmente vincule um cliente responsável pela avaria (ex: devolução, troca). Isso permite rastrear clientes problemáticos." },
      { titulo: "Custo Acumulado", conteudo: "O card de custo total mostra quanto você já perdeu com avarias em todo o histórico. Use para negociar seguros ou tomar medidas preventivas." },
      { titulo: "Excluir Avaria", conteudo: "Use a lixeira para reverter uma avaria registrada por engano. O estoque do lote será restaurado automaticamente." },
    ],
  },

  auditoria: {
    titulo: "Auditoria & Antifurto",
    resumo: "Compare o estoque físico com o sistema para detectar desvios, furtos ou erros de registro.",
    secoes: [
      { titulo: "Realizar Contagem", conteudo: "Na aba 'Realizar Contagem', cada produto com estoque aparece com seu saldo no sistema. Digite a quantidade REAL encontrada nas prateleiras.", dicas: ["Deixe em branco os produtos que você NÃO quer auditar. Só os campos preenchidos serão processados."] },
      { titulo: "Divergências Automáticas", conteudo: "Ao finalizar, o sistema compara o estoque digital com o físico. Diferenças negativas geram avarias automáticas (prejuízo). Diferenças positivas ajustam o saldo para cima." },
      { titulo: "Impacto Financeiro", conteudo: "Cada divergência negativa gera um lançamento de avaria com o custo do produto, que aparece na DRE como 'Desvio / Auditoria de Estoque'." },
      { titulo: "Relatório Histórico", conteudo: "O histórico mostra todas as auditorias realizadas com data, divergências encontradas e custo total do prejuízo constatado." },
      { titulo: "Seleção de Operação", conteudo: "Se houver múltiplas filiais, selecione onde a contagem está sendo feita para vincular o responsável." },
    ],
  },

  clientes: {
    titulo: "Gestão de Clientes",
    resumo: "Cadastre e gerencie clientes físicos (CPF) e jurídicos (CNPJ) com busca automática.",
    secoes: [
      { titulo: "Novo Cliente", conteudo: "Clique em '+ Novo Cliente'. Escolha entre Pessoa Física ou Jurídica. Para PJ, digite o CNPJ e o sistema busca automaticamente razão social, endereço e telefone via API." },
      { titulo: "Tipo de Cliente", conteudo: "Classifique entre 'Cliente Final' (compra para consumo) ou 'Revenda' (compra para revender). Isso ajuda na análise de vendas por canal.", dicas: ["A busca automática de CNPJ usa a BrasilAPI gratuita. Funciona apenas com conexão à internet."] },
      { titulo: "Buscar Clientes", conteudo: "Use a barra de busca para filtrar por nome, CPF/CNPJ ou razão social. A busca é instantânea." },
      { titulo: "Editar / Excluir", conteudo: "Use o menu (⋮) do card para editar dados ou excluir o cliente. Clientes vinculados a vendas são mantidos no histórico." },
    ],
  },

  despesas: {
    titulo: "Despesas Operacionais",
    resumo: "Controle os gastos fixos e variáveis que corroem sua margem de lucro.",
    secoes: [
      { titulo: "Lançar Despesa", conteudo: "Registre despesas como aluguel, energia, água, salários, etc. Informe o valor, data, categoria e uma descrição opcional." },
      { titulo: "Categorias", conteudo: "Organize despesas por categoria (Aluguel, Energia, Salários, Marketing, etc.) para análise detalhada de onde o dinheiro está sendo gasto." },
      { titulo: "Despesas Fixas vs Variáveis", conteudo: "Marque despesas como fixas (recorrentes todo mês) ou variáveis (eventuais). Isso ajuda no planejamento financeiro.", dicas: ["Despesas fixas são fundamentais para calcular o ponto de equilíbrio do negócio."] },
      { titulo: "Impacto na DRE", conteudo: "Todas as despesas lançadas aparecem automaticamente na DRE do Dashboard, reduzindo o lucro operacional do período." },
    ],
  },

  recebimentos: {
    titulo: "Contas a Receber",
    resumo: "Controle fiados, boletos e parcelas pendentes de recebimento.",
    secoes: [
      { titulo: "Visão Geral", conteudo: "Veja o total a receber, valores vencidos e a receber nos próximos dias. Os cards de resumo dão uma visão instantânea da saúde dos recebíveis." },
      { titulo: "Origem dos Lançamentos", conteudo: "Contas a receber são geradas automaticamente por vendas no fiado ou parceladas no crédito. Você também pode lançar manualmente.", dicas: ["Acompanhe regularmente os vencidos para cobrar clientes inadimplentes."] },
      { titulo: "Dar Baixa", conteudo: "Quando o cliente pagar, marque o recebimento como 'Recebido'. Isso atualiza o fluxo de caixa e o saldo do Dashboard." },
      { titulo: "Filtros por Status", conteudo: "Filtre entre Pendentes, Vencidos e Recebidos para ter visibilidade clara de cada situação." },
    ],
  },

  pedidos: {
    titulo: "Gestão de Pedidos",
    resumo: "Gerencie pedidos recebidos pela loja com controle de status e entrega.",
    secoes: [
      { titulo: "Painel Kanban", conteudo: "Os pedidos são exibidos em colunas por status: Pendente, Em Produção, Pronto e Entregue. Arraste ou clique para mover entre as etapas." },
      { titulo: "Novo Pedido", conteudo: "Registre pedidos recebidos por WhatsApp, telefone ou presencialmente. Informe cliente, produtos, quantidades e data de entrega." },
      { titulo: "Loja Pública", conteudo: "Os clientes podem fazer pedidos pelo link público da loja (Cardápio Digital). Esses pedidos aparecem automaticamente como 'Pendente'.", dicas: ["Compartilhe o link da loja pública via WhatsApp para receber pedidos automaticamente."] },
      { titulo: "Entrega Automática", conteudo: "Quando uma venda é registrada no PDV e coincide com um pedido pendente, o sistema pode atualizar o status para 'Entregue' automaticamente." },
      { titulo: "Filtros e Estatísticas", conteudo: "Os cards de estatísticas mostram total de pedidos, valor acumulado e taxa de conclusão do período." },
    ],
  },

  impostos: {
    titulo: "Impostos & NFs",
    resumo: "Controle de notas fiscais de despesa para cálculo do Lucro Real Tributável.",
    secoes: [
      { titulo: "Lançar Nota Fiscal", conteudo: "Clique em '+ Lançar NF'. Informe data, valor, número da NF, CNPJ e nome do emissor. O valor é abatido do faturamento bruto para calcular o Lucro Real." },
      { titulo: "Importação Automática", conteudo: "Use o botão 'Auto-Preenchimento' para importar dados de 3 formas: XML da NF-e (mais preciso), PDF da nota, ou foto do cupom fiscal (usa IA/OCR).", dicas: ["A importação por XML é a mais confiável. Sempre revise os dados antes de salvar."] },
      { titulo: "Demonstrativo Mensal", conteudo: "Mostra Faturamento Bruto - Despesas com NF = Lucro Real Tributável do mês selecionado." },
      { titulo: "Demonstrativo Anual", conteudo: "Visão consolidada do ano inteiro para declaração de imposto de renda ou planejamento tributário." },
      { titulo: "Filtro por Ano/Mês", conteudo: "Use os seletores de ano e mês para navegar entre períodos e comparar evolução fiscal." },
    ],
  },

  usuarios: {
    titulo: "Gerenciar Equipe",
    resumo: "Configure funções, setores e controle de acesso granular por módulo.",
    secoes: [
      { titulo: "Criar Colaborador", conteudo: "Clique em '+ Novo Colaborador'. Informe nome, e-mail e senha inicial. O colaborador usará essas credenciais para acessar o sistema." },
      { titulo: "Funções e Cargos", conteudo: "Na aba 'Funções e Setores', crie cargos personalizados (ex: Vendedor, Gerente, Operador) com permissões específicas.", dicas: ["Cada função define quais módulos o colaborador pode acessar. Ajuste conforme a responsabilidade."] },
      { titulo: "Permissões Granulares", conteudo: "Ao criar/editar um colaborador, selecione a função e ajuste as permissões individualmente. Sub-permissões como 'Histórico de Vendas' controlam o nível de acesso dentro do módulo." },
      { titulo: "Cores de Identificação", conteudo: "Cada função possui uma cor para identificação visual rápida na lista de colaboradores." },
      { titulo: "Excluir Colaborador", conteudo: "Remova colaboradores que não fazem mais parte da equipe. O acesso é bloqueado imediatamente." },
    ],
  },

  ajustes: {
    titulo: "Ajustes do Sistema",
    resumo: "Configurações de backup, sincronização, identidade visual e preferências.",
    secoes: [
      { titulo: "Sincronizar", conteudo: "Verifica a conexão com a internet e sincroniza dados com o servidor. Útil quando o sistema esteve offline por um período." },
      { titulo: "Backup Completo", conteudo: "Exporte todos os dados em um arquivo JSON para guardar em segurança. Importe para restaurar dados em outro dispositivo ou após limpar o navegador.", dicas: ["Faça backup regularmente! Os dados ficam no navegador e podem ser perdidos se você limpar o cache."] },
      { titulo: "Identidade Visual", conteudo: "Defina o nome da empresa, cor principal da marca e logotipo. Essas informações aparecem nos relatórios PDF gerados pelo sistema." },
      { titulo: "Logotipo", conteudo: "Suba uma imagem PNG ou JPG (até 500kb). O sistema remove automaticamente o fundo branco para integrar melhor nos relatórios." },
      { titulo: "Preferências de Uso", conteudo: "Ative/desative funcionalidades: 'Códigos SKU' adiciona campo de código nos produtos; 'Rastreamento de Lotes' habilita controle individual por lote de produção." },
      { titulo: "Gerenciar Operações", conteudo: "Cadastre suas unidades comerciais (filiais, fábricas). Cada operação permite filtrar vendas, custos e avarias separadamente." },
      { titulo: "Zona de Perigo", conteudo: "O botão 'Apagar todos os dados' remove permanentemente TUDO do dispositivo. Use apenas em último caso e após exportar o backup." },
    ],
  },

  aprendizado: {
    titulo: "Academia Precifica",
    resumo: "Central de conhecimento com pílulas práticas sobre gestão financeira.",
    secoes: [
      { titulo: "Navegação por Módulos", conteudo: "O menu lateral lista todos os módulos do curso. Clique em cada um para expandir as aulas disponíveis." },
      { titulo: "Pílulas de Conhecimento", conteudo: "Cada aula é uma pílula curta e prática com conceitos, exemplos do dia a dia e dicas de aplicação imediata no seu negócio." },
      { titulo: "Progresso", conteudo: "O sistema acompanha quais aulas você já visualizou. Complete todas para dominar a gestão financeira do seu negócio." },
    ],
  },

  admin: {
    titulo: "Admin Master",
    resumo: "Painel exclusivo para gestão global do sistema, credenciais e licenciamento.",
    secoes: [
      { titulo: "Conexão Supabase", conteudo: "Configure as credenciais do banco de dados: URL, Anon Key, Service Role Key e PAT. Clique em 'Salvar Banco' e depois 'Inicializar Tabelas' para configurar." },
      { titulo: "Credenciais Asaas", conteudo: "Configure a API de pagamentos Asaas para cobranças automáticas. Informe a chave de API e use o botão 'Testar' para validar a conexão." },
      { titulo: "Planos de Assinatura", conteudo: "Defina os valores, módulos liberados e se o plano permite criar sub-usuários. Três níveis: Básico, Intermediário e Empresarial." },
      { titulo: "Administradores e Licenças", conteudo: "Veja todos os admins cadastrados, seus planos, quantidade de usuários, valor da mensalidade e data de vencimento." },
      { titulo: "Ações por Admin", conteudo: "Use os ícones de ação: Calendário (+10 dias carência), Engrenagem (gerenciar módulos individualmente), Lixeira (remover acesso)." },
    ],
  },
};
