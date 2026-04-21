import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, Produto, Receita, ReceitaItem, custoReceita, unidadeCompraSugestoes } from "@/lib/db";
import { cn } from "@/lib/utils";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Combobox } from "@/components/ui/combobox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { 
  Plus, 
  Package, 
  Search, 
  Edit2, 
  Trash2, 
  Tag, 
  Hash,
  ShoppingBag,
  Beaker
} from "lucide-react";
import { brl } from "@/lib/format";
import { toast } from "sonner";

export default function Produtos() {
  const config = useLiveQuery(() => db.config.get("settings"), []);
  const produtos = useLiveQuery(() => db.produtos.toArray(), []);
  const insumos = useLiveQuery(() => db.insumos.toArray(), []);
  const receitas = useLiveQuery(() => db.receitas.toArray(), []);
  
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  // Form states - Produto
  const [nome, setNome] = useState("");
  const [sku, setSku] = useState("");
  const [categoria, setCategoria] = useState("");
  const [descricao, setDescricao] = useState("");
  const [preco, setPreco] = useState("");
  const [estMinimo, setEstMinimo] = useState("");
  const [tipo, setTipo] = useState<"proprio" | "revenda">("proprio");

  // Form states - Receita
  const [rendimento, setRendimento] = useState("1");
  const [itens, setItens] = useState<ReceitaItem[]>([]);
  const [custoCalc, setCustoCalc] = useState(0);

  const recalcCusto = async (its: ReceitaItem[], rend: number) => {
    const r: Receita = { produtoId: 0, rendimento: rend, itens: its };
    const total = await custoReceita(r);
    setCustoCalc(rend > 0 ? total / rend : 0);
  };

  const filtered = produtos?.filter(p => 
    (p.nome || "").toLowerCase().includes(search.toLowerCase()) ||
    (p.sku || "").toLowerCase().includes(search.toLowerCase()) ||
    (p.categoria || "").toLowerCase().includes(search.toLowerCase())
  );

  const openNew = () => {
    setEditingId(null);
    setNome(""); setSku(""); setCategoria(""); setDescricao(""); setPreco("");
    setRendimento("1"); setItens([]); setCustoCalc(0);
    setEstMinimo("");
    setTipo("proprio");
    setOpen(true);
  };

  const openEdit = (p: Produto) => {
    setEditingId(p.id!);
    setNome(p.nome);
    setSku(p.sku || "");
    setCategoria(p.categoria || "");
    setDescricao(p.descricao || "");
    setPreco(p.precoVendaSugerido?.toString() || "");
    setEstMinimo(p.estoqueMinimo?.toString() || "");
    setTipo(p.tipo || "proprio");

    const r = receitas?.find((x) => x.produtoId === p.id);
    setRendimento(String(r?.rendimento ?? 1));
    setItens(r?.itens ?? []);
    if (r) recalcCusto(r.itens, r.rendimento);
    else setCustoCalc(0);

    setOpen(true);
  };

  const salvar = async () => {
    if (!nome.trim()) return toast.error("Informe o nome do produto");
    
    const pValue = parseFloat(preco.replace(",", ".")) || 0;
    const rendValue = parseFloat(rendimento.replace(",", ".")) || 1;
    
    const prodData: Omit<Produto, "id"> = {
      nome,
      tipo,
      sku: sku || undefined,
      categoria: categoria || undefined,
      descricao: descricao || undefined,
      precoVendaSugerido: pValue || undefined,
      estoqueMinimo: parseFloat(estMinimo.replace(",", ".")) || undefined,
      createdAt: Date.now(),
    };

    await db.transaction("rw", [db.produtos, db.receitas], async () => {
      let finalId = editingId;
      if (editingId) {
        await db.produtos.update(editingId, prodData);
      } else {
        finalId = await db.produtos.add(prodData);
      }

      // Salvar Receita
      if (finalId) {
        const existente = receitas?.find((x) => x.produtoId === finalId);
        const itensLimpos = itens.map(i => ({ insumoId: i.insumoId, quantidade: i.quantidade }));
        const recData = { produtoId: finalId, rendimento: rendValue, itens: itensLimpos };
        if (existente?.id) {
          await db.receitas.update(existente.id, { rendimento: rendValue, itens: itensLimpos });
        } else {
          await db.receitas.add(recData);
        }
      }
    });

    toast.success(editingId ? "Produto atualizado" : "Produto cadastrado");
    setOpen(false);
  };

  const excluir = async (id: number) => {
    if (!confirm("Excluir este produto? Isso não afetará as vendas já registradas, mas o produto não aparecerá mais no catálogo.")) return;
    await db.produtos.delete(id);
    toast.success("Produto removido");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Catálogo de Produtos"
        description="Gerencie seus produtos finais, preços sugeridos e estoque"
        actions={
          <Button onClick={openNew} className="shadow-lg shadow-primary/20">
            <Plus className="h-4 w-4 mr-2" /> Novo Produto
          </Button>
        }
      />

      <div className="relative group max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground transition-colors group-focus-within:text-primary" />
        <Input
          placeholder={`Buscar por nome${config?.showSKU ? ", SKU" : ""} ou categoria...`}
          className="pl-10 bg-card border-none ring-1 ring-border focus-visible:ring-2 focus-visible:ring-primary h-11"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {filtered?.length === 0 ? (
        <Card className="card-surface p-12 text-center border-dashed">
          <div className="h-16 w-16 bg-muted/30 rounded-full flex items-center justify-center mx-auto mb-4">
            <ShoppingBag className="h-8 w-8 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-semibold mb-1">Catálogo Vazio</h3>
          <p className="text-muted-foreground max-w-xs mx-auto mb-6">
            Você ainda não cadastrou produtos. Comece adicionando seus itens de venda.
          </p>
          <Button variant="outline" onClick={openNew}>Adicionar Primeiro Produto</Button>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 items-start">
          {filtered?.map((p) => (
            <Card key={p.id} className="card-surface overflow-hidden group hover:border-primary/30 transition-all duration-300">
              <div className="p-5">
                <div className="flex justify-between items-start mb-4">
                  <div className="p-2 bg-primary-soft text-primary rounded-lg">
                    <Package className="h-5 w-5" />
                  </div>
                  <div className="flex gap-1">
                    <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground hover:text-primary" onClick={() => openEdit(p)}>
                      <Edit2 className="h-3.5 w-3.5" />
                    </Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => excluir(p.id!)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="space-y-1 mb-4">
                  <h3 className="font-bold text-lg leading-tight group-hover:text-primary transition-colors">{p.nome}</h3>
                  <div className="flex flex-wrap gap-2 text-xs">
                    {config?.showSKU && p.sku && (
                      <span className="inline-flex items-center gap-1 bg-secondary px-2 py-0.5 rounded text-muted-foreground">
                        <Hash className="h-3 w-3" /> {p.sku}
                      </span>
                    )}
                    {p.categoria && (
                      <span className="inline-flex items-center gap-1 bg-accent-soft text-accent px-2 py-0.5 rounded">
                        <Tag className="h-3 w-3" /> {p.categoria}
                      </span>
                    )}
                    <span className={cn(
                      "inline-flex items-center gap-1 px-2 py-0.5 rounded font-bold uppercase",
                      p.tipo === "revenda" 
                        ? "bg-blue-soft text-blue-600" 
                        : "bg-success-soft text-success"
                    )}>
                      {p.tipo === "revenda" ? "Revenda" : "Próprio"}
                    </span>
                  </div>
                </div>

                {p.descricao && (
                  <p className="text-sm text-muted-foreground line-clamp-2 mb-4 h-10">
                    {p.descricao}
                  </p>
                )}

                <div className="pt-4 border-t border-border flex justify-between items-end">
                  <div>
                    <p className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground">Preço Sugerido</p>
                    <p className="text-xl font-black text-foreground">{p.precoVendaSugerido ? brl(p.precoVendaSugerido) : "—"}</p>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingId ? "Editar Produto" : "Novo Produto"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-6 py-4">
            <div className="flex bg-muted p-1 rounded-xl border w-full shrink-0">
              <button 
                onClick={() => setTipo("proprio")}
                className={cn(
                  "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-bold transition-all",
                  tipo === "proprio" ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:bg-card/50"
                )}
              >
                <Beaker className="h-4 w-4" /> Fabricação Própria
              </button>
              <button 
                onClick={() => setTipo("revenda")}
                className={cn(
                  "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-bold transition-all",
                  tipo === "revenda" ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:bg-card/50"
                )}
              >
                <ShoppingBag className="h-4 w-4" /> Revenda Direta
              </button>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="nome">Nome do Produto</Label>
              <Input 
                id="nome" 
                placeholder="Ex: Bolo de Chocolate" 
                value={nome} 
                onChange={(e) => setNome(e.target.value)} 
              />
            </div>

            <div className={`grid ${config?.showSKU ? "grid-cols-2" : "grid-cols-1"} gap-4`}>
              {config?.showSKU && (
                <div className="grid gap-2">
                  <Label htmlFor="sku">SKU / Código</Label>
                  <Input 
                    id="sku" 
                    placeholder="BOL-CHOC-01" 
                    value={sku} 
                    onChange={(e) => setSku(e.target.value)} 
                  />
                </div>
              )}
              <div className="grid gap-2">
                <Label htmlFor="categoria">Categoria</Label>
                <Input 
                  id="categoria" 
                  placeholder="Bolos" 
                  value={categoria} 
                  onChange={(e) => setCategoria(e.target.value)} 
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="preco">Preço de Venda Sugerido</Label>
                <Input 
                  id="preco" 
                  placeholder="0,00" 
                  value={preco} 
                  onChange={(e) => setPreco(e.target.value)}
                  inputMode="decimal"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="estMinimo">Estoque Mínimo (Alerta)</Label>
                <Input 
                  id="estMinimo" 
                  placeholder="Ex: 50" 
                  value={estMinimo} 
                  onChange={(e) => setEstMinimo(e.target.value)}
                  inputMode="decimal"
                />
              </div>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="descricao">Descrição (Opcional)</Label>
              <Textarea 
                id="descricao" 
                placeholder="Detalhes sobre o produto, ingredientes especiais..." 
                className="resize-none h-20"
                value={descricao} 
                onChange={(e) => setDescricao(e.target.value)} 
              />
            </div>

            {tipo === "proprio" && (
              <div className="border-t pt-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Beaker className="h-5 w-5 text-primary" />
                    <h4 className="font-bold text-base">Ficha Técnica / Receita</h4>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-primary hover:bg-primary-soft h-8"
                    onClick={() => {
                      if (!insumos?.length) return toast.error("Cadastre insumos primeiro");
                      const novo = [...itens, { insumoId: insumos[0].id!, quantidade: 0 }];
                      setItens(novo);
                    }}
                  >
                    <Plus className="h-4 w-4 mr-1" /> Adicionar Insumo
                  </Button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-3 bg-primary-soft/50 rounded-lg border border-primary/20 flex flex-col items-center justify-center text-center">
                    <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider mb-0.5">Custo p/ Unidade</p>
                    <p className="text-xl font-black text-primary">{brl(custoCalc)}</p>
                  </div>
                  <div className="grid gap-1.5">
                    <Label className="text-xs">Rendimento (Unidades)</Label>
                    <Input
                      placeholder="Ex: 10"
                      value={rendimento}
                      onChange={(e) => {
                        setRendimento(e.target.value);
                        recalcCusto(itens, parseFloat(e.target.value.replace(",", ".")) || 1);
                      }}
                      inputMode="decimal"
                      className="h-9"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  {itens.map((it, idx) => {
                    const ins = insumos?.find((x) => x.id === it.insumoId);
                    const suggs = ins ? unidadeCompraSugestoes[ins.unidade] : [];
                    const dUnit = (it as any)._displayUnit || ins?.unidade || "g";
                    const fator = suggs.find(s => s.label === dUnit)?.fator || 1;
                    const displayValue = it.quantidade ? Number((it.quantidade / fator).toFixed(4)) : "";

                    return (
                      <div key={idx} className="flex gap-2 items-center p-2 bg-muted/30 rounded-lg border border-border group/it hover:border-primary/20 transition-colors">
                        <Combobox
                          placeholder="Insumo..."
                          options={insumos?.map(x => ({ value: String(x.id), label: x.nome })) || []}
                          value={String(it.insumoId)}
                          onValueChange={(v) => {
                            const novo = [...itens];
                            novo[idx] = { ...it, insumoId: parseInt(v), _displayUnit: undefined } as any;
                            setItens(novo);
                            recalcCusto(novo, parseFloat(rendimento.replace(",", ".")) || 1);
                          }}
                          className="flex-1 h-9 bg-transparent border-none shadow-none focus-visible:ring-0"
                        />
                        <div className="flex items-center gap-1 w-32 shrink-0 bg-background rounded-md border border-input focus-within:ring-1 focus-within:ring-primary overflow-hidden pr-2">
                          <Input
                            type="number"
                            step="any"
                            className="text-right h-8 border-none focus-visible:ring-0 px-2 rounded-none hide-spin-button"
                            placeholder="0"
                            value={displayValue}
                            onChange={(e) => {
                              const val = e.target.value ? e.target.valueAsNumber : 0;
                              const amt = isNaN(val) ? 0 : val;
                              const novo = [...itens];
                              novo[idx] = { ...it, quantidade: amt * fator };
                              setItens(novo);
                              recalcCusto(novo, parseFloat(rendimento.replace(",", ".")) || 1);
                            }}
                          />
                          <select 
                            className="text-[10px] h-8 bg-transparent text-muted-foreground w-10 font-bold uppercase border-none focus:ring-0 cursor-pointer outline-none appearance-none text-right px-0"
                            value={dUnit}
                            style={{ appearance: "none" }}
                            onChange={(e) => {
                              const newDUnit = e.target.value;
                              const novo = [...itens];
                              novo[idx] = { ...it, _displayUnit: newDUnit } as any;
                              setItens(novo);
                            }}
                          >
                            {suggs.map(s => <option key={s.label} value={s.label}>{s.label}</option>)}
                          </select>
                        </div>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive shrink-0 opacity-0 group-hover/it:opacity-100 transition-opacity"
                          onClick={() => {
                            const novo = itens.filter((_, i) => i !== idx);
                            setItens(novo);
                            recalcCusto(novo, parseFloat(rendimento.replace(",", ".")) || 1);
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={salvar}>Salvar Produto</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
