import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, Produto, Receita, ReceitaItem, custoReceita, unidadeCompraSugestoes } from "@/lib/db";
import { trackDeletion } from "@/lib/sync";
import { cn } from "@/lib/utils";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Combobox } from "@/components/ui/combobox";
import { Checkbox } from "@/components/ui/checkbox";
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
  Beaker,
  Image as ImageIcon,
  Upload,
  Pizza,
  Clock,
  Layers,
  PlusCircle,
  Trash,
  X
} from "lucide-react";
import { brl } from "@/lib/format";
import { toast } from "sonner";
import HelpTooltip from "@/components/HelpTooltip";

export default function Produtos() {
  const config = useLiveQuery(() => db.config.get("settings"), []);
  const produtos = useLiveQuery(() => db.produtos.toArray(), []);
  const insumos = useLiveQuery(() => db.insumos.toArray(), []);
  const receitas = useLiveQuery(() => db.receitas.toArray(), []);
  const producoes = useLiveQuery(() => db.producoes.orderBy("data").reverse().toArray(), []);
  
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [filtroTipo, setFiltroTipo] = useState<"todos" | "proprio" | "revenda">("todos");

  // Form states - Produto
  const [nome, setNome] = useState("");
  const [sku, setSku] = useState("");
  const [categoria, setCategoria] = useState("");
  const [descricao, setDescricao] = useState("");
  const [preco, setPreco] = useState("");
  const [estMinimo, setEstMinimo] = useState("");
  const [semEstoque, setSemEstoque] = useState(false);
  const [tipo, setTipo] = useState<"proprio" | "revenda">("proprio");
  const [imagemUrl, setImagemUrl] = useState("");
  
  // Form states - Delivery
  const [tipoCardapio, setTipoCardapio] = useState<"simples" | "montavel" | "pizza">("simples");
  const [tamanhos, setTamanhos] = useState<any[]>([]);
  const [maxSabores, setMaxSabores] = useState(1);
  const [gruposAdicionais, setGruposAdicionais] = useState<any[]>([]);
  const [isDestaque, setIsDestaque] = useState(false);
  const [precoPromocional, setPrecoPromocional] = useState("");
  const [isCombo, setIsCombo] = useState(false);
  const [comboItens, setComboItens] = useState<{ produtoId: number; quantidade: number }[]>([]);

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
    ((p.nome || "").toLowerCase().includes(search.toLowerCase()) ||
    (p.sku || "").toLowerCase().includes(search.toLowerCase()) ||
    (p.categoria || "").toLowerCase().includes(search.toLowerCase())) &&
    (filtroTipo === "todos" || p.tipo === filtroTipo || (!p.tipo && filtroTipo === "proprio"))
  );

  const openNew = () => {
    setEditingId(null);
    setNome(""); setSku(""); setCategoria(""); setDescricao(""); setPreco("");
    setRendimento("1"); setItens([]); setCustoCalc(0);
    setEstMinimo("");
    setSemEstoque(false);
    setTipo("proprio");
    setImagemUrl("");
    setTipoCardapio("simples");
    setTamanhos([]);
    setMaxSabores(1);
    setGruposAdicionais([]);
    setIsDestaque(false);
    setPrecoPromocional("");
    setIsCombo(false);
    setComboItens([]);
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
    setSemEstoque(p.semEstoque || false);
    setTipo(p.tipo || "proprio");
    setImagemUrl(p.imagemUrlLoja || "");
    setTipoCardapio(p.tipoCardapio || "simples");
    setTamanhos(p.tamanhos || []);
    setMaxSabores(p.maxSabores || 1);
    setGruposAdicionais(p.gruposAdicionais || []);
    setIsDestaque(p.isDestaque || false);
    setPrecoPromocional(p.precoPromocional?.toString() || "");
    setIsCombo(p.isCombo || false);
    setComboItens(p.comboItens || []);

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
      semEstoque,
      estoqueMinimo: semEstoque ? undefined : (parseFloat(estMinimo.replace(",", ".")) || undefined),
      imagemUrlLoja: imagemUrl || undefined,
      tipoCardapio,
      tamanhos: tamanhos.length > 0 ? tamanhos : undefined,
      maxSabores,
      gruposAdicionais: gruposAdicionais.length > 0 ? gruposAdicionais : undefined,
      isDestaque,
      precoPromocional: parseFloat(precoPromocional.replace(",", ".")) || undefined,
      isCombo,
      comboItens: isCombo ? comboItens : undefined,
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
    
    // Deletar receita vinculada se houver
    const r = receitas?.find(x => x.produtoId === id);
    if (r?.id) {
      await trackDeletion("receitas", r.id);
      await db.receitas.delete(r.id);
    }

    await trackDeletion("produtos", id);
    await db.produtos.delete(id);
    toast.success("Produto removido");
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (ev) => {
      const base64 = ev.target?.result as string;
      
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;
        const MAX_SIZE = 800; // Increased size for better product quality

        // Resize if it's too large
        if (width > MAX_SIZE || height > MAX_SIZE) {
          if (width > height) {
            height = Math.round((height * MAX_SIZE) / width);
            width = MAX_SIZE;
          } else {
            width = Math.round((width * MAX_SIZE) / height);
            height = MAX_SIZE;
          }
        }

        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        canvas.width = width;
        canvas.height = height;
        ctx.drawImage(img, 0, 0, width, height);

        // Save as WebP with high quality (0.9) to ensure clarity in catalog
        const processedBase64 = canvas.toDataURL("image/webp", 0.9);
        
        // Final fallback compression if still too large for local storage limits (rare for 800px)
        if (processedBase64.length > 1024 * 800) {
           setImagemUrl(canvas.toDataURL("image/webp", 0.6));
        } else {
           setImagemUrl(processedBase64);
        }
        
        toast.success("Foto processada com sucesso!");
      };
      img.src = base64;
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Catálogo de Produtos"
        description="Gerencie seus produtos finais, preços sugeridos e estoque"
        tutorialId="produtos"
        actions={
          <Button onClick={openNew} className="shadow-lg shadow-primary/20">
            <Plus className="h-4 w-4 mr-2" /> Novo Produto
          </Button>
        }
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative group w-full sm:max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground transition-colors group-focus-within:text-primary" />
          <Input
            placeholder={`Buscar por nome${config?.showSKU ? ", SKU" : ""} ou categoria...`}
            className="pl-10 bg-card border-none ring-1 ring-border focus-visible:ring-2 focus-visible:ring-primary h-11"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        
        <div className="flex bg-card p-1 rounded-xl border shadow-sm">
          <button 
            onClick={() => setFiltroTipo("todos")} 
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${filtroTipo === "todos" ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground hover:bg-muted"}`}
          >
            Todos
          </button>
          <button 
            onClick={() => setFiltroTipo("proprio")} 
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${filtroTipo === "proprio" ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground hover:bg-muted"}`}
          >
            Próprios
          </button>
          <button 
            onClick={() => setFiltroTipo("revenda")} 
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${filtroTipo === "revenda" ? "bg-blue-600 text-white shadow" : "text-muted-foreground hover:bg-muted"}`}
          >
            Revenda
          </button>
        </div>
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
          {filtered?.map((p) => {
            const lastLote = producoes?.find(l => l.produtoId === p.id && !l.isTransfer);
            const custoProduto = lastLote ? lastLote.custoUnitario : undefined;
            
            return (
            <Card key={p.id} className="card-surface overflow-hidden group hover:border-primary/30 transition-all duration-300 flex flex-col">
              {p.imagemUrlLoja && (
                <img src={p.imagemUrlLoja} alt={p.nome} className="w-full h-40 object-cover border-b border-border" />
              )}
              <div className="p-5 flex-1 flex flex-col">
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

                <div className="pt-4 border-t border-border flex justify-between items-end mt-auto">
                  <div>
                    <p className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground flex items-center gap-1">
                      Preço Sugerido
                      <HelpTooltip content="É o preço de venda que você definiu para este produto. Ele será o preço padrão na Loja Online." />
                    </p>
                    <p className="text-xl font-black text-foreground">{p.precoVendaSugerido ? brl(p.precoVendaSugerido) : "—"}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground flex items-center gap-1 justify-end">
                      Custo (un)
                      <HelpTooltip content="Custo unitário calculado a partir da Ficha Técnica (insumos × preços médios) ou do último lote de compra (revenda)." />
                    </p>
                    <p className="text-base font-bold text-muted-foreground">{custoProduto !== undefined ? brl(custoProduto) : "—"}</p>
                  </div>
                </div>
              </div>
            </Card>
          )})}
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
              <Label>Foto do Produto (Aparece na Loja Pública)</Label>
              <div className="flex items-center gap-4 p-4 border border-dashed rounded-xl bg-muted/20">
                {imagemUrl ? (
                  <div className="relative group">
                    <img src={imagemUrl} className="h-20 w-20 rounded border bg-white object-cover" alt="Produto" />
                    <button 
                      onClick={() => setImagemUrl("")}
                      className="absolute -top-2 -right-2 bg-destructive text-white p-1 rounded-full shadow-lg opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ) : (
                  <div className="h-20 w-20 border-2 border-dashed border-muted flex flex-col items-center justify-center rounded text-muted-foreground text-[10px] text-center font-bold">
                    <ImageIcon className="h-6 w-6 mb-1 opacity-50" />
                    SEM FOTO
                  </div>
                )}
                
                <div className="flex-1">
                  <p className="text-[10px] text-muted-foreground mb-2 italic">Recomendado: formato quadrado. O sistema redimensiona automaticamente para melhor qualidade.</p>
                  <Button variant="outline" size="sm" onClick={() => document.getElementById("prod-image-input")?.click()} className="h-9">
                    <Upload className="h-3.5 w-3.5 mr-2" /> {imagemUrl ? "Alterar Foto" : "Subir Foto"}
                  </Button>
                  <input id="prod-image-input" type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                </div>
              </div>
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
                <div className="flex items-center justify-between">
                  <Label htmlFor="estMinimo">Estoque Mínimo (Alerta)</Label>
                  <div className="flex items-center space-x-2">
                    <Checkbox id="semEstoque" checked={semEstoque} onCheckedChange={(checked) => setSemEstoque(checked as boolean)} />
                    <label
                      htmlFor="semEstoque"
                      className="text-[10px] font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 text-muted-foreground cursor-pointer"
                    >
                      Feito na hora (Sem estoque)
                    </label>
                  </div>
                </div>
                <Input 
                  id="estMinimo" 
                  placeholder="Ex: 50" 
                  value={estMinimo} 
                  onChange={(e) => setEstMinimo(e.target.value)}
                  inputMode="decimal"
                  disabled={semEstoque}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-primary-soft/30 p-4 rounded-xl border border-primary/10">
               <div className="space-y-2">
                 <div className="flex items-center justify-between">
                    <Label htmlFor="destaque" className="text-xs font-black uppercase text-primary">Produto em Destaque</Label>
                    <Switch id="destaque" checked={isDestaque} onCheckedChange={setIsDestaque} />
                 </div>
                 <p className="text-[10px] text-muted-foreground">Produtos em destaque aparecem no topo do cardápio digital.</p>
               </div>
               <div className="space-y-2">
                 <Label htmlFor="promo" className="text-xs font-black uppercase text-primary">Preço Promocional (Opcional)</Label>
                 <Input id="promo" placeholder="0,00" value={precoPromocional} onChange={e => setPrecoPromocional(e.target.value)} />
                 <p className="text-[10px] text-muted-foreground">Se preenchido, o preço original aparecerá riscado.</p>
               </div>
            </div>

            <div className="grid gap-2">
              <div className="flex items-center justify-between">
                 <Label className="font-bold flex items-center gap-2">
                   <Layers className="h-4 w-4 text-primary" /> Este produto é um COMBO?
                 </Label>
                 <Switch checked={isCombo} onCheckedChange={setIsCombo} />
              </div>
              {isCombo && (
                <div className="p-4 bg-muted/50 rounded-xl border space-y-3">
                   <p className="text-xs text-muted-foreground mb-2 font-medium">Selecione os itens que compõem este combo:</p>
                   <div className="space-y-2">
                      {comboItens.map((ci, idx) => (
                        <div key={idx} className="flex gap-2 items-center">
                           <Combobox
                             placeholder="Escolha o produto..."
                             options={produtos?.filter(p => p.id !== editingId).map(p => ({ value: String(p.id), label: p.nome })) || []}
                             value={String(ci.produtoId)}
                             onValueChange={v => {
                               const list = [...comboItens];
                               list[idx].produtoId = parseInt(v);
                               setComboItens(list);
                             }}
                             className="flex-1"
                           />
                           <Input type="number" className="w-20" value={ci.quantidade} onChange={e => {
                              const list = [...comboItens];
                              list[idx].quantidade = parseInt(e.target.value) || 1;
                              setComboItens(list);
                           }} />
                           <Button size="icon" variant="ghost" className="text-destructive" onClick={() => setComboItens(comboItens.filter((_, i) => i !== idx))}>
                              <Trash2 className="h-4 w-4" />
                           </Button>
                        </div>
                      ))}
                      <Button size="sm" variant="outline" className="w-full border-dashed" onClick={() => setComboItens([...comboItens, { produtoId: 0, quantidade: 1 }])}>
                         <Plus className="h-3 w-3 mr-2" /> Adicionar Item ao Combo
                      </Button>
                   </div>
                </div>
              )}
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
                    <HelpTooltip content="A ficha técnica define quais insumos e em qual quantidade são usados para fabricar este produto. É a base para cálculo automático de custo." />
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
            {/* Delivery & Cardápio Interativo */}
            <div className="border-t pt-8 space-y-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 bg-primary/10 rounded-xl flex items-center justify-center text-primary">
                    <ShoppingBag className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="font-black text-slate-900 leading-tight">Configurações de Venda Online</h4>
                    <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-widest">Personalização para o Cardápio Digital</p>
                  </div>
                </div>
              </div>

              <div className="grid gap-4">
                <div className="grid gap-2">
                  <Label>Tipo de Produto no Cardápio</Label>
                  <div className="flex bg-muted p-1 rounded-xl border w-full">
                    {[
                      { id: "simples", label: "Simples", icon: Package },
                      { id: "pizza", label: "Pizza", icon: Pizza },
                      { id: "montavel", label: "Montável / Açaí", icon: Layers }
                    ].map(t => (
                      <button 
                        key={t.id}
                        onClick={() => setTipoCardapio(t.id as any)}
                        className={cn(
                          "flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-bold transition-all",
                          tipoCardapio === t.id ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:bg-card/50"
                        )}
                      >
                        <t.icon className="h-3.5 w-3.5" /> {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {tipoCardapio === "pizza" && (
                  <div className="grid gap-2">
                    <Label htmlFor="maxSabores">Máximo de Sabores</Label>
                    <Input 
                      id="maxSabores" 
                      type="number" 
                      min={1} 
                      value={maxSabores} 
                      onChange={e => setMaxSabores(parseInt(e.target.value) || 1)} 
                    />
                  </div>
                )}

                {/* Tamanhos e Preços */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-bold uppercase text-muted-foreground tracking-widest">Tamanhos e Preços</Label>
                    <Button size="sm" variant="ghost" onClick={() => setTamanhos([...tamanhos, { nome: "", preco: 0 }])} className="h-7 text-xs">
                      <Plus className="h-3 w-3 mr-1" /> Add Tamanho
                    </Button>
                  </div>
                  <div className="space-y-2">
                    {tamanhos.map((tam, idx) => (
                      <div key={idx} className="flex gap-2 items-center">
                        <Input 
                          placeholder="Ex: M ou 500ml" 
                          className="flex-1 h-9" 
                          value={tam.nome} 
                          onChange={e => {
                            const newT = [...tamanhos];
                            newT[idx].nome = e.target.value;
                            setTamanhos(newT);
                          }}
                        />
                        <Input 
                          type="number" 
                          placeholder="R$ 0,00" 
                          className="w-24 h-9" 
                          value={tam.preco} 
                          onChange={e => {
                            const newT = [...tamanhos];
                            newT[idx].preco = parseFloat(e.target.value) || 0;
                            setTamanhos(newT);
                          }}
                        />
                        <Button size="icon" variant="ghost" onClick={() => setTamanhos(tamanhos.filter((_, i) => i !== idx))} className="h-9 w-9 text-destructive">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Grupos de Adicionais */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-bold uppercase text-muted-foreground tracking-widest">Grupos de Adicionais / Opções</Label>
                    <Button size="sm" variant="ghost" onClick={() => setGruposAdicionais([...gruposAdicionais, { nome: "", minSelecao: 0, maxSelecao: 1, itens: [] }])} className="h-7 text-xs">
                      <Plus className="h-3 w-3 mr-1" /> Add Grupo
                    </Button>
                  </div>
                  {gruposAdicionais.map((g, gIdx) => (
                    <div key={gIdx} className="p-4 bg-muted/30 rounded-xl border space-y-3 relative group/g">
                      <button 
                        onClick={() => setGruposAdicionais(gruposAdicionais.filter((_, i) => i !== gIdx))}
                        className="absolute top-2 right-2 text-muted-foreground hover:text-destructive opacity-0 group-hover/g:opacity-100 transition-opacity"
                      >
                        <X className="h-4 w-4" />
                      </button>
                      
                      <div className="grid grid-cols-2 gap-3">
                        <div className="grid gap-1.5">
                          <Label className="text-[10px] uppercase font-bold">Nome do Grupo</Label>
                          <Input placeholder="Ex: Coberturas" value={g.nome} onChange={e => {
                            const newG = [...gruposAdicionais];
                            newG[gIdx].nome = e.target.value;
                            setGruposAdicionais(newG);
                          }} className="h-8 text-xs" />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div className="grid gap-1.5">
                            <Label className="text-[10px] uppercase font-bold">Mín</Label>
                            <Input type="number" value={g.minSelecao} onChange={e => {
                              const newG = [...gruposAdicionais];
                              newG[gIdx].minSelecao = parseInt(e.target.value) || 0;
                              setGruposAdicionais(newG);
                            }} className="h-8 text-xs" />
                          </div>
                          <div className="grid gap-1.5">
                            <Label className="text-[10px] uppercase font-bold">Máx</Label>
                            <Input type="number" value={g.maxSelecao} onChange={e => {
                              const newG = [...gruposAdicionais];
                              newG[gIdx].maxSelecao = parseInt(e.target.value) || 0;
                              setGruposAdicionais(newG);
                            }} className="h-8 text-xs" />
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2">
                        {g.itens.map((it: any, iIdx: number) => (
                          <div key={iIdx} className="flex gap-2 items-center">
                            <Input placeholder="Nome" value={it.nome} onChange={e => {
                              const newG = [...gruposAdicionais];
                              newG[gIdx].itens[iIdx].nome = e.target.value;
                              setGruposAdicionais(newG);
                            }} className="flex-1 h-7 text-[11px]" />
                            <Input type="number" placeholder="Preço" value={it.preco} onChange={e => {
                              const newG = [...gruposAdicionais];
                              newG[gIdx].itens[iIdx].preco = parseFloat(e.target.value) || 0;
                              setGruposAdicionais(newG);
                            }} className="w-20 h-7 text-[11px]" />
                            <Button size="icon" variant="ghost" onClick={() => {
                              const newG = [...gruposAdicionais];
                              newG[gIdx].itens = newG[gIdx].itens.filter((_: any, i: number) => i !== iIdx);
                              setGruposAdicionais(newG);
                            }} className="h-7 w-7 text-destructive">
                              <Trash className="h-3 w-3" />
                            </Button>
                          </div>
                        ))}
                        <Button size="sm" variant="outline" onClick={() => {
                          const newG = [...gruposAdicionais];
                          newG[gIdx].itens.push({ nome: "", preco: 0 });
                          setGruposAdicionais(newG);
                        }} className="w-full h-7 text-[10px] border-dashed border-primary/30 text-primary hover:bg-primary/5">
                          <PlusCircle className="h-3 w-3 mr-1" /> Add Opção no Grupo
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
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
