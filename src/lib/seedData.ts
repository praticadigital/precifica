import { db } from "./db";

const INSUMOS_SEED = [
  { nome: "Farinha de Trigo", unidade: "g" },
  { nome: "Açúcar Refinado", unidade: "g" },
  { nome: "Manteiga sem Sal", unidade: "g" },
  { nome: "Ovos Brancos", unidade: "un" },
  { nome: "Leite Integral", unidade: "ml" },
  { nome: "Fermento Químico", unidade: "g" },
  { nome: "Chocolate em Pó 50%", unidade: "g" },
  { nome: "Essência de Baunilha", unidade: "ml" },
  { nome: "Sal Refinado", unidade: "g" },
  { nome: "Óleo de Soja", unidade: "ml" },
];

const PRODUTOS_SEED = [
  { nome: "Bolo de Cenoura", categoria: "Bolos", precoVendaSugerido: 45.00, estoqueMinimo: 150, tipoCardapio: "simples" },
  { nome: "Bolo de Chocolate", categoria: "Bolos", precoVendaSugerido: 55.00, estoqueMinimo: 100, tipoCardapio: "simples" },
  { nome: "Cookie de Baunilha", categoria: "Biscoitos", precoVendaSugerido: 8.50, estoqueMinimo: 500, tipoCardapio: "simples" },
  { nome: "Brownie Tradicional", categoria: "Doces", precoVendaSugerido: 12.00, estoqueMinimo: 300, tipoCardapio: "simples" },
  { nome: "Pão de Mel", categoria: "Doces", precoVendaSugerido: 7.00, estoqueMinimo: 200, tipoCardapio: "simples" },
  // Delivery / Lanchonete
  {
    nome: "Pizza Calabresa", categoria: "Pizzas", precoVendaSugerido: 39.90,
    tipoCardapio: "pizza", maxSabores: 2,
    tamanhos: [
      { nome: "Broto", preco: 29.90 },
      { nome: "Média", preco: 39.90 },
      { nome: "Grande", preco: 49.90 },
      { nome: "Gigante", preco: 59.90 },
    ],
    gruposAdicionais: [
      { nome: "Borda Recheada", minSelecao: 0, maxSelecao: 1, itens: [
        { nome: "Catupiry", preco: 5.00 },
        { nome: "Cheddar", preco: 5.00 },
        { nome: "Chocolate", preco: 6.00 },
      ]},
    ],
  },
  {
    nome: "Açaí na Tigela", categoria: "Açaí", precoVendaSugerido: 18.00,
    tipoCardapio: "montavel",
    tamanhos: [
      { nome: "300ml", preco: 14.00 },
      { nome: "500ml", preco: 18.00 },
      { nome: "700ml", preco: 24.00 },
    ],
    gruposAdicionais: [
      { nome: "Frutas (até 3)", minSelecao: 0, maxSelecao: 3, itens: [
        { nome: "Banana", preco: 0 },
        { nome: "Morango", preco: 0 },
        { nome: "Kiwi", preco: 2.00 },
        { nome: "Manga", preco: 0 },
      ]},
      { nome: "Coberturas", minSelecao: 0, maxSelecao: 2, itens: [
        { nome: "Leite Condensado", preco: 2.00 },
        { nome: "Granola", preco: 1.50 },
        { nome: "Paçoca", preco: 2.00 },
        { nome: "Leite em Pó", preco: 1.50 },
        { nome: "Chocolate Granulado", preco: 2.00 },
      ]},
    ],
  },
  {
    nome: "X-Burger Especial", categoria: "Lanches", precoVendaSugerido: 22.00,
    tipoCardapio: "simples",
    gruposAdicionais: [
      { nome: "Extras", minSelecao: 0, maxSelecao: 5, itens: [
        { nome: "Bacon Extra", preco: 4.00 },
        { nome: "Ovo", preco: 2.00 },
        { nome: "Cheddar Extra", preco: 3.00 },
        { nome: "Catupiry", preco: 3.00 },
      ]},
    ],
  },
  { nome: "Pastel de Carne", categoria: "Salgados", precoVendaSugerido: 8.00, tipoCardapio: "simples" },
];

const CLIENTES_SEED = [
  { nome: "Café do Ponto", tipo: "revenda", tipoPessoa: "PJ", rua: "Av. Paulista", numero: "1000", bairro: "Bela Vista", cidade: "São Paulo", estado: "SP", horarioInicio: "07:00", horarioFim: "19:00", recebimentoInicio: "08:00", recebimentoFim: "11:00", latitude: -23.5611, longitude: -46.6558 },
  { nome: "Padaria Central", tipo: "revenda", tipoPessoa: "PJ", rua: "Rua Direita", numero: "50", bairro: "Centro", cidade: "São Paulo", estado: "SP", horarioInicio: "06:00", horarioFim: "22:00", recebimentoInicio: "07:00", recebimentoFim: "10:00", latitude: -23.5489, longitude: -46.6388 },
  { nome: "Maria Silva", tipo: "direto", tipoPessoa: "PF", rua: "Rua Augusta", numero: "1500", bairro: "Consolação", cidade: "São Paulo", estado: "SP", latitude: -23.5575, longitude: -46.6617 },
  { nome: "João Oliveira", tipo: "direto", tipoPessoa: "PF", rua: "Alameda Santos", numero: "200", bairro: "Jardins", cidade: "São Paulo", estado: "SP", latitude: -23.5694, longitude: -46.6483 },
  { nome: "Restaurante Sabor", tipo: "revenda", tipoPessoa: "PJ", rua: "Rua dos Pinheiros", numero: "400", bairro: "Pinheiros", cidade: "São Paulo", estado: "SP", horarioInicio: "11:00", horarioFim: "23:00", recebimentoInicio: "09:00", recebimentoFim: "11:30", latitude: -23.5672, longitude: -46.6853 },
];

const USUARIOS_SEED = [
  { full_name: "Ricardo Admin", email: "admin@demo.com", role: "admin" },
  { full_name: "Fernanda Vendas", email: "vendas@demo.com", role: "vendedor" },
  { full_name: "Carlos Produção", email: "fabrica@demo.com", role: "operacao" },
];

const OPERACOES_SEED = [
  { nome: "Loja Principal", tipo: "loja" },
  { nome: "Fábrica Central", tipo: "fabrica" },
  { nome: "Quiosque Shopping", tipo: "loja" },
];

export async function seedDatabase() {
  console.log("Iniciando semeadura de dados LOCAIS (Modo Demo)...");
  
  // Limpa o banco antes de popular para evitar duplicatas e garantir integridade
  await clearDatabase();
  
  localStorage.setItem("precifica_demo_active", "true");
  
  const savedUser = localStorage.getItem("precifica_user");
  const activeUser = savedUser ? JSON.parse(savedUser) : { id: "demo_user" };
  const userId = activeUser.id || "demo_user";

  // 1. Usuários (Perfis locais)
  console.log("Adicionando usuários da equipe...");
  for (const u of USUARIOS_SEED) {
    await db.perfis.add({
      id: `demo_${u.role}_${Math.random().toString(36).substr(2, 5)}`,
      ...u,
      updated_at: Date.now()
    });
  }

  // 2. Operações (Filiais)
  console.log("Configurando filiais e fábricas...");
  const operacaoIds: number[] = [];
  for (const op of OPERACOES_SEED) {
    const id = await db.operacoes.add({
      ...op,
      createdAt: Date.now(),
      synced: 1
    } as any);
    operacaoIds.push(id);
  }

  // 3. Insumos
  console.log("Adicionando Insumos...");
  const insumoIds: number[] = [];
  for (const item of INSUMOS_SEED) {
    const id = await db.insumos.add({
      ...item,
      // @ts-ignore
      unidade: item.unidade,
      synced: 1
    });
    insumoIds.push(id);
  }

  // 4. Compras
  for (const insumoId of insumoIds) {
    for (let i = 0; i < 3; i++) {
       await db.compras.add({
         insumoId,
         quantidade: 1000 + Math.floor(Math.random() * 5000),
         preco: 10 + Math.floor(Math.random() * 40),
         data: Math.floor(Date.now() - (Math.random() * 30 * 24 * 60 * 60 * 1000)),
         synced: 1
       });
    }
  }

  // 5. Produtos e Receitas
  const produtoIds: number[] = [];
  for (const [idx, p] of PRODUTOS_SEED.entries()) {
    const pId = await db.produtos.add({
      ...p,
      checklistQualidade: idx === 0 ? [
        "Temperatura controlada",
        "Vedação a vácuo ok",
        "Cor padrão do lote",
        "Sem presença de ar"
      ] : undefined,
      synced: 1
    });
    produtoIds.push(pId);

    const itensReceita = [];
    const randomInsumos = [...insumoIds].sort(() => 0.5 - Math.random()).slice(0, 4);
    for (const insumoId of randomInsumos) {
      itensReceita.push({ insumoId, quantidade: 50 + (Math.random() * 200) });
    }

    await db.receitas.add({
      produtoId: pId,
      rendimento: 10 + Math.floor(Math.random() * 10),
      itens: itensReceita,
      synced: 1
    });
  }

  // 6. Produções
  const producoesIds: number[] = [];
  console.log("Gerando produções e lotes...");
  for (const pId of produtoIds) {
    for (let i = 0; i < 15; i++) {
      const qtd = 100 + Math.floor(Math.random() * 100);
      const dataProducao = Date.now() - (Math.random() * 45 * 24 * 60 * 60 * 1000);
      
      const id = await db.producoes.add({
        produtoId: pId,
        usuarioId: userId,
        operacaoId: operacaoIds[1], // Fábrica Central
        lote: `LOTE-${new Date(dataProducao).getFullYear()}${(i + pId * 10).toString().padStart(3, '0')}`,
        quantidade: qtd,
        custoUnitario: 5 + Math.floor(Math.random() * 10),
        custoTotal: Math.floor(qtd * (5 + Math.random() * 10)),
        data: Math.floor(dataProducao),
        validade: Math.floor(dataProducao + (30 * 24 * 60 * 60 * 1000)),
        estoqueRestante: qtd,
        synced: 1
      });
      producoesIds.push(id);
    }
  }

  // 7. Clientes
  const clienteIds: number[] = [];
  for (const c of CLIENTES_SEED) {
    const id = await db.clientes.add({
      ...c,
      // @ts-ignore
      tipo: c.tipo,
      synced: 1
    });
    clienteIds.push(id);
  }

  // 8. Vendas
  console.log("Gerando vendas robustas...");
  for (let i = 0; i < 400; i++) {
    const pId = produtoIds[Math.floor(Math.random() * produtoIds.length)];
    const cliId = clienteIds[Math.floor(Math.random() * clienteIds.length)];
    
    const lotesDoProduto = await db.producoes
      .where("produtoId")
      .equals(pId)
      .and(p => p.estoqueRestante > 0)
      .toArray();
    
    if (lotesDoProduto.length === 0) continue;
    
    const lote = lotesDoProduto[Math.floor(Math.random() * lotesDoProduto.length)];
    const qtdVenda = 1 + Math.floor(Math.random() * 10);
    const finalQtd = Math.min(qtdVenda, lote.estoqueRestante);
    
    const dataVenda = Date.now() - (Math.random() * 60 * 24 * 60 * 60 * 1000);
    const preco = 30 + (Math.random() * 60);
    const isPendente = Math.random() > 0.85; 
    const metodoEscolhido = isPendente ? "prazo" : ["Dinheiro", "PIX", "Cartão"][Math.floor(Math.random() * 3)];

    await db.vendas.add({
      produtoId: pId,
      usuarioId: userId,
      producaoId: lote.id!,
      clienteId: cliId,
      operacaoId: operacaoIds[0], // Loja Principal
      modo: Math.random() > 0.7 ? "revenda" : "direta",
      quantidade: finalQtd,
      precoUnitario: Math.floor(preco),
      total: Math.floor(finalQtd * preco),
      data: Math.floor(dataVenda),
      formaPagamento: metodoEscolhido,
      statusPagamento: isPendente ? "pendente" : "pago",
      dataPagamento: isPendente ? undefined : Math.floor(dataVenda),
      synced: 1
    });

    await db.producoes.update(lote.id!, {
      estoqueRestante: lote.estoqueRestante - finalQtd,
      synced: 1
    });
  }

  // 9. Pedidos (Novidade!)
  console.log("Simulando pedidos com vários status...");
  const statuses: any[] = ["novo", "confirmado", "em_preparo", "pronto", "em_rota", "entregue", "cancelado"];
  for (let i = 0; i < 50; i++) {
    const pId = produtoIds[Math.floor(Math.random() * produtoIds.length)];
    const prod = PRODUTOS_SEED[produtoIds.indexOf(pId)];
    const qtd = 1 + Math.floor(Math.random() * 5);
    const total = qtd * (prod?.precoVendaSugerido || 40);

    const cliIdx = Math.floor(Math.random() * CLIENTES_SEED.length);
    const cli = CLIENTES_SEED[cliIdx];

    await db.pedidos.add({
      numero: `PED-${(i + 1).toString().padStart(4, '0')}`,
      status: statuses[Math.floor(Math.random() * statuses.length)],
      nomeCliente: cli.nome,
      clienteId: clienteIds[cliIdx],
      dataPedido: Date.now() - (Math.random() * 7 * 24 * 60 * 60 * 1000),
      total,
      itens: [{
        produtoId: pId,
        nomeProduto: prod?.nome || "Produto",
        precoUnitario: prod?.precoVendaSugerido || 40,
        quantidade: qtd,
        subtotal: total
      }],
      ruaEntrega: cli.rua,
      numeroEntrega: cli.numero,
      bairroEntrega: cli.bairro,
      cidadeEntrega: cli.cidade,
      estadoEntrega: cli.estado,
      latitudeEntrega: cli.latitude,
      longitudeEntrega: cli.longitude,
      sequenciaRota: i,
      synced: 1
    });
  }

  // 10. Inspeções de Qualidade
  console.log("Gerando registros de qualidade...");
  for (let i = 0; i < 30; i++) {
    const prodRef = producoesIds[Math.floor(Math.random() * producoesIds.length)];
    await db.qualidade.add({
      producaoId: prodRef,
      data: Date.now() - (Math.random() * 20 * 24 * 60 * 60 * 1000),
      status: Math.random() > 0.85 ? (Math.random() > 0.5 ? "reprovado" : "alerta") : "aprovado",
      checklist: [
        { item: "Embalagem íntegra", ok: true },
        { item: "Data de validade visível", ok: true },
        { item: "Aspecto visual padrão", ok: Math.random() > 0.1 },
        { item: "Peso/Volume correto", ok: true }
      ],
      usuarioId: userId,
      synced: 1
    });
  }

  // 11. Avarias
  console.log("Simulando desperdícios (avarias)...");
  for (let i = 0; i < 40; i++) {
    const pId = produtoIds[Math.floor(Math.random() * produtoIds.length)];
    const lotesDoProduto = await db.producoes.where("produtoId").equals(pId).toArray();
    const lote = lotesDoProduto[Math.floor(Math.random() * lotesDoProduto.length)];
    if (!lote) continue;

    const qtdAv = 1 + Math.floor(Math.random() * 3);
    await db.avarias.add({
      produtoId: pId,
      producaoId: lote.id!,
      operacaoId: operacaoIds[0],
      quantidade: qtdAv,
      custoUnitario: lote.custoUnitario,
      custoTotal: Math.floor(qtdAv * lote.custoUnitario),
      motivo: ["Quebra", "Vencimento", "Erro de Produção"][Math.floor(Math.random() * 3)],
      data: Math.floor(Date.now() - (Math.random() * 45 * 24 * 60 * 60 * 1000)),
      synced: 1
    });

    await db.producoes.update(lote.id!, {
      estoqueRestante: Math.max(0, lote.estoqueRestante - qtdAv),
      synced: 1
    });
  }

  // 12. Categorias e Despesas
  console.log("Simulando gastos fixos e variáveis...");
  const catIds = [];
  const categoriasDesp = ["Aluguel", "Energia", "Marketing", "Manutenção", "Salários", "Logística"];
  for (const cat of categoriasDesp) {
    const id = await db.categoriasdespesa.add({ nome: cat, synced: 1 } as any);
    catIds.push(id);
  }

  for (let i = 0; i < 50; i++) {
    await db.despesas.add({
      data: Date.now() - (Math.random() * 60 * 24 * 60 * 60 * 1000),
      descricao: "Pagamento de fornecedor / utilidade",
      categoriaId: catIds[Math.floor(Math.random() * catIds.length)],
      valor: 50 + Math.floor(Math.random() * 1500),
      operacaoId: operacaoIds[0],
      usuarioId: userId,
      synced: 1
    });
  }

  // 13. Auditorias
  console.log("Simulando auditorias de estoque...");
  for (let i = 0; i < 10; i++) {
    await db.auditorias.add({
      data: Date.now() - (Math.random() * 30 * 24 * 60 * 60 * 1000),
      usuarioId: userId,
      operacaoId: operacaoIds[0],
      itens: [{
        produtoId: produtoIds[Math.floor(Math.random() * produtoIds.length)],
        estoqueSistema: 100,
        estoqueFisico: 92,
        divergencia: -8,
        custoDivergencia: 80
      }],
      custoTotalDivergencia: 80,
      unidadesDesviadas: 8,
      synced: 1
    });
  }
  // 14. Configuração da Loja (Delivery)
  console.log("Configurando loja delivery demo...");
  await db.lojaConfig.put({
    id: "loja",
    slug: "demo-delivery",
    nomeLoja: "Delícias da Casa - Delivery",
    descricao: "A melhor lanchonete da cidade! Pizzas, açaí, lanches e doces artesanais.",
    ativa: true,
    aceitandoPedidos: true,
    mensagemBoasVindas: "Peça pelo app e receba em casa! 🚀",
    whatsappContato: "11999999999",
    produtosExibidos: produtoIds,
    modoEntrega: "ambos",
    modoPagamento: "ambos",
    formasPagamento: ["Dinheiro", "PIX", "Cartão"],
    modoTaxaEntrega: "distancia",
    taxaEntregaBase: 5.00,
    taxaPorKm: 1.50,
    raioEntregaKm: 10,
    latitudeLoja: -23.5505,
    longitudeLoja: -46.6333,
    horarioAbertura: "08:00",
    horarioFechamento: "23:00",
    tempoMedioPreparoMin: 25,
    taxasPorBairro: [
      { bairro: "Centro", taxa: 3.00 },
      { bairro: "Bela Vista", taxa: 5.00 },
      { bairro: "Consolação", taxa: 5.00 },
      { bairro: "Jardins", taxa: 7.00 },
      { bairro: "Pinheiros", taxa: 8.00 },
    ],
    synced: 1
  } as any);

  // 15. Configuração iFood Demo
  console.log("Configurando iFood demo...");
  await db.configSistema.put({
    id: "config",
    ifoodEnabled: true,
    ifoodSandbox: true,
    ifoodClientId: "demo_client_id",
    ifoodClientSecret: "demo_client_secret",
    ifoodMerchantId: "00000000-0000-0000-0000-000000000000",
    synced: 1
  });

  // 16. Pedidos iFood Demo
  console.log("Simulando pedidos iFood...");
  const ifoodStatus = ["novo", "confirmado", "em_preparo", "pronto", "entregue"];
  for (let i = 0; i < 15; i++) {
    const status = ifoodStatus[Math.floor(Math.random() * ifoodStatus.length)];
    const data = Date.now() - (Math.random() * 30 * 24 * 60 * 60 * 1000);
    const orderId = await db.pedidos.add({
      numero: `IFD-${1000 + i}`,
      origem: "ifood",
      ifoodOrderId: `order-${i}`,
      ifoodDisplayId: `${1000 + i}`,
      status: status as any,
      nomeCliente: ["Alice iFood", "Bob iFood", "Carol iFood", "David iFood"][i % 4],
      total: 50 + Math.random() * 100,
      dataPedido: data,
      modoRecebimento: "delivery",
      itens: [
        { produtoId: produtoIds[0], nomeProduto: "Produto iFood", precoUnitario: 25, quantidade: 2, subtotal: 50 }
      ],
      synced: 1
    } as any);

    // Se o pedido estiver entregue, gera venda iFood
    if (status === "entregue") {
       await db.vendas.add({
          produtoId: produtoIds[0],
          quantidade: 2,
          total: 50,
          data: data,
          origem: "ifood",
          statusPagamento: "pago",
          usuarioId: userId,
          synced: 1
       } as any);
    }
  }

  console.log("Simulação 100% concluída para Demonstração!");
  return true;
}

export async function clearDatabase() {
  const tableNames = [
    "insumos", "compras", "produtos", "receitas", "producoes", 
    "clientes", "vendas", "avarias", "pedidos", "despesas", 
    "operacoes", "categoriasdespesa", "notasfiscais", "auditorias", "qualidade", "perfis"
  ];
  
  // @ts-ignore
  await db.transaction("rw", tableNames.map(name => db[name]), async () => {
    for (const name of tableNames) {
      // @ts-ignore
      if (db[name]) {
        await db[name].clear();
      }
    }
  });
  return true;
}
