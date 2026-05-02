import { useState, useEffect } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, Insumo, Unit, unidadeCompraSugestoes } from "@/lib/db";
import { trackDeletion } from "@/lib/sync";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Combobox } from "@/components/ui/combobox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Plus, ShoppingBasket, Trash2, ShoppingBag, History, ChevronDown, ChevronUp, Pencil } from "lucide-react";
import { brl, dateBR, num } from "@/lib/format";
import { toast } from "sonner";
import HelpTooltip from "@/components/HelpTooltip";

export default function Insumos() {
  const insumos = useLiveQuery(() => db.insumos.toArray(), []);
  const compras = useLiveQuery(() => db.compras.toArray(), []);
  const [openInsumo, setOpenInsumo] = useState(false);
  const [openCompra, setOpenCompra] = useState(false);
  const [insumoSel, setInsumoSel] = useState<Insumo | null>(null);
  const [expandedInsumos, setExpandedInsumos] = useState<Record<number, boolean>>({});
  
  const activeUser = JSON.parse(localStorage.getItem("precifica_user") || "{}");
  const isAdmin = ["admin", "master"].includes(activeUser.role);
  const [loteParaEditar, setLoteParaEditar] = useState<any>(null);

  const toggleHistory = (id: number) => {
    setExpandedInsumos(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const [nome, setNome] = useState("");
  const [unidade, setUnidade] = useState<Unit>("g");

  const [marca, setMarca] = useState("");
  const [qtd, setQtd] = useState("");
  const [unidadeCompra, setUnidadeCompra] = useState("g");
  const [preco, setPreco] = useState("");
  const [tipoPreco, setTipoPreco] = useState<"total" | "unitario">("total");
  const [precoUnidade, setPrecoUnidade] = useState("");
  const [marcasSugeridas, setMarcasSugeridas] = useState<string[]>([]);

  useEffect(() => {
    if (insumoSel?.id) {
      db.compras.where("insumoId").equals(insumoSel.id).toArray().then(cs => {
        const unique = Array.from(new Set(cs.map(c => c.marca).filter(Boolean))) as string[];
        setMarcasSugeridas(unique);
      });
    } else {
      setMarcasSugeridas([]);
    }
  }, [insumoSel]);

  const salvarInsumo = async () => {
    if (!nome.trim()) return toast.error("Informe o nome");
    await db.insumos.add({ nome, unidade, createdAt: Date.now() });
    setNome("");
    setUnidade("g");
    setOpenInsumo(false);
    toast.success("Insumo cadastrado");
  };

  const salvarCompra = async () => {
    if (!insumoSel?.id) return;
    const q = parseFloat(qtd.replace(",", "."));
    let p = parseFloat(preco.replace(",", "."));
    
    if (tipoPreco === "unitario") {
      const pUnit = parseFloat(precoUnidade.replace(",", "."));
      if (!pUnit) return toast.error("Preço unitário é obrigatório");
      p = q * pUnit;
    }

    if (!q || !p) return toast.error("Quantidade e preço são obrigatórios");
    const fator =
      unidadeCompraSugestoes[insumoSel.unidade].find((s) => s.label === (unidadeCompra || insumoSel.unidade))?.fator ?? 1;
    
    const finalQtd = q * fator;

    if (loteParaEditar) {
      const diff = finalQtd - loteParaEditar.quantidade;
      const novoRestante = (loteParaEditar.quantidadeRestante !== undefined ? loteParaEditar.quantidadeRestante : loteParaEditar.quantidade) + diff;
      
      if (novoRestante < 0) {
        return toast.error("A nova quantidade é insuficiente para cobrir o que já foi usado em produções!");
      }

      await db.compras.update(loteParaEditar.id, {
        marca: marca || undefined,
        quantidade: finalQtd,
        preco: p,
        quantidadeRestante: novoRestante
      });
      toast.success("Compra atualizada");
    } else {
      await db.compras.add({
        insumoId: insumoSel.id,
        marca: marca || undefined,
        quantidade: finalQtd,
        preco: p,
        data: Date.now(),
        quantidadeRestante: finalQtd
      });
      toast.success("Compra registrada");
    }
    
    setMarca("");
    setQtd("");
    setPreco("");
    setInsumoSel(null);
    setLoteParaEditar(null);
    setOpenCompra(false);
  };

  const abrirGlobalCompra = () => {
    setInsumoSel(null);
    setUnidadeCompra("");
    setMarca("");
    setQtd("");
    setPreco("");
    setPrecoUnidade("");
    setTipoPreco("total");
    setOpenCompra(true);
  };

  return (
    <div>
      <PageHeader
        title="Insumos"
        description="Cadastre matérias-primas e registre compras com preços diferentes"
        tutorialId="insumos"
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={abrirGlobalCompra} disabled={!insumos?.length}>
              <ShoppingBag className="h-4 w-4 mr-2" /> Lançar Compra
            </Button>
            <Dialog open={openInsumo} onOpenChange={setOpenInsumo}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-1" /> Novo insumo
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Novo insumo</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label>Nome</Label>
                    <Input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Farinha de trigo" />
                  </div>
                  <div>
                    <Label>Unidade base de consumo</Label>
                    <Select value={unidade} onValueChange={(v) => setUnidade(v as Unit)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="g">grama (g)</SelectItem>
                        <SelectItem value="ml">mililitro (ml)</SelectItem>
                        <SelectItem value="un">unidade (un)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <DialogFooter>
                  <Button onClick={salvarInsumo}>Salvar</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 items-start">
        {insumos?.length === 0 && (
          <Card className="card-surface p-10 text-center col-span-full">
            <ShoppingBasket className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">Nenhum insumo cadastrado ainda.</p>
          </Card>
        )}
        {insumos?.map((ins) => {
          const cs = compras?.filter((c) => c.insumoId === ins.id) ?? [];
          const totalQtd = cs.reduce((s, c) => s + (c.quantidadeRestante !== undefined ? c.quantidadeRestante : c.quantidade), 0);
          const totalPreco = cs.reduce((s, c) => s + c.preco, 0);
          const medio = totalQtd > 0 ? totalPreco / totalQtd : 0;
          return (
            <Card key={ins.id} className="card-surface flex flex-col p-4 relative group hover:border-primary/30 transition-colors">
              <div className="flex justify-between items-start gap-4 mb-3">
                <div className="min-w-0 flex-1">
                  <h3 className="font-bold text-lg leading-tight truncate px-1">{ins.nome}</h3>
                  <div className="flex flex-col gap-1 mt-1.5 items-start">
                    <div className="inline-flex items-center rounded-md bg-muted/50 px-2.5 py-1 text-xs font-semibold text-muted-foreground gap-1">
                      Médio: <span className="text-foreground">{brl(medio)}</span><span className="opacity-50">/{ins.unidade}</span>
                      <HelpTooltip content="Preço médio calculado com base em todas as compras deste insumo que ainda têm saldo no estoque." />
                    </div>
                    {totalQtd > 0 && (
                      <span className="text-[11px] font-bold text-orange-500 pl-1 mt-0.5">
                        Restam: {num(totalQtd)} {ins.unidade}
                      </span>
                    )}
                  </div>
                </div>
                {isAdmin && (
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 -mr-2 -mt-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity flex-shrink-0"
                    onClick={async () => {
                      if (!isAdmin) {
                        await db.solicitacoes.add({
                          tipo: "excluir_compra_insumo", // Simplified: treating whole insumo deletion as a complex request if needed, but the user specifically mentioned "cancelar compra"
                          dados: { insId: ins.id, nome: ins.nome, action: "delete_insumo" },
                          usuarioId: activeUser.id,
                          usuarioNome: activeUser.email,
                          data: Date.now(),
                          status: "pendente"
                        });
                        return toast.info("Solicitação de exclusão enviada para aprovação.");
                      }
                      if (!confirm("Excluir insumo e todas as compras?")) return;
                      // Pegar IDs das compras para deletar remotamente também
                      const cs = await db.compras.where("insumoId").equals(ins.id!).toArray();
                      for (const c of cs) {
                        await trackDeletion("compras", c.id);
                      }
                      await trackDeletion("insumos", ins.id);
                      await db.compras.where("insumoId").equals(ins.id!).delete();
                      await db.insumos.delete(ins.id!);
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>

              <div className="mt-auto grid grid-cols-1 md:grid-cols-2 gap-2 pt-3">
                <Button
                  size="sm"
                  onClick={() => {
                    setInsumoSel(ins);
                    setUnidadeCompra(unidadeCompraSugestoes[ins.unidade][0].label);
                    setOpenCompra(true);
                  }}
                  className="w-full text-xs font-bold"
                >
                  <Plus className="h-3.5 w-3.5 mr-1.5" /> Compra
                </Button>
                
                {cs.length > 0 ? (
                  <Button 
                    size="sm" 
                    variant={expandedInsumos[ins.id!] ? "secondary" : "outline"}
                    className={`w-full text-xs transition-colors ${expandedInsumos[ins.id!] ? 'bg-secondary text-secondary-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                    onClick={() => toggleHistory(ins.id!)}
                  >
                    <History className="h-3.5 w-3.5 mr-1.5" /> 
                    Histórico
                    {expandedInsumos[ins.id!] ? <ChevronUp className="h-3 w-3 ml-1 opacity-70" /> : <ChevronDown className="h-3 w-3 ml-1 opacity-70" />}
                  </Button>
                ) : (
                  <div className="col-span-1" />
                )}
              </div>

              {expandedInsumos[ins.id!] && cs.length > 0 && (
                <div className="mt-4 pt-3 border-t border-border/50">
                  <ul className="space-y-1.5">
                    {cs.slice(-10).reverse().map((c) => (
                      <li key={c.id} className="flex flex-col text-[11px] py-1.5 px-2 rounded-md hover:bg-muted/40 group/item transition-colors">
                        <div className="flex justify-between items-center mb-0.5">
                          <span className="font-semibold text-foreground/80">
                            {dateBR(c.data)}
                          </span>
                          <div className="flex gap-1">
                            {isAdmin && (
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-5 w-5 text-muted-foreground hover:text-blue-600 opacity-100 md:opacity-0 md:group-hover/item:opacity-100 transition-opacity"
                                onClick={() => {
                                  setInsumoSel(ins);
                                  setLoteParaEditar(c);
                                  setMarca(c.marca || "");
                                  setQtd(String(c.quantidade).replace(".", ","));
                                  setPreco(String(c.preco).replace(".", ","));
                                  setTipoPreco("total");
                                  setUnidadeCompra(ins.unidade);
                                  setOpenCompra(true);
                                }}
                              >
                                <Pencil className="h-3 w-3" />
                              </Button>
                            )}
                            {isAdmin && (
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-5 w-5 text-muted-foreground hover:text-destructive opacity-100 md:opacity-0 md:group-hover/item:opacity-100 transition-opacity -mr-1"
                                onClick={async () => {
                                  if (!isAdmin) {
                                    await db.solicitacoes.add({
                                      tipo: "excluir_compra_insumo",
                                      dados: c,
                                      usuarioId: activeUser.id,
                                      usuarioNome: activeUser.email,
                                      data: Date.now(),
                                      status: "pendente"
                                    });
                                    return toast.info("Solicitação de exclusão de compra enviada para aprovação.");
                                  }
                                  if (!confirm("Excluir esta compra?")) return;
                                  await trackDeletion("compras", c.id);
                                  await db.compras.delete(c.id!);
                                  toast.success("Compra excluída");
                                }}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            )}
                          </div>
                        </div>
                        <div className="flex justify-between items-center text-muted-foreground">
                          <span className="truncate mr-2 max-w-[60%]">{c.marca || 'Sem marca'}</span>
                          <span className="whitespace-nowrap font-medium text-foreground/90 flex flex-col items-end">
                            <span>{num(c.quantidade)}<span className="text-[10px] ml-0.5 opacity-70">{ins.unidade}</span> <span className="mx-1 opacity-40">•</span> {brl(c.preco)}</span>
                            {c.quantidadeRestante !== undefined && c.quantidadeRestante !== c.quantidade && (
                               <span className="text-[9px] text-orange-500 font-bold">Restam: {num(c.quantidadeRestante)} {ins.unidade}</span>
                            )}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                  {cs.length > 10 && (
                    <p className="text-center text-[10px] text-muted-foreground opacity-60 mt-2">
                       + {cs.length - 10} compras antigas ocultas
                    </p>
                  )}
                </div>
              )}
            </Card>
          );
        })}
      </div>

      <Dialog open={openCompra} onOpenChange={setOpenCompra}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{loteParaEditar ? "Editar Compra" : "Lançar Compra"} - {insumoSel?.nome}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {!insumoSel && (
              <div>
                <Label>Selecionar Insumo</Label>
                <Combobox
                  placeholder="Pesquisar insumo..."
                  options={insumos?.map(i => ({ value: String(i.id), label: i.nome })) || []}
                  value={String(insumoSel?.id || "")}
                  onValueChange={(v) => {
                    const found = insumos?.find(i => String(i.id) === v);
                    if (found) {
                      setInsumoSel(found);
                      setUnidadeCompra(unidadeCompraSugestoes[found.unidade][0].label);
                    }
                  }}
                />
              </div>
            )}
            <div>
              <Label>Marca (opcional)</Label>
              <Input 
                value={marca} 
                onChange={(e) => setMarca(e.target.value)} 
                list="marcas-list"
                placeholder="Ex: Primor, Dona Benta..."
              />
              <datalist id="marcas-list">
                {marcasSugeridas.map(m => <option key={m} value={m} />)}
              </datalist>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <Label>Quantidade</Label>
                <Input value={qtd} onChange={(e) => setQtd(e.target.value)} placeholder="1" inputMode="decimal" />
              </div>
              <div className={!insumoSel ? "opacity-50 pointer-events-none" : ""}>
                <Label>Unidade</Label>
                <Select value={unidadeCompra} onValueChange={setUnidadeCompra}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    {insumoSel &&
                      unidadeCompraSugestoes[insumoSel.unidade].map((s) => (
                        <SelectItem key={s.label} value={s.label}>
                          {s.label}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex flex-col gap-3 border-t border-border pt-4 mt-2">
              <Label>Forma de inserir o preço</Label>
              <div className="flex gap-4">
                <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
                  <input type="radio" checked={tipoPreco === "total"} onChange={() => setTipoPreco("total")} className="accent-primary" /> Valor Total Pago
                </label>
                <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
                  <input type="radio" checked={tipoPreco === "unitario"} onChange={() => setTipoPreco("unitario")} className="accent-primary" /> Valor Unitário
                </label>
              </div>

              {tipoPreco === "total" ? (
                <div>
                  <Label>Preço total pago (R$)</Label>
                  <Input value={preco} onChange={(e) => setPreco(e.target.value)} inputMode="decimal" placeholder="0,00" />
                </div>
              ) : (
                <div className="space-y-2">
                  <Label>Preço Unitário (R$ por {unidadeCompra})</Label>
                  <Input value={precoUnidade} onChange={(e) => setPrecoUnidade(e.target.value)} inputMode="decimal" placeholder="0,00" />
                  {parseFloat(qtd.replace(",", ".")) > 0 && parseFloat(precoUnidade.replace(",", ".")) > 0 && (
                     <div className="p-2 bg-primary/10 text-primary font-medium text-sm rounded-md text-center inline-block w-full">
                       Total Salvo na Compra: {brl(parseFloat(qtd.replace(",", ".")) * parseFloat(precoUnidade.replace(",", ".")))}
                     </div>
                  )}
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button onClick={salvarCompra} disabled={!insumoSel}>Salvar compra</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
