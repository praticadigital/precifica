import { useState, useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, CategoriaDespesa } from "@/lib/db";
import { trackDeletion } from "@/lib/sync";
import PageHeader from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { brl, dateBR } from "@/lib/format";
import { generatePDF } from "@/lib/reports";
import { toast } from "sonner";
import { Download, WalletCards, ListCollapse, Tags, Trash2, ArrowRightLeft } from "lucide-react";
import HelpTooltip from "@/components/HelpTooltip";

export default function Despesas() {
  const operacoes = useLiveQuery(() => db.operacoes.toArray(), []);
  const despesasDb = useLiveQuery(() => db.despesas.orderBy('data').reverse().toArray(), []);
  const categorias = useLiveQuery(() => db.categoriasdespesa.toArray(), []);
  
  const user = JSON.parse(localStorage.getItem("precifica_user") || "{}");
  const isAdmin = ["admin", "master"].includes(user.role);

  const [activeTab, setActiveTab] = useState("lancamento");
  
  // Lançamento
  const [valOperacao, setValOperacao] = useState(() => localStorage.getItem("precifica_ult_op") || "todas");
  const [catId, setCatId] = useState("");
  const [descricao, setDescricao] = useState("");
  const [valor, setValor] = useState("");
  const [filtroMes, setFiltroMes] = useState(new Date().toISOString().substring(0, 7));
  const [filtroOpId, setFiltroOpId] = useState("todas");
  const [search, setSearch] = useState("");

  // Categorias Mngt
  const [novaCatNome, setNovaCatNome] = useState("");
  const [catParaExcluir, setCatParaExcluir] = useState<CategoriaDespesa | null>(null);
  const [catSubstitutaId, setCatSubstitutaId] = useState("");

  const salvarDespesa = async () => {
    const v = parseFloat(valor.replace(",", "."));
    if (isNaN(v) || v <= 0 || !catId || !descricao) {
      return toast.error("Preencha todos os campos obrigatórios corretamente.");
    }
    
    if (valOperacao !== "todas") localStorage.setItem("precifica_ult_op", valOperacao);

    const user = JSON.parse(localStorage.getItem("precifica_user") || "{}");
    await db.despesas.add({
      data: Date.now(),
      usuarioId: user.id,
      operacaoId: valOperacao === "todas" ? undefined : parseInt(valOperacao),
      categoriaId: parseInt(catId),
      descricao,
      valor: v
    });

    toast.success("Despesa adicionada com sucesso!");
    setDescricao("");
    setValor("");
  };

  const deletarDespesa = async (id: number) => {
    if (!isAdmin) {
      const despesaObj = await db.despesas.get(id);
      await db.solicitacoes.add({
        tipo: "excluir_despesa",
        dados: { id, despesaObj },
        usuarioId: user.id,
        usuarioNome: user.email,
        data: Date.now(),
        status: "pendente"
      });
      return toast.info("Solicitação de exclusão de despesa enviada para aprovação.");
    }
    if (!confirm("Excluir essa despesa? Isso devolverá o valor ao seu DRE/Caixa virtual.")) return;
    await trackDeletion("despesas", id);
    await db.despesas.delete(id);
    toast.success("Despesa removida.");
  };

  const addCategoria = async () => {
    if (!novaCatNome.trim()) return;
    await db.categoriasdespesa.add({ nome: novaCatNome.trim() });
    setNovaCatNome("");
    toast.success("Categoria adicionada.");
  };

  const handleDeleteCatRequest = async (cat: CategoriaDespesa) => {
    const count = await db.despesas.where("categoriaId").equals(cat.id!).count();
    if (count > 0) {
      setCatParaExcluir(cat);
    } else {
      if(confirm(`Tem certeza que deseja excluir a categoria ${cat.nome}?`)) {
        await trackDeletion("categoriasdespesa", cat.id);
        await db.categoriasdespesa.delete(cat.id!);
        toast.success("Categoria removida.");
      }
    }
  };

  const processarExclusaoComMigracao = async () => {
    if (!catSubstitutaId || !catParaExcluir) {
       return toast.error("Selecione uma categoria para receber os registros.");
    }
    if (parseInt(catSubstitutaId) === catParaExcluir.id) {
       return toast.error("Não pode migrar para a mesma categoria.");
    }

    await db.transaction("rw", [db.categoriasdespesa, db.despesas], async () => {
       await db.despesas.where("categoriaId").equals(catParaExcluir.id!).modify({ categoriaId: parseInt(catSubstitutaId) });
       await trackDeletion("categoriasdespesa", catParaExcluir.id);
       await db.categoriasdespesa.delete(catParaExcluir.id!);
    });

    setCatParaExcluir(null);
    setCatSubstitutaId("");
    toast.success("Gastos migrados e categoria excluída com sucesso.");
  };

  const despesasFiltradas = useMemo(() => {
    return despesasDb?.filter(d => {
      const data = new Date(d.data);
      const mesStr = `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}`;
      const matchesMes = mesStr === filtroMes;
      const matchesSearch = d.descricao.toLowerCase().includes(search.toLowerCase());
      const filteredByOp = d.operacaoId ? (filtroOpId === "todas" || String(d.operacaoId) === filtroOpId) : (filtroOpId === "todas");
      return matchesMes && matchesSearch && filteredByOp;
    }) || [];
  }, [despesasDb, filtroMes, filtroOpId, search]);

  const totalGasto = despesasFiltradas.reduce((acc, curr) => acc + curr.valor, 0);

  const exportarExtrato = async () => {
    if (!despesasFiltradas || despesasFiltradas.length === 0) return toast.error("Nenhuma despesa para exportar.");

    const rows = despesasFiltradas.map(d => {
       const catName = categorias?.find(c => c.id === d.categoriaId)?.nome || "Sem Categ.";
       const opName = operacoes?.find(o => o.id === d.operacaoId)?.nome || "Geral";
       return [
          dateBR(d.data),
          d.descricao,
          catName,
          opName,
          brl(d.valor)
       ];
    });

    await generatePDF({
       title: "Extrato de Despesas",
       subtitle: `Mês: ${filtroMes}${filtroOpId !== 'todas' ? ` - Unidade: ${operacoes?.find(o => String(o.id) === filtroOpId)?.nome}` : ''}`,
       filename: `extrato-despesas-${filtroMes}`,
       columns: ["Data", "Descrição", "Categoria", "Unidade", "Valor"],
       data: rows
    });
  };

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Saídas de Caixa"
        description="Controle os gastos do dia-a-dia que corroem sua margem de lucro."
        tutorialId="saidas"
      />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="flex flex-row flex-nowrap overflow-x-auto w-full md:grid md:grid-cols-3 bg-muted/50 p-1 h-auto min-h-12 rounded-xl">
          <TabsTrigger value="lancamento" className="shrink-0 min-w-max md:flex-1 rounded-lg data-[state=active]:bg-card data-[state=active]:shadow-sm py-2 flex items-center gap-1">Novo Gasto <HelpTooltip content="Registre uma despesa com valor, categoria e descrição." /></TabsTrigger>
          <TabsTrigger value="historico" className="shrink-0 min-w-max md:flex-1 rounded-lg data-[state=active]:bg-card data-[state=active]:shadow-sm py-2 flex items-center gap-1">Extrato <HelpTooltip content="Consulte todas as despesas lançadas, com filtro por mês e unidade." /></TabsTrigger>
          <TabsTrigger value="categorias" className="shrink-0 min-w-max md:flex-1 rounded-lg data-[state=active]:bg-card data-[state=active]:shadow-sm text-xs sm:text-sm py-2 flex items-center gap-1">Categorias <HelpTooltip content="Crie etiquetas (ex: Aluguel, Energia) para organizar suas despesas." /></TabsTrigger>
        </TabsList>

        {/* LANÇAMENTO DE DESPESA */}
        <TabsContent value="lancamento" className="mt-0 outline-none">
          <Card className="card-surface p-4 sm:p-6 mb-8 max-w-xl mx-auto border-border shadow-sm">
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2 border-b border-border pb-4 text-foreground">
              <WalletCards className="h-5 w-5 text-primary" /> Registrar Saída
            </h2>
            
            <div className="space-y-4 py-2">
              {operacoes && operacoes.length > 0 && (
                <div>
                  <Label>Onde Ocorreu (Origem do Gasto)</Label>
                  <Select value={valOperacao} onValueChange={setValOperacao}>
                    <SelectTrigger className="h-11">
                      <SelectValue placeholder="Selecione a operação" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todas">Geral da Empresa</SelectItem>
                      {operacoes.map(op => (
                        <SelectItem key={op.id} value={String(op.id)}>{op.nome}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div>
                <Label>Categoria</Label>
                <Select value={catId} onValueChange={setCatId}>
                  <SelectTrigger className="h-11 font-medium bg-muted/40">
                    <SelectValue placeholder="Do que se trata esse gasto?" />
                  </SelectTrigger>
                  <SelectContent>
                    {categorias?.map(c => (
                      <SelectItem key={c.id} value={String(c.id)}>{c.nome}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {categorias?.length === 0 && <p className="text-xs text-destructive mt-1">Crie as categorias primeiro na aba de Categorias.</p>}
              </div>

              <div>
                <Label>Descrição / Motivo</Label>
                <Input value={descricao} onChange={e => setDescricao(e.target.value)} className="h-11" placeholder="Ex: Almoço Cliente, Gasolina Motoboy" />
              </div>

              <div>
                <Label>Valor exato (R$)</Label>
                <Input value={valor} onChange={e => setValor(e.target.value)} inputMode="decimal" className="h-14 text-2xl font-black text-destructive tracking-widest pl-4" placeholder="0,00" />
              </div>

              <div className="pt-4 border-t border-border mt-2">
                <Button onClick={salvarDespesa} className="w-full text-lg h-14 bg-foreground hover:bg-foreground/90 text-background">
                  Confirmar Dedução
                </Button>
              </div>
            </div>
          </Card>
        </TabsContent>

        {/* EXTRATO */}
        <TabsContent value="historico" className="mt-0 outline-none">
          <div className="grid gap-6">
             <div className="flex flex-col gap-4 bg-card p-4 rounded-xl border border-border shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-bold text-muted-foreground uppercase tracking-wider mb-1 flex items-center gap-1">Gasto Acumulado (Histórico) <HelpTooltip content="Total de despesas no mês filtrado. Esse valor é deduzido do lucro no Dashboard." /></p>
                    <p className="text-3xl font-black text-destructive">{brl(totalGasto)}</p>
                  </div>
                  <ListCollapse className="h-8 w-8 text-muted-foreground opacity-30" />
                </div>
                <div className="flex flex-wrap gap-2 w-full">
                   <Input placeholder="Buscar despesa..." value={search} onChange={(e) => setSearch(e.target.value)} className="h-10 flex-1 min-w-[150px]" />
                   <Input type="month" value={filtroMes} onChange={(e) => setFiltroMes(e.target.value)} className="h-10 w-[150px]" />
                   {operacoes && operacoes.length > 0 && (
                     <Select value={filtroOpId} onValueChange={setFiltroOpId}>
                       <SelectTrigger className="w-[180px] h-10">
                         <SelectValue placeholder="Todas as Unidades" />
                       </SelectTrigger>
                       <SelectContent>
                         <SelectItem value="todas">Todas as Unidades</SelectItem>
                         {operacoes.map(op => (
                           <SelectItem key={op.id} value={String(op.id)}>{op.nome}</SelectItem>
                         ))}
                       </SelectContent>
                     </Select>
                   )}
                   <Button variant="outline" size="icon" onClick={exportarExtrato} className="shrink-0 h-10 w-10">
                      <Download className="h-4 w-4" />
                   </Button>
                </div>
             </div>

             <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
                {despesasFiltradas.length === 0 ? (
                  <div className="p-12 text-center text-muted-foreground">Nenhuma despesa encontrada para os filtros aplicados.</div>
                ) : (
                  <div className="divide-y divide-border">
                    {despesasFiltradas.map(d => {
                      const catName = categorias?.find(c => c.id === d.categoriaId)?.nome || "Sem Categoria";
                      const opName = operacoes?.find(o => o.id === d.operacaoId)?.nome;
                      
                      return (
                        <div key={d.id} className="p-4 sm:p-5 flex items-center justify-between gap-4 hover:bg-muted/10 transition-colors">
                          <div className="flex-1 min-w-0">
                            <p className="font-bold text-foreground truncate text-base mb-1">{d.descricao}</p>
                            <div className="flex flex-wrap items-center gap-2 mt-0.5">
                              <span className="text-[10px] uppercase font-black tracking-widest bg-muted px-2 py-0.5 rounded text-muted-foreground">{catName}</span>
                              <span className="text-xs text-muted-foreground">{dateBR(d.data)}</span>
                              {opName && <span className="text-xs text-primary font-medium">({opName})</span>}
                            </div>
                          </div>
                          <div className="flex items-center gap-4 shrink-0">
                             <p className="text-lg font-black text-destructive">{brl(d.valor)}</p>
                             {isAdmin && (
                               <Button size="icon" variant="ghost" onClick={() => deletarDespesa(d.id!)} className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10">
                                 <Trash2 className="h-4 w-4" />
                               </Button>
                             )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
             </div>
          </div>
        </TabsContent>

        {/* GESTÃO DE CATEGORIAS */}
        <TabsContent value="categorias" className="mt-0 outline-none">
          <Card className="p-4 sm:p-6 card-surface max-w-2xl mx-auto">
             <div className="flex items-center gap-3 mb-6 border-b border-border pb-4">
                <Tags className="h-5 w-5 text-accent" />
                <h3 className="font-bold text-lg">Suas Categorias</h3>
             </div>
             
             <div className="flex flex-col sm:flex-row gap-2 items-center mb-8 bg-muted/30 p-2 rounded-xl">
                <Input 
                   placeholder="Ex: Marketing Digital" 
                   value={novaCatNome} 
                   onChange={e => setNovaCatNome(e.target.value)}
                   className="h-11 flex-1 bg-background"
                   onKeyDown={e => e.key === "Enter" && addCategoria()}
                />
                <Button onClick={addCategoria} className="w-full sm:w-auto h-11 bg-accent hover:bg-accent/90">Criar Etiqueta</Button>
             </div>

             <div className="grid gap-2">
                {categorias?.map(c => (
                  <div key={c.id} className="flex justify-between items-center p-3 border rounded-xl hover:bg-muted/10 transition-colors">
                     <span className="font-bold uppercase tracking-wide text-sm">{c.nome}</span>
                     {isAdmin && (
                       <Button size="icon" variant="ghost" onClick={() => handleDeleteCatRequest(c)} className="text-muted-foreground hover:text-destructive">
                         <Trash2 className="h-4 w-4" />
                       </Button>
                     )}
                  </div>
                ))}
             </div>
          </Card>
        </TabsContent>
      </Tabs>

      {/* DIALOG DE MIGRAÇÃO */}
      <Dialog open={!!catParaExcluir} onOpenChange={(open) => !open && setCatParaExcluir(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><ArrowRightLeft className="h-5 w-5 text-orange-500"/> Migração Necessária</DialogTitle>
            <DialogDescription className="pt-3">
              Você não pode excluir as pastas de <strong>"{catParaExcluir?.nome}"</strong> pois existem despesas vinculadas e salvas no extrato!
              <br/><br/>Selecione abaixo para onde essas despesas antigas devem ir antes de apagarmos:
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Label>Transferir para:</Label>
            <Select value={catSubstitutaId} onValueChange={setCatSubstitutaId}>
              <SelectTrigger className="h-11 mt-1">
                <SelectValue placeholder="Nova Categoria Definitiva" />
              </SelectTrigger>
              <SelectContent>
                {categorias?.filter(c => c.id !== catParaExcluir?.id).map(c => (
                  <SelectItem key={c.id} value={String(c.id)}>{c.nome}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setCatParaExcluir(null)}>Cancelar</Button>
            <Button variant="destructive" onClick={processarExclusaoComMigracao}>Migrar e Excluir</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
