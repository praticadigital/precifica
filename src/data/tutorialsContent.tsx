import React from "react";

export interface TutorialSection {
  titulo: string;
  conteudo: string;
  dicas?: string[];
}

export interface PageTutorialData {
  titulo: string;
  resumo: string;
  secoes: TutorialSection[];
}

export const TUTORIALS: Record<string, PageTutorialData> = {
  dashboard: {
    titulo: "Painel de Controle",
    resumo: "Visão consolidada do desempenho financeiro do seu negócio com gráficos, indicadores e rankings.",
    secoes: [
      {
        titulo: "Cards de Resumo (Topo)",
        conteudo: "Os 5 cards principais mostram: Faturamento (total recebido no período), Custo de Produção (quanto gastou em matéria-prima), Avarias (prejuízo com perdas), Despesas Operacionais (aluguel, conta de luz, etc.) e Resultado Líquido (lucro ou prejuízo real).",
        dicas: ["O Resultado Líquido é a métrica mais importante — se estiver negativo, você está no prejuízo."]
      },
      {
        titulo: "Seletor de Período",
        conteudo: "Use os filtros no topo para alternar entre: Semana Atual (dia a dia), Comparativo Semanal (semanas 1-4 do mês), Mês (dia a dia), Comparativo Mensal (mês a mês) e Anual. Também é possível filtrar por Operação/Filial.",
        dicas: ["O comparativo mensal é ideal para identificar tendências de crescimento ou queda."]
      },
      {
        titulo: "KPIs (Ticket Médio, Margem, Markup)",
        conteudo: "Ticket Médio: valor médio por venda. Margem de Lucro: percentual do preço que é lucro. Markup: multiplicador aplicado sobre o custo. Passe o mouse sobre cada card para ver a explicação detalhada.",
      },
      {
        titulo: "Gráfico de Faturamento",
        conteudo: "Mostra a tendência de faturamento no período selecionado em barras. Passe o mouse sobre cada barra para ver o valor exato.",
      },
      {
        titulo: "Top Produtos e VIP Clientes",
        conteudo: "Rankings dos produtos que mais faturam e dos clientes que mais compram no período.",
      },
      {
        titulo: "Composição de Gastos e Formas de Recebimento",
        conteudo: "Gráficos de pizza que mostram para onde vai seu dinheiro (produção, avarias, operacional) e como seus clientes pagam (dinheiro, cartão, fiado, etc.).",
      },
      {
        titulo: "Exportar PDF",
        conteudo: "O botão 'Exportar PDF' gera um relatório em PDF com o resumo de desempenho do período selecionado.",
      },
      {
        titulo: "Análise por IA",
        conteudo: "O botão 'ANÁLISE POR IA' abre um consultor inteligente que analisa seus dados e oferece sugestões personalizadas para melhorar seu negócio.",
      },
      {
        titulo: "Abas Vendas e Produção",
        conteudo: "As abas 'Vendas' e 'Produção' mostram rankings de desempenho por colaborador: quem mais vendeu e quem mais produziu no período.",
      }
    ]
  },

  insumos: {
    titulo: "Insumos",
    resumo: "Gerencie suas matérias-primas, registre compras e acompanhe o preço médio de cada item.",
    secoes: [
      {
        titulo: "Botão 'Novo Insumo'",
        conteudo: "Cadastra uma nova matéria-prima. Informe o nome (ex: Farinha de Trigo) e a unidade base de consumo (grama, mililitro ou unidade). A unidade base é como você mede o insumo nas receitas.",
        dicas: ["Use 'g' para itens pesados (farinha, açúcar), 'ml' para líquidos (leite, óleo) e 'un' para itens contados (ovos, embalagens)."]
      },
      {
        titulo: "Botão 'Lançar Compra'",
        conteudo: "Registra a compra de um insumo. Você pode informar a marca, quantidade, unidade de compra (kg, L, etc.) e o valor pago. O sistema converte automaticamente para a unidade base.",
        dicas: ["Você pode escolher entre informar o 'Valor Total Pago' ou o 'Valor Unitário' por unidade de compra.", "Marcas são sugeridas com base em compras anteriores."]
      },
      {
        titulo: "Cards de Insumos",
        conteudo: "Cada card mostra o nome do insumo e o preço médio por unidade base (média ponderada de todas as compras). O botão 'Compra' registra uma nova compra diretamente para aquele insumo.",
      },
      {
        titulo: "Histórico de Compras",
        conteudo: "O botão 'Histórico' expande a lista das últimas 10 compras daquele insumo, mostrando data, marca, quantidade e valor. Compras antigas podem ser excluídas individualmente.",
      },
      {
        titulo: "Excluir Insumo",
        conteudo: "O ícone de lixeira no canto do card exclui o insumo e todas as suas compras. Cuidado: isso afetará receitas que usam esse insumo.",
      }
    ]
  },

  produtos: {
    titulo: "Catálogo de Produtos",
    resumo: "Cadastre seus produtos acabados, monte receitas com insumos e calcule o custo unitário automaticamente.",
    secoes: [
      {
        titulo: "Botão 'Novo Produto'",
        conteudo: "Cria um novo produto no catálogo. Informe nome, SKU (código opcional), categoria, descrição, preço de venda sugerido e estoque mínimo. O tipo pode ser 'Próprio' (fabricado) ou 'Revenda' (comprado pronto).",
      },
      {
        titulo: "Receita / Ficha Técnica",
        conteudo: "Para produtos próprios, monte a receita clicando no botão 'Receita'. Adicione os insumos e suas quantidades. O campo 'Rendimento' indica quantas unidades a receita produz. O custo unitário é calculado automaticamente.",
        dicas: ["O custo se atualiza automaticamente quando você registra novas compras de insumos com preços diferentes."]
      },
      {
        titulo: "Preço Sugerido",
        conteudo: "O preço de venda sugerido é usado como padrão no PDV. Ele é pré-preenchido automaticamente quando você adiciona o produto ao carrinho de vendas.",
      },
      {
        titulo: "Exibir na Loja",
        conteudo: "Ative 'Exibir na Loja' para que o produto apareça no catálogo público de pedidos online. Você pode adicionar uma imagem para exibição.",
      }
    ]
  },

  producao: {
    titulo: "Produção / Fábrica",
    resumo: "Lance produções, gerencie estoque por lote e acompanhe o histórico de fabricação.",
    secoes: [
      {
        titulo: "Lançar Produção",
        conteudo: "Registra uma nova produção. Selecione o produto, informe a quantidade produzida e o lote (gerado automaticamente ou manual). O custo unitário é calculado a partir da receita do produto.",
        dicas: ["O campo 'Gasto Oculto' permite adicionar um percentual ou valor fixo extra ao custo para cobrir desperdícios e perdas."]
      },
      {
        titulo: "Estoque Atual",
        conteudo: "Mostra todos os lotes com estoque disponível. Cada card mostra produto, lote, quantidade restante, custo unitário e data de validade (se aplicável).",
        dicas: ["Lotes com validade próxima aparecem destacados em amarelo/vermelho no Dashboard."]
      },
      {
        titulo: "Transferir Estoque",
        conteudo: "Permite transferir unidades de um lote de uma operação/filial para outra. Útil para quem tem fábrica e loja separadas.",
      },
      {
        titulo: "Histórico de Produção",
        conteudo: "Lista todas as produções realizadas com filtros por período. Útil para análise de volume e custos ao longo do tempo.",
      },
      {
        titulo: "Indicadores de Produção",
        conteudo: "Métricas consolidadas: total produzido, custo médio, produtos mais fabricados e eficiência por operador.",
      }
    ]
  },

  revenda: {
    titulo: "Compras / Revenda",
    resumo: "Registre a entrada de produtos comprados prontos para revenda, com controle de estoque e custo.",
    secoes: [
      {
        titulo: "Nova Compra de Revenda",
        conteudo: "Selecione um produto do tipo 'Revenda', informe a quantidade comprada, o custo unitário de aquisição e a data. O estoque é atualizado automaticamente.",
        dicas: ["O custo de aquisição é fundamental para o cálculo correto da margem de lucro na revenda."]
      },
      {
        titulo: "Estoque de Revenda",
        conteudo: "Mostra os lotes de produtos de revenda com estoque disponível, similar ao estoque de produção.",
      },
      {
        titulo: "Histórico de Entradas",
        conteudo: "Lista todas as compras de revenda realizadas com detalhes de custo, quantidade e data.",
      }
    ]
  },

  vendas: {
    titulo: "Ponto de Venda (PDV)",
    resumo: "Interface de caixa rápido para registrar vendas. Funciona como um PDV profissional com carrinho, busca e formas de pagamento.",
    secoes: [
      {
        titulo: "Grade de Produtos",
        conteudo: "A área principal mostra todos os produtos cadastrados em formato de grade visual. Clique em um produto para adicioná-lo ao carrinho. Produtos esgotados aparecem desabilitados.",
        dicas: ["Use a barra de busca para encontrar produtos por nome ou SKU.", "Filtre por categoria para encontrar mais rápido."]
      },
      {
        titulo: "Carrinho (lateral direita)",
        conteudo: "O carrinho mostra os produtos selecionados. Use os botões + e - para ajustar quantidade. O preço unitário pode ser editado diretamente. O total é calculado automaticamente.",
        dicas: ["No celular, toque no botão flutuante na parte inferior para abrir o carrinho."]
      },
      {
        titulo: "Formas de Pagamento",
        conteudo: "Três opções: 'À Vista' (recebido na hora), 'A Prazo/Fiado' (com data de vencimento) e 'Parcelado' (divide em parcelas com datas). Para vendas a prazo, é obrigatório vincular um cliente.",
      },
      {
        titulo: "Vincular Cliente",
        conteudo: "Selecione um cliente cadastrado para vincular à venda. Útil para controle de fiado e relatórios por cliente.",
      },
      {
        titulo: "Botão 'Finalizar Venda'",
        conteudo: "Confirma a venda. O estoque é baixado automaticamente (FIFO — primeiro que entrou, primeiro que sai). Os insumos também são baixados proporcionalmente conforme a receita.",
      },
      {
        titulo: "Modo Tela Cheia",
        conteudo: "O ícone de expandir (canto superior direito) ativa o modo tela cheia, ideal para uso em tablets e totens de autoatendimento.",
      },
      {
        titulo: "Histórico de Vendas",
        conteudo: "A aba 'Histórico' lista todas as vendas com filtros por produto, status (pago/pendente), período e operação. Administradores podem ver o lucro líquido de cada venda e excluir registros.",
      }
    ]
  },

  pedidos: {
    titulo: "Gestão de Pedidos",
    resumo: "Gerencie pedidos dos clientes em um painel Kanban visual. Acompanhe do recebimento até a entrega.",
    secoes: [
      {
        titulo: "Painel Kanban",
        conteudo: "Os pedidos são organizados em colunas por status: Novo, Confirmado, Em Preparo, Pronto e Entregue. Arraste ou use os botões para mover pedidos entre colunas.",
      },
      {
        titulo: "Novo Pedido Manual",
        conteudo: "O botão 'Novo Pedido' permite criar pedidos manualmente informando: nome do cliente, telefone, endereço, produtos e quantidades. O número do pedido é gerado automaticamente.",
      },
      {
        titulo: "Detalhes do Pedido",
        conteudo: "Clique em um pedido para ver todos os detalhes: itens, valores, data do pedido, data de entrega proposta e notas do operador.",
      },
      {
        titulo: "Loja Pública",
        conteudo: "Configure sua loja pública em Ajustes para que clientes façam pedidos diretamente pelo link. Os pedidos chegam automaticamente no painel.",
      },
      {
        titulo: "Vinculação Automática",
        conteudo: "Quando você registra uma venda para um cliente que tem pedido pendente, o sistema marca automaticamente o pedido como 'Entregue'.",
      }
    ]
  },

  despesas: {
    titulo: "Despesas Operacionais",
    resumo: "Registre e categorize todas as despesas do negócio para ter uma visão real do lucro líquido.",
    secoes: [
      {
        titulo: "Lançar Despesa",
        conteudo: "Informe a data, descrição, categoria (aluguel, energia, transporte, etc.), operação/filial e o valor. A despesa é automaticamente incluída no cálculo do Dashboard.",
      },
      {
        titulo: "Categorias de Despesa",
        conteudo: "Crie categorias personalizadas para organizar suas despesas. Ex: Aluguel, Energia, Internet, Combustível, Embalagens, etc.",
        dicas: ["Categorias bem definidas ajudam a identificar onde mais se gasta e onde é possível economizar."]
      },
      {
        titulo: "Histórico de Despesas",
        conteudo: "Lista todas as despesas com filtros por período, categoria e operação. Útil para análises mensais e anuais.",
      },
      {
        titulo: "Resumo / Indicadores",
        conteudo: "Visão consolidada das despesas por categoria e período, com gráficos de distribuição.",
      }
    ]
  },

  recebimentos: {
    titulo: "Contas a Receber",
    resumo: "Acompanhe vendas a prazo pendentes de pagamento e registre recebimentos.",
    secoes: [
      {
        titulo: "Lista de Pendências",
        conteudo: "Mostra todas as vendas com status 'Pendente'. Cada registro exibe o produto, cliente, valor, data da venda e data de vencimento.",
      },
      {
        titulo: "Confirmar Recebimento",
        conteudo: "O botão 'Confirmar Pagamento' marca a venda como paga e registra a data do recebimento. O valor entra no faturamento do Dashboard.",
        dicas: ["Vendas vencidas aparecem destacadas. Fique atento para cobrar seus clientes!"]
      },
      {
        titulo: "Recebimento Parcial",
        conteudo: "É possível receber um valor parcial de uma venda a prazo. O saldo restante continua pendente com nova data de vencimento.",
      }
    ]
  },

  avarias: {
    titulo: "Avarias",
    resumo: "Registre perdas, quebras e desperdícios para ter controle real do custo do negócio.",
    secoes: [
      {
        titulo: "Registrar Avaria",
        conteudo: "Selecione o produto, informe a quantidade perdida e o motivo (ex: vencimento, quebra, furto). O custo é calculado automaticamente com base no custo do lote.",
        dicas: ["Registrar avarias é essencial para um cálculo correto do lucro. Perdas não registradas distorcem completamente os indicadores."]
      },
      {
        titulo: "Histórico de Avarias",
        conteudo: "Lista todas as avarias registradas com detalhes de produto, quantidade, custo do prejuízo e motivo.",
      }
    ]
  },

  auditoria: {
    titulo: "Auditoria Antifurto",
    resumo: "Compare o estoque do sistema com o estoque físico real para identificar desvios e furtos.",
    secoes: [
      {
        titulo: "Nova Auditoria",
        conteudo: "Selecione a operação/filial e informe a contagem física de cada produto. O sistema calcula automaticamente a divergência (diferença entre estoque do sistema e contagem real).",
      },
      {
        titulo: "Relatório de Divergências",
        conteudo: "Mostra quanto dinheiro foi perdido em desvios. Divergências negativas indicam possível furto, desperdício não registrado ou erro de contagem.",
        dicas: ["Faça auditorias semanais para detectar problemas rapidamente.", "Divergências recorrentes no mesmo produto merecem investigação."]
      }
    ]
  },

  clientes: {
    titulo: "Clientes",
    resumo: "Cadastre e gerencie sua base de clientes com informações de contato e documentos.",
    secoes: [
      {
        titulo: "Novo Cliente",
        conteudo: "Cadastre clientes com nome, tipo (direto ou revenda), tipo de pessoa (PF ou PJ), documento (CPF/CNPJ), razão social, email, telefone, endereço e contato.",
        dicas: ["Clientes cadastrados permitem vendas a prazo/fiado e relatórios por cliente no Dashboard."]
      },
      {
        titulo: "Lista de Clientes",
        conteudo: "Mostra todos os clientes cadastrados com busca por nome. Clique para editar ou excluir.",
      }
    ]
  },

  impostos: {
    titulo: "Impostos e Notas Fiscais",
    resumo: "Gerencie notas fiscais de entrada e calcule a carga tributária do seu negócio.",
    secoes: [
      {
        titulo: "Registrar Nota Fiscal",
        conteudo: "Cadastre notas fiscais de entrada com data de emissão, número, emissor, CNPJ, valor total e descrição.",
      },
      {
        titulo: "Simulador de Impostos",
        conteudo: "Calcule automaticamente a estimativa de impostos sobre o faturamento com base no regime tributário (Simples Nacional, MEI, etc.).",
      }
    ]
  },

  ajustes: {
    titulo: "Ajustes",
    resumo: "Configurações gerais do sistema: backup, sincronização, dados da empresa e loja online.",
    secoes: [
      {
        titulo: "Backup e Restauração",
        conteudo: "Exporte todos os dados do sistema em um arquivo JSON para backup. Importe um backup anterior para restaurar os dados.",
        dicas: ["Faça backups regulares! Os dados ficam armazenados localmente no navegador e podem ser perdidos se o cache for limpo."]
      },
      {
        titulo: "Sincronização com Supabase",
        conteudo: "Se configurado, sincroniza os dados locais com o servidor na nuvem. Permite acesso de múltiplos dispositivos e colaboradores.",
      },
      {
        titulo: "Dados da Empresa",
        conteudo: "Configure o nome e logo da empresa que aparecem nos relatórios PDF e na interface do sistema.",
      },
      {
        titulo: "Configuração da Loja Online",
        conteudo: "Defina o slug (endereço), nome, descrição e mensagem de boas-vindas da sua loja pública de pedidos. Ative/desative o recebimento de pedidos.",
      }
    ]
  },

  usuarios: {
    titulo: "Gerenciar Equipe",
    resumo: "Cadastre colaboradores, defina papéis (vendedor, operador) e controle permissões de acesso.",
    secoes: [
      {
        titulo: "Adicionar Usuário",
        conteudo: "Cadastre novos colaboradores com email e senha. Defina o papel: Vendedor (só acessa PDV), Operador (só acessa Produção) ou Admin (acesso total).",
      },
      {
        titulo: "Permissões",
        conteudo: "Cada papel tem permissões diferentes. Vendedores só veem o PDV. Operadores só veem a produção. Admins acessam tudo incluindo relatórios financeiros.",
        dicas: ["Nunca dê acesso admin para colaboradores que não precisam ver informações financeiras."]
      }
    ]
  },

  master: {
    titulo: "Painel Master",
    resumo: "Painel exclusivo do administrador master para gerenciamento de assinantes, planos e configurações do sistema SaaS.",
    secoes: [
      {
        titulo: "Gerenciar Assinantes",
        conteudo: "Lista todos os assinantes da plataforma com status de pagamento, plano atual e data de expiração.",
      },
      {
        titulo: "Configurar Planos",
        conteudo: "Defina os planos disponíveis (Básico, Intermediário, Empresarial) com preços, módulos incluídos e limite de usuários.",
      }
    ]
  },

  aprendizado: {
    titulo: "Academia Precifica",
    resumo: "Cursos e tutoriais sobre gestão financeira, precificação e controle de custos.",
    secoes: [
      {
        titulo: "Trilha de Conhecimento",
        conteudo: "Clique em um módulo para abrir a lista de aulas. Cada módulo contém 3 aulas com conteúdo visual e exercícios práticos.",
      },
      {
        titulo: "Progresso",
        conteudo: "O card 'Seu Progresso' mostra quantas aulas você completou. Marque cada aula como concluída para avançar na trilha.",
      },
      {
        titulo: "Continuar Estudos",
        conteudo: "O botão 'Continuar Estudos' abre automaticamente o primeiro módulo que tem aulas pendentes.",
      }
    ]
  }
};
