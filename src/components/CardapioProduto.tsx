import { useState, useMemo } from "react";
import { Produto, ProdutoGrupoAdicional, PedidoPersonalizacao } from "@/lib/db";
import { motion, AnimatePresence } from "framer-motion";
import { X, Plus, Minus, Check, ChevronRight, Pizza, IceCream, MessageSquare } from "lucide-react";

interface CardapioProdutoProps {
  produto: Produto;
  primaryColor: string;
  onAdd: (item: {
    produtoId: number;
    nomeProduto: string;
    precoUnitario: number;
    quantidade: number;
    subtotal: number;
    personalizacao?: PedidoPersonalizacao;
  }) => void;
  onClose: () => void;
}

function formatBRL(v: number) {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function CardapioProduto({ produto, primaryColor, onAdd, onClose }: CardapioProdutoProps) {
  const [tamanhoSelecionado, setTamanhoSelecionado] = useState(
    produto.tamanhos?.[0]?.nome || ""
  );
  const [saboresSelecionados, setSaboresSelecionados] = useState<string[]>([]);
  const [adicionaisSelecionados, setAdicionaisSelecionados] = useState<
    Record<string, { nome: string; preco: number }[]>
  >({});
  const [quantidade, setQuantidade] = useState(1);
  const [observacao, setObservacao] = useState("");

  const tipo = produto.tipoCardapio || "simples";
  const maxSabores = produto.maxSabores || 1;

  // Lista de sabores = todos os produtos da mesma categoria (injetados via prop de contexto)
  // Para pizza, os "sabores" são os nomes dos produtos da mesma categoria
  const saboresDisponiveis = useMemo(() => {
    // Em produção, isso viria da lista de produtos da categoria "Pizza"
    // Por agora, usamos nomes genéricos baseados no nome do produto
    if (tipo !== "pizza") return [];
    return [
      produto.nome,
      "Calabresa", "Mussarela", "Marguerita", "Frango com Catupiry",
      "Portuguesa", "Pepperoni", "Quatro Queijos", "Napolitana"
    ].filter((v, i, arr) => arr.indexOf(v) === i);
  }, [tipo, produto.nome]);

  // Preço base
  const precoBase = useMemo(() => {
    if (produto.tamanhos?.length) {
      const tam = produto.tamanhos.find(t => t.nome === tamanhoSelecionado);
      return tam?.preco || produto.precoVendaSugerido || 0;
    }
    return produto.precoVendaSugerido || 0;
  }, [tamanhoSelecionado, produto]);

  // Adicionais total
  const totalAdicionais = useMemo(() => {
    return Object.values(adicionaisSelecionados)
      .flat()
      .reduce((sum, a) => sum + a.preco, 0);
  }, [adicionaisSelecionados]);

  const precoFinal = (precoBase + totalAdicionais) * quantidade;

  const toggleSabor = (sabor: string) => {
    setSaboresSelecionados(prev => {
      if (prev.includes(sabor)) return prev.filter(s => s !== sabor);
      if (prev.length >= maxSabores) return [...prev.slice(1), sabor];
      return [...prev, sabor];
    });
  };

  const toggleAdicional = (grupoNome: string, item: { nome: string; preco: number }, max: number) => {
    setAdicionaisSelecionados(prev => {
      const grupo = prev[grupoNome] || [];
      const exists = grupo.find(a => a.nome === item.nome);
      if (exists) return { ...prev, [grupoNome]: grupo.filter(a => a.nome !== item.nome) };
      if (max > 0 && grupo.length >= max) return { ...prev, [grupoNome]: [...grupo.slice(1), item] };
      return { ...prev, [grupoNome]: [...grupo, item] };
    });
  };

  const canSubmit = () => {
    if (tipo === "pizza" && saboresSelecionados.length === 0) return false;
    // Check min selection for required groups
    if (produto.gruposAdicionais) {
      for (const grupo of produto.gruposAdicionais) {
        const selected = adicionaisSelecionados[grupo.nome]?.length || 0;
        if (selected < grupo.minSelecao) return false;
      }
    }
    return true;
  };

  const handleAdd = () => {
    if (!canSubmit()) return;
    const personalizacao: PedidoPersonalizacao = {};
    if (tipo === "pizza") personalizacao.sabores = saboresSelecionados;
    if (tamanhoSelecionado) personalizacao.tamanho = tamanhoSelecionado;
    if (Object.keys(adicionaisSelecionados).length > 0) {
      personalizacao.adicionais = Object.values(adicionaisSelecionados).flat();
    }
    if (observacao.trim()) personalizacao.observacao = observacao.trim();

    const descSabores = saboresSelecionados.length > 0 ? ` (${saboresSelecionados.join(" / ")})` : "";
    const descTamanho = tamanhoSelecionado ? ` ${tamanhoSelecionado}` : "";

    onAdd({
      produtoId: produto.id!,
      nomeProduto: `${produto.nome}${descTamanho}${descSabores}`,
      precoUnitario: precoBase + totalAdicionais,
      quantidade,
      subtotal: precoFinal,
      personalizacao,
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
      
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", damping: 30, stiffness: 300 }}
        className="relative w-full max-w-lg bg-white rounded-t-[2rem] sm:rounded-[2rem] max-h-[90vh] overflow-y-auto"
        onClick={e => e.stopPropagation()}
      >
        {/* Header com imagem */}
        <div className="relative h-48 bg-slate-100 rounded-t-[2rem] overflow-hidden">
          {produto.imagemUrlLoja ? (
            <img src={produto.imagemUrlLoja} alt={produto.nome} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center" style={{ backgroundColor: primaryColor + "15" }}>
              {tipo === "pizza" ? (
                <Pizza className="h-16 w-16" style={{ color: primaryColor }} />
              ) : tipo === "montavel" ? (
                <IceCream className="h-16 w-16" style={{ color: primaryColor }} />
              ) : (
                <div className="h-16 w-16 rounded-2xl" style={{ backgroundColor: primaryColor + "30" }} />
              )}
            </div>
          )}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 h-9 w-9 bg-white/90 backdrop-blur-sm rounded-full flex items-center justify-center shadow-lg"
          >
            <X className="h-4 w-4 text-slate-600" />
          </button>
          <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-white to-transparent" />
        </div>

        <div className="px-6 pb-6 -mt-4 relative space-y-6">
          {/* Título e preço */}
          <div>
            <h2 className="text-2xl font-black text-slate-900">{produto.nome}</h2>
            {produto.descricao && <p className="text-sm text-slate-500 mt-1">{produto.descricao}</p>}
            <p className="text-lg font-black mt-2" style={{ color: primaryColor }}>
              {tipo === "simples" ? formatBRL(precoBase) : `A partir de ${formatBRL(precoBase)}`}
            </p>
          </div>

          {/* Tamanhos (Pizza / Açaí) */}
          {produto.tamanhos && produto.tamanhos.length > 0 && (
            <div>
              <h3 className="text-xs font-black uppercase tracking-widest text-slate-400 mb-3">
                Escolha o Tamanho
              </h3>
              <div className="grid grid-cols-2 gap-2">
                {produto.tamanhos.map(tam => {
                  const active = tamanhoSelecionado === tam.nome;
                  return (
                    <button
                      key={tam.nome}
                      onClick={() => setTamanhoSelecionado(tam.nome)}
                      className={`p-4 rounded-2xl border-2 text-left transition-all ${
                        active
                          ? "border-current shadow-md"
                          : "border-slate-100 hover:border-slate-200"
                      }`}
                      style={active ? { borderColor: primaryColor, backgroundColor: primaryColor + "08" } : {}}
                    >
                      <p className="font-black text-slate-900">{tam.nome}</p>
                      <p className="text-sm font-bold" style={active ? { color: primaryColor } : { color: "#94a3b8" }}>
                        {formatBRL(tam.preco)}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Sabores (Pizza) */}
          {tipo === "pizza" && (
            <div>
              <h3 className="text-xs font-black uppercase tracking-widest text-slate-400 mb-1">
                Escolha {maxSabores > 1 ? `até ${maxSabores} sabores` : "o sabor"}
              </h3>
              <p className="text-[10px] text-slate-400 mb-3">
                Preço: sabor mais caro • {saboresSelecionados.length}/{maxSabores} selecionados
              </p>

              {/* Visualização circular dos sabores (mini) */}
              {saboresSelecionados.length > 0 && (
                <div className="flex items-center gap-2 mb-4 p-3 rounded-2xl" style={{ backgroundColor: primaryColor + "08" }}>
                  <div
                    className="h-10 w-10 rounded-full border-2 flex items-center justify-center shrink-0"
                    style={{ borderColor: primaryColor }}
                  >
                    <Pizza className="h-5 w-5" style={{ color: primaryColor }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-black" style={{ color: primaryColor }}>
                      {saboresSelecionados.join(" / ")}
                    </p>
                  </div>
                </div>
              )}

              <div className="space-y-2 max-h-48 overflow-y-auto">
                {saboresDisponiveis.map(sabor => {
                  const active = saboresSelecionados.includes(sabor);
                  return (
                    <button
                      key={sabor}
                      onClick={() => toggleSabor(sabor)}
                      className={`w-full flex items-center justify-between p-3 rounded-xl border transition-all text-left ${
                        active
                          ? "border-current font-black"
                          : "border-slate-100 hover:bg-slate-50"
                      }`}
                      style={active ? { borderColor: primaryColor, backgroundColor: primaryColor + "08", color: primaryColor } : {}}
                    >
                      <span className="text-sm">{sabor}</span>
                      {active && <Check className="h-4 w-4" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Grupos de Adicionais (Açaí / Montável) */}
          {produto.gruposAdicionais?.map(grupo => (
            <div key={grupo.nome}>
              <h3 className="text-xs font-black uppercase tracking-widest text-slate-400 mb-1">
                {grupo.nome}
              </h3>
              <p className="text-[10px] text-slate-400 mb-3">
                {grupo.minSelecao > 0 ? `Mínimo ${grupo.minSelecao}` : "Opcional"}
                {grupo.maxSelecao > 0 ? ` · Máximo ${grupo.maxSelecao}` : ""}
                {" · "}{(adicionaisSelecionados[grupo.nome] || []).length} selecionados
              </p>
              <div className="space-y-2">
                {grupo.itens.map(item => {
                  const active = (adicionaisSelecionados[grupo.nome] || []).some(a => a.nome === item.nome);
                  return (
                    <button
                      key={item.nome}
                      onClick={() => toggleAdicional(grupo.nome, item, grupo.maxSelecao)}
                      className={`w-full flex items-center justify-between p-3 rounded-xl border transition-all text-left ${
                        active
                          ? "border-current"
                          : "border-slate-100 hover:bg-slate-50"
                      }`}
                      style={active ? { borderColor: primaryColor, backgroundColor: primaryColor + "08" } : {}}
                    >
                      <span className="text-sm font-medium text-slate-700">{item.nome}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-400">
                          {item.preco > 0 ? `+ ${formatBRL(item.preco)}` : "Grátis"}
                        </span>
                        <div
                          className={`h-5 w-5 rounded-full border-2 flex items-center justify-center ${
                            active ? "" : "border-slate-200"
                          }`}
                          style={active ? { borderColor: primaryColor, backgroundColor: primaryColor } : {}}
                        >
                          {active && <Check className="h-3 w-3 text-white" />}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Observação */}
          <div>
            <h3 className="text-xs font-black uppercase tracking-widest text-slate-400 mb-2 flex items-center gap-1.5">
              <MessageSquare className="h-3 w-3" /> Observação
            </h3>
            <textarea
              value={observacao}
              onChange={e => setObservacao(e.target.value)}
              placeholder="Ex: Sem cebola, bem passado..."
              className="w-full h-16 p-3 bg-slate-50 border-none rounded-xl text-sm resize-none outline-none focus:ring-2 transition-all"
              style={{ "--tw-ring-color": primaryColor } as any}
            />
          </div>

          {/* Quantidade + Adicionar */}
          <div className="flex items-center gap-4 pt-2">
            <div className="flex items-center gap-3 bg-slate-100 rounded-2xl p-1.5">
              <button
                onClick={() => setQuantidade(Math.max(1, quantidade - 1))}
                className="h-10 w-10 flex items-center justify-center rounded-xl hover:bg-white transition-all active:scale-90"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="font-black text-lg w-6 text-center">{quantidade}</span>
              <button
                onClick={() => setQuantidade(quantidade + 1)}
                className="h-10 w-10 flex items-center justify-center rounded-xl text-white transition-all active:scale-90"
                style={{ backgroundColor: primaryColor }}
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              onClick={handleAdd}
              disabled={!canSubmit()}
              className="flex-1 h-14 text-white rounded-2xl font-black text-base transition-all shadow-lg active:scale-95 disabled:opacity-40 flex items-center justify-center gap-2"
              style={{ backgroundColor: primaryColor, boxShadow: `0 10px 30px ${primaryColor}40` }}
            >
              Adicionar {formatBRL(precoFinal)} <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
