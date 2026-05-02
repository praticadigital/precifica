import React from "react";
import {
  AlertTriangle, ArrowRight, BadgeDollarSign, BarChart3, BookOpen,
  Calculator, CheckCircle2, CircleDollarSign, DollarSign, Factory,
  Flame, Lightbulb, Package, PieChart, Scale, ShieldAlert,
  Target, TrendingDown, TrendingUp, Zap
} from "lucide-react";

export interface LessonBlock {
  type: "text" | "highlight" | "example" | "tip" | "warning" | "formula" | "comparison" | "checklist";
  title?: string;
  content: string;
  items?: string[];
  icon?: React.ReactNode;
  left?: { label: string; items: string[] };
  right?: { label: string; items: string[] };
}

export interface LessonContent {
  titulo: string;
  blocos: LessonBlock[];
}

export const CONTEUDO_AULAS: Record<number, LessonContent[]> = {
  // ─── Curso 1: Fundamentos da Precificação ─────────────────────────
  1: [
    {
      titulo: "O que é preço de venda?",
      blocos: [
        {
          type: "text",
          title: "Preço não é só um número",
          content: "O preço de venda é o valor que o cliente paga pelo seu produto. Mas ele precisa cobrir TODOS os seus custos e ainda gerar lucro. Muitos empreendedores definem preço 'no olho' e acabam trabalhando no prejuízo sem perceber.",
          icon: <Target className="h-5 w-5 text-orange-500" />
        },
        {
          type: "formula",
          title: "A fórmula básica",
          content: "Preço de Venda = Custos Totais + Despesas + Lucro Desejado"
        },
        {
          type: "comparison",
          title: "Preço vs. Valor Percebido",
          content: "",
          left: {
            label: "💰 Preço",
            items: ["Quanto o cliente paga", "Definido pelo vendedor", "Baseado em custos reais", "Mensurável em R$"]
          },
          right: {
            label: "💎 Valor Percebido",
            items: ["Quanto o cliente acha que vale", "Definido pelo cliente", "Baseado em experiência", "Subjetivo e emocional"]
          }
        },
        {
          type: "tip",
          title: "Dica de Ouro",
          content: "Sempre que possível, aumente o valor percebido do seu produto (embalagem, apresentação, atendimento) ao invés de baixar o preço. Isso protege sua margem!"
        }
      ]
    },
    {
      titulo: "Custos Fixos vs Variáveis",
      blocos: [
        {
          type: "text",
          title: "Entenda a diferença",
          content: "Saber separar custos fixos de variáveis é essencial para precificar corretamente. Confundir os dois é o erro mais comum de quem começa.",
          icon: <Scale className="h-5 w-5 text-blue-500" />
        },
        {
          type: "comparison",
          title: "Fixos vs Variáveis",
          content: "",
          left: {
            label: "🏠 Custos Fixos",
            items: ["Aluguel do espaço", "Internet e telefone", "Salário fixo", "Softwares e assinaturas", "Existem mesmo sem produzir"]
          },
          right: {
            label: "📦 Custos Variáveis",
            items: ["Matéria-prima / Insumos", "Embalagens", "Comissão de vendas", "Taxa de cartão", "Só existem quando há produção"]
          }
        },
        {
          type: "example",
          title: "Exemplo prático",
          content: "Você paga R$ 1.500/mês de aluguel e produz 300 bolos. Logo, cada bolo precisa absorver R$ 5,00 só de aluguel. Se produzir 150 bolos, cada um absorve R$ 10,00. Por isso volume importa!"
        },
        {
          type: "warning",
          title: "Cuidado!",
          content: "Se você não inclui os custos fixos no preço do produto, está pagando para trabalhar. É o maior motivo de falência de pequenos negócios."
        }
      ]
    },
    {
      titulo: "A armadilha do preço do vizinho",
      blocos: [
        {
          type: "text",
          title: "Por que copiar preço é perigoso",
          content: "Olhar o preço do concorrente é útil para entender o mercado, mas NUNCA deve ser a base do seu preço. Cada negócio tem custos diferentes, estruturas diferentes e margens diferentes.",
          icon: <ShieldAlert className="h-5 w-5 text-red-500" />
        },
        {
          type: "warning",
          title: "A armadilha",
          content: "Seu concorrente pode estar no prejuízo e nem saber! Se você copia o preço dele, vai quebrar junto."
        },
        {
          type: "checklist",
          title: "Pergunte-se antes de comparar preços",
          content: "",
          items: [
            "Ele paga aluguel? O meu é mais caro ou mais barato?",
            "Ele tem funcionários? Quantos eu tenho?",
            "A matéria-prima dele é a mesma qualidade?",
            "Ele trabalha formalizado ou na informalidade?",
            "Qual o volume de produção dele vs. o meu?"
          ]
        },
        {
          type: "tip",
          title: "O que fazer então?",
          content: "Use o Precifica para calcular SEU custo real, definir SUA margem ideal e só depois compare com o mercado. Se seu preço ficou acima, busque reduzir custos ou aumentar valor percebido — nunca simplesmente copie."
        }
      ]
    }
  ],

  // ─── Curso 2: Margem vs Markup ─────────────────────────────────────
  2: [
    {
      titulo: "Entendendo a Margem de Lucro",
      blocos: [
        {
          type: "text",
          title: "O que é Margem de Lucro?",
          content: "Margem de lucro é a porcentagem do preço de venda que sobra como lucro DEPOIS de pagar todos os custos. É o indicador mais importante da saúde do seu negócio.",
          icon: <PieChart className="h-5 w-5 text-green-500" />
        },
        {
          type: "formula",
          title: "Como calcular",
          content: "Margem (%) = ((Preço de Venda - Custo Total) ÷ Preço de Venda) × 100"
        },
        {
          type: "example",
          title: "Na prática",
          content: "Bolo que custa R$ 30 para produzir e é vendido por R$ 50:\nMargem = ((50 - 30) ÷ 50) × 100 = 40%\nIsso significa que a cada R$ 1,00 que entra, R$ 0,40 é lucro."
        },
        {
          type: "highlight",
          title: "Margens saudáveis por setor",
          content: "",
          items: [
            "🍰 Confeitaria artesanal: 40% a 60%",
            "🍕 Alimentação (geral): 30% a 45%",
            "👗 Vestuário/Artesanato: 50% a 70%",
            "💄 Cosméticos naturais: 60% a 80%"
          ]
        }
      ]
    },
    {
      titulo: "Markup: O multiplicador do sucesso",
      blocos: [
        {
          type: "text",
          title: "O que é Markup?",
          content: "Markup é o índice multiplicador que você aplica sobre o custo para chegar ao preço de venda. Diferente da margem (que é sobre o preço final), o markup é sobre o custo.",
          icon: <TrendingUp className="h-5 w-5 text-emerald-500" />
        },
        {
          type: "formula",
          title: "Fórmula do Markup",
          content: "Markup = Preço de Venda ÷ Custo Total\nPreço de Venda = Custo × Markup"
        },
        {
          type: "example",
          title: "Exemplo",
          content: "Custo: R$ 30 → Preço: R$ 50\nMarkup = 50 ÷ 30 = 1,67\nOu seja, você multiplica o custo por 1,67 para chegar ao preço."
        },
        {
          type: "comparison",
          title: "Margem vs Markup — Nunca mais confunda!",
          content: "",
          left: {
            label: "📊 Margem",
            items: ["Base: Preço de venda", "Sempre menor que 100%", "40% margem ≠ 40% markup", "Usado em relatórios financeiros"]
          },
          right: {
            label: "✖️ Markup",
            items: ["Base: Custo do produto", "Pode ser maior que 100%", "Markup 1,67 = Margem 40%", "Usado na formação de preço"]
          }
        }
      ]
    },
    {
      titulo: "Exercício prático de cálculo",
      blocos: [
        {
          type: "text",
          title: "Vamos praticar!",
          content: "Aplique o que aprendeu nos cenários abaixo. Para cada produto, calcule a margem e o markup.",
          icon: <Calculator className="h-5 w-5 text-purple-500" />
        },
        {
          type: "example",
          title: "Cenário 1 — Brigadeiro Gourmet",
          content: "Custo por unidade: R$ 2,50 (insumos + embalagem + gás)\nPreço de venda: R$ 7,00\n\n✅ Margem = ((7 - 2,50) ÷ 7) × 100 = 64,3%\n✅ Markup = 7 ÷ 2,50 = 2,80"
        },
        {
          type: "example",
          title: "Cenário 2 — Bolo de Pote",
          content: "Custo por unidade: R$ 8,00\nPreço de venda: R$ 15,00\n\n✅ Margem = ((15 - 8) ÷ 15) × 100 = 46,7%\n✅ Markup = 15 ÷ 8 = 1,875"
        },
        {
          type: "tip",
          title: "Use o Precifica!",
          content: "No módulo de Produtos, o Precifica calcula automaticamente a margem e o markup de cada item. Basta cadastrar seus insumos e montar a receita — ele faz toda a matemática por você."
        }
      ]
    }
  ],

  // ─── Curso 3: Gestão de Gastos Ocultos ─────────────────────────────
  3: [
    {
      titulo: "O que são desperdícios invisíveis?",
      blocos: [
        {
          type: "text",
          title: "O inimigo silencioso do lucro",
          content: "Desperdícios invisíveis são custos que existem mas que você não percebe ou não contabiliza. Eles corroem sua margem lentamente, como um vazamento de água que só aparece na conta.",
          icon: <Flame className="h-5 w-5 text-red-500" />
        },
        {
          type: "checklist",
          title: "Os 6 desperdícios mais comuns",
          content: "",
          items: [
            "Ingredientes que sobram e são descartados",
            "Produtos que vencem no estoque",
            "Energia (forno ligado sem uso)",
            "Tempo perdido com processos desorganizados",
            "Produtos dados como 'cortesia' sem controle",
            "Avarias e quebras não registradas"
          ]
        },
        {
          type: "example",
          title: "Impacto real",
          content: "Se você desperdiça 10% dos insumos e sua margem é de 40%, precisa vender 25% a mais só para cobrir o desperdício. Em um faturamento de R$ 5.000/mês, isso é R$ 500 jogados fora."
        },
        {
          type: "tip",
          title: "Como combater",
          content: "Use o módulo de Avarias do Precifica para registrar TUDO que é perdido. Ao fim do mês, você terá um relatório claro de quanto está escapando."
        }
      ]
    },
    {
      titulo: "Como precificar perdas e avarias",
      blocos: [
        {
          type: "text",
          title: "Perdas fazem parte — mas precisam estar no preço",
          content: "Todo negócio tem perdas. O segredo não é eliminá-las completamente (impossível), mas incluí-las no cálculo do preço para que não corroam seu lucro.",
          icon: <TrendingDown className="h-5 w-5 text-amber-500" />
        },
        {
          type: "formula",
          title: "Fórmula do Gasto Oculto",
          content: "Custo Ajustado = Custo Original × (1 + % de perda estimada)\nSe perde 5%: Custo Ajustado = R$ 10 × 1,05 = R$ 10,50"
        },
        {
          type: "highlight",
          title: "Perdas típicas por segmento",
          content: "",
          items: [
            "🍰 Confeitaria: 3% a 8% (insumos perecíveis)",
            "🧵 Costura: 5% a 15% (retalhos de tecido)",
            "🧴 Cosméticos: 2% a 5% (envase e testes)",
            "🍕 Salgados/Lanches: 5% a 10% (preparo e sobras)"
          ]
        },
        {
          type: "tip",
          title: "No Precifica",
          content: "Ao lançar uma produção, use o campo 'Gasto Oculto' para adicionar uma porcentagem de perda. O sistema recalcula o custo unitário automaticamente."
        }
      ]
    },
    {
      titulo: "Otimizando sua ficha técnica",
      blocos: [
        {
          type: "text",
          title: "A ficha técnica é seu mapa do tesouro",
          content: "Uma ficha técnica bem feita lista TODOS os insumos, quantidades exatas e custos de cada produto. Sem ela, você está navegando no escuro.",
          icon: <BookOpen className="h-5 w-5 text-indigo-500" />
        },
        {
          type: "checklist",
          title: "Checklist da ficha técnica perfeita",
          content: "",
          items: [
            "Lista completa de insumos (inclusive os 'pequenos')",
            "Quantidades EXATAS em gramas/ml (use balança!)",
            "Custo atualizado de cada insumo",
            "Rendimento real da receita (quantas unidades produz)",
            "Custo de embalagem incluído",
            "Tempo de preparo documentado"
          ]
        },
        {
          type: "warning",
          title: "Erro clássico",
          content: "Ignorar insumos 'baratos' como óleo, temperos, papel manteiga e gás. Eles parecem insignificantes, mas somados podem representar 10-15% do custo total da receita."
        },
        {
          type: "tip",
          title: "Automatize com o Precifica",
          content: "Cadastre seus insumos com os preços de compra, monte a receita no módulo de Produtos e o sistema calcula o custo unitário exato. Quando o preço de um insumo mudar, basta atualizar e todos os produtos são recalculados."
        }
      ]
    }
  ],

  // ─── Curso 4: Planejamento Financeiro Básico ─────────────────────────
  4: [
    {
      titulo: "Gestão do Fluxo de Caixa",
      blocos: [
        {
          type: "text",
          title: "O coração financeiro do negócio",
          content: "O fluxo de caixa não é apenas anotar o que entra e sai. É entender QUANDO o dinheiro vai entrar e sair, para nunca ser pego de surpresa. Empresa não quebra por falta de lucro, quebra por falta de caixa.",
          icon: <BarChart3 className="h-5 w-5 text-emerald-500" />
        },
        {
          type: "comparison",
          title: "Lucro vs Caixa",
          content: "",
          left: {
            label: "💰 Lucro",
            items: ["Aparece no papel", "Receitas maiores que despesas", "Pode estar no estoque ou a receber"]
          },
          right: {
            label: "💵 Caixa",
            items: ["Dinheiro real no banco", "O que você tem para gastar hoje", "Essencial para pagar boletos"]
          }
        },
        {
          type: "tip",
          title: "Descasamento de Prazos",
          content: "Cuidado ao pagar o fornecedor em 10 dias e vender para o cliente em 30 dias (cartão/fiado). Esse intervalo de 20 dias exige 'capital de giro', senão você ficará sem dinheiro mesmo vendendo muito!"
        }
      ]
    },
    {
      titulo: "Reserva de Emergência",
      blocos: [
        {
          type: "text",
          title: "Por que você precisa de uma",
          content: "Imprevistos acontecem: a geladeira queima, o entregador bate a moto, ou as vendas caem por causa da chuva. A reserva de emergência é o que mantém seu negócio vivo nesses momentos sem precisar recorrer a empréstimos caros.",
          icon: <ShieldAlert className="h-5 w-5 text-indigo-500" />
        },
        {
          type: "formula",
          title: "Qual o tamanho ideal?",
          content: "Reserva Ideal = Seus Custos Fixos Mensais × 3 a 6 meses"
        },
        {
          type: "checklist",
          title: "Como construir a reserva?",
          content: "",
          items: [
            "Separe 5% a 10% do lucro líquido todo mês",
            "Corte despesas supérfluas (Gastos Ocultos!)",
            "Mantenha o dinheiro em conta com liquidez diária",
            "Não misture a reserva da empresa com a pessoal"
          ]
        }
      ]
    }
  ],

  // ─── Curso 5: Estratégias de Crescimento ───────────────────────────
  5: [
    {
      titulo: "Aumentando as Vendas (Upsell e Cross-sell)",
      blocos: [
        {
          type: "text",
          title: "Venda mais para quem já comprou",
          content: "É 5 vezes mais caro conquistar um novo cliente do que vender novamente para quem já compra de você. Estratégias de Upsell e Cross-sell ajudam a aumentar o Ticket Médio sem gastar mais com marketing.",
          icon: <TrendingUp className="h-5 w-5 text-purple-500" />
        },
        {
          type: "comparison",
          title: "Entenda a diferença",
          content: "",
          left: {
            label: "⬆️ Upsell (Upgrade)",
            items: ["Oferecer uma versão melhor/maior", "Ex: 'Por +R$ 2 leva o bolo G'", "Aumenta a margem direta"]
          },
          right: {
            label: "➕ Cross-sell (Complemento)",
            items: ["Oferecer produtos complementares", "Ex: 'Quer um refri para acompanhar?'", "Aumenta o mix vendido"]
          }
        },
        {
          type: "example",
          title: "A mágica matemática",
          content: "Se você tem 100 clientes e vende R$ 30 para cada, fatura R$ 3.000. Se usar Cross-sell para fazer cada um gastar apenas +R$ 5 (uma bebida, um doce), seu faturamento sobe para R$ 3.500 sem nenhum cliente novo!"
        }
      ]
    },
    {
      titulo: "Fidelização e Recompra",
      blocos: [
        {
          type: "text",
          title: "Clientes que retornam = Lucro garantido",
          content: "O lucro real de um negócio não vem da primeira venda, mas sim da 2ª, 3ª, 4ª vez que o cliente volta. Focar em fidelização é construir previsibilidade de receita.",
          icon: <Zap className="h-5 w-5 text-amber-500" />
        },
        {
          type: "checklist",
          title: "Estratégias para fidelizar",
          content: "",
          items: [
            "Atendimento surpreendente e rápido",
            "Programa de fidelidade simples (Compre 10 ganhe 1)",
            "Mensagens pós-venda (Ex: 'Gostou do bolo?')",
            "Lembrar do aniversário do cliente (Use o Precifica!)"
          ]
        },
        {
          type: "tip",
          title: "O Cadastro é Rei",
          content: "No PDV do Precifica, acostume-se a vincular a venda ao Cliente. Com o histórico, você sabe o que ele mais gosta e pode oferecer de forma ativa pelo WhatsApp."
        }
      ]
    }
  ]
};
