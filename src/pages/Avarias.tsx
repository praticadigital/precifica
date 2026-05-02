import { useState, useEffect } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, custoReceita } from "@/lib/db";
import { trackDeletion } from "@/lib/sync";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Combobox } from "@/components/ui/combobox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Plus, AlertTriangle, Trash2, ShieldAlert } from "lucide-react";
import { brl, dateBR, num } from "@/lib/format";
import { toast } from "sonner";
import HelpTooltip from "@/components/HelpTooltip";

export default function Avarias() {
  const config = useLiveQuery(() => db.config.get("settings"), []);
  const avarias = useLiveQuery(() => db.avarias.orderBy("data").reverse().toArray(), []);
  const produtos = useLiveQuery(() => db.produtos.toArray(), []);
  const clientes = useLiveQuery(() => db.clientes.toArray(), []);
  const producoes = useLiveQuery(() => db.producoes.toArray(), []);
  const receitas = useLiveQuery(() => db.receitas.toArray(), []);
  const operacoes = useLiveQuery(() => db.operacoes.toArray(), []);

  const activeUser = JSON.parse(localStorage.getItem("precifica_user") || "{}");
  const isAdmin = ["admin", "master"].includes(activeUser.role);

  const [activeTab, setActiveTab] = useState("lancamento");
  const [produtoId, setProdutoId] = useState("");
  const [producaoId, setProducaoId] = useState("");
  const [clienteId, setClienteId] = useState("");
  const [qtd, setQtd] = useState("");
  const [motivo, setMotivo] = useState("");
  const [operacaoId, setOperacaoId] = useState<string>(localStorage.getItem("precifica_last_op") || "");
  const [filtroOpId, setFiltroOpId] = useState("todas");

  useEffect(() => {
    if (operacaoId) localStorage.setItem("precifica_last_op", operacaoId);
  }, [operacaoId]);

  const lotes = producoes?.filter((p) => String(p.produtoId) === produtoId) ?? [];

  const excluirAvaria = async (a: any) => {
    if (!isAdmin) {
      await db.solicitacoes.add({
        tipo: "excluir_avaria",
        dados: a,
        usuarioId: activeUser.id,
        usuarioNome: activeUser.email,
        data: Date.now(),
        status: "pendente"
      });
      return toast.info("Solicitação de exclusão de avaria enviada para aprovação.");
    }
    if (!confirm("Excluir esta avaria? O estoque do lote será restaurado.")) return;
    
    const lote = producoes?.find(p => p.id === a.producaoId);
    await db.transaction("rw", [db.avarias, db.producoes], async () => {
      if (lote) {
        await db.producoes.update(lote.id!, { 
          estoqueRestante: lote.estoqueRestante + a.quantidade 
        });
      }
      await trackDeletion("avarias", a.id);
      await db.avarias.delete(a.id!);
    });
    toast.success("Avaria removida e estoque restaurado");
  };

  const salvar = async () => {
    const qValue = parseFloat(qtd.replace(",", ".")) || 0;
    if (!produtoId || (!config?.useBatchTracking && !producaoId && lotes.length === 0) || !qValue) {
      return toast.error("Preencha todos os campos obrigatórios");
    }

    if (config?.useBatchTracking && !producaoId) {
      return toast.error("Selecione o lote");
    }

    if (!config?.useBatchTracking) {
      const totalDisponivel = lotes.reduce((s, l) => s + l.estoqueRestante, 0);
      if (qValue > totalDisponivel) {
        return toast.error(`Estoque insuficiente. Disponível total: ${totalDisponivel} un`);
      }

      await db.transaction("rw", [db.avarias, db.producoes], async () => {
        let restanteParaDescontar = qValue;
        const lotesOrdenados = [...lotes].sort((a,b) => a.data - b.data);

        for (const lote of lotesOrdenados) {
          if (restanteParaDescontar <= 0) break;

          const qtdDesteLote = Math.min(lote.estoqueRestante, restanteParaDescontar);

          await db.avarias.add({
              produtoId: parseInt(produtoId),
              producaoId: lote.id!,
              clienteId: clienteId ? parseInt(clienteId) : undefined,
              operacaoId: operacaoId ? parseInt(operacaoId) : undefined,
              quantidade: qtdDesteLote,
              custoUnitario: lote.custoUnitario,
              custoTotal: qtdDesteLote * lote.custoUnitario,
              motivo: motivo || undefined,
              data: Date.now(),
          });

          await db.producoes.update(lote.id!, { 
            estoqueRestante: lote.estoqueRestante - qtdDesteLote 
          });

          restanteParaDescontar -= qtdDesteLote;
        }
      });
    } else {
      const lote = producoes?.find((x) => x.id === parseInt(producaoId));
      if (!lote) return;
      
      if (qValue > lote.estoqueRestante) {
        return toast.error(`Estoque insuficiente no lote. Disponível: ${lote.estoqueRestante} un`);
      }

      await db.transaction("rw", [db.avarias, db.producoes], async () => {
         await db.avarias.add({
              produtoId: parseInt(produtoId),
              producaoId: parseInt(producaoId),
              clienteId: clienteId ? parseInt(clienteId) : undefined,
              operacaoId: operacaoId ? parseInt(operacaoId) : undefined,
              quantidade: qValue,
              custoUnitario: lote.custoUnitario,
              custoTotal: qValue * lote.custoUnitario,
              motivo: motivo || undefined,
              data: Date.now(),
         });
         await db.producoes.update(lote.id!, { 
           estoqueRestante: lote.estoqueRestante - qValue 
         });
      });
    }
    
    setProdutoId(""); setProducaoId(""); setClienteId(""); setQtd(""); setMotivo("");
    setActiveTab("historico");
    toast.success("Avaria registrada e estoque atualizado");
  };

  const excluir = async (a: any) => {
    if (!confirm("Excluir esta avaria? O estoque do lote será restaurado.")) return;
    
    const lote = producoes?.find(p => p.id === a.producaoId);
    await db.transaction("rw", [db.avarias, db.producoes], async () => {
      if (lote) {
        await db.producoes.update(lote.id!, { 
          estoqueRestante: lote.estoqueRestante + a.quantidade 
        });
      }
      await trackDeletion("avarias", a.id);
      await db.avarias.delete(a.id!);
    });
    toast.success("Avaria removida");
  };

  const avariasFiltradas = avarias?.filter(a => {
    const matchesOp = filtroOpId === "todas" || String(a.operacaoId) === filtroOpId;
    return matchesOp;
  }) || [];

  const total = avariasFiltradas.reduce((s, a) => s + a.custoTotal, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Perdas e Desperdícios"
        description="Registre perdas e seu impacto direto no financeiro e estoque"
        tutorialId="perdas"
      />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="flex flex-row flex-nowrap overflow-x-auto w-full md:grid md:grid-cols-2 bg-muted/50 p-1 h-auto min-h-12 rounded-xl">
          <TabsTrigger value="lancamento" className="rounded-lg data-[state=active]:bg-card data-[state=active]:shadow-sm flex items-center gap-1">Novo Lançamento <HelpTooltip content="Registre uma perda de produto por validade, quebra ou outro motivo." /></TabsTrigger>
          <TabsTrigger value="historico" className="rounded-lg data-[state=active]:bg-card data-[state=active]:shadow-sm flex items-center gap-1">Histórico de Perdas <HelpTooltip content="Veja o impacto financeiro acumulado de todos os desperdícios." /></TabsTrigger>
        </TabsList>

        <TabsContent value="lancamento" className="mt-0 outline-none">
          <Card className="card-surface p-4 sm:p-6 mb-8 max-w-2xl mx-auto border-destructive/20">
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2 border-b border-border pb-4 text-destructive">
              <ShieldAlert className="h-5 w-5" /> Registrar Perda
            </h2>
            <div className="space-y-4 py-2">
              <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-widest bg-destructive/10 p-2 rounded-md mb-2 text-destructive border border-destructive/20">O lançamento desconta itens do estoque principal.</p>
              <div>
                <Label>Produto</Label>
                <Combobox
                  placeholder="Pesquisar produto..."
                  options={produtos?.map(p => ({ value: String(p.id), label: p.nome })) || []}
                  value={produtoId}
                  onValueChange={(v) => { setProdutoId(v); setProducaoId(""); }}
                />
              </div>
              {config?.useBatchTracking && (
                <div>
                  <Label>Lote Específico</Label>
                  <Select value={producaoId} onValueChange={setProducaoId} disabled={!produtoId}>
                    <SelectTrigger className="h-11">
                      <SelectValue placeholder={lotes.length ? "Selecione o lote avariado" : "Sem estoque disponível"} />
                    </SelectTrigger>
                    <SelectContent>
                      {lotes.map((l) => (
                        <SelectItem key={l.id} value={String(l.id)}>
                          Lote: {l.lote} (Disp: {num(l.estoqueRestante)} un)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div>
                <Label>Cliente envolvido (opcional)</Label>
                <Combobox
                  placeholder="Pesquisar cliente..."
                  options={[
                    { value: "0", label: "—" },
                    ...(clientes?.map(c => ({ value: String(c.id), label: c.nome })) || [])
                  ]}
                  value={clienteId || "0"}
                  onValueChange={(v) => setClienteId(v === "0" ? "" : v)}
                />
              </div>
              {operacoes && operacoes.length > 0 && (
                <div>
                  <Label>Operação (Onde ocorreu o dano?)</Label>
                  <Select value={operacaoId} onValueChange={setOperacaoId}>
                    <SelectTrigger className="h-11">
                      <SelectValue placeholder="Selecione a operação de origem" />
                    </SelectTrigger>
                    <SelectContent>
                      {operacoes.map(op => (
                        <SelectItem key={op.id} value={String(op.id)}>{op.nome}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                 <div><Label>Quantidade perdidas</Label><Input value={qtd} className="h-11" onChange={(e) => setQtd(e.target.value)} inputMode="decimal" placeholder="0" /></div>
                 <div><Label>Motivo ou observação</Label><Input value={motivo} className="h-11" onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: Queimou na estufa" /></div>
              </div>
              
              <div className="pt-4 mt-2 border-t border-border">
                <Button onClick={salvar} className="w-full text-lg h-12 bg-destructive hover:bg-destructive/90 text-white">Consolidar Perda</Button>
              </div>
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="historico" className="mt-0 outline-none">
          <div className="grid gap-6">
            <Card className="card-surface p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Custo total acumulado em avarias históricas</p>
                <p className="text-3xl font-bold text-destructive">{brl(total)}</p>
              </div>
              
              {operacoes && operacoes.length > 0 && (
                <div className="w-full sm:w-[200px]">
                  <Label className="text-[10px] uppercase font-bold text-muted-foreground mb-1.5 block">Filtrar por Unidade</Label>
                  <Select value={filtroOpId} onValueChange={setFiltroOpId}>
                    <SelectTrigger className="h-10 bg-background border-none shadow-sm">
                      <SelectValue placeholder="Todas" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todas">Todas as Unidades</SelectItem>
                      {operacoes.map(op => (
                        <SelectItem key={op.id} value={String(op.id)}>{op.nome}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </Card>

            <Card className="card-surface p-0 overflow-hidden">
              {avarias?.length === 0 ? (
                <div className="p-10 text-center">
                  <AlertTriangle className="h-10 w-10 mx-auto text-muted-foreground mb-3 opacity-30" />
                  <p className="text-muted-foreground">Nenhuma perda registrada em definitivo.</p>
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {avariasFiltradas.map((a) => {
                    const prod = produtos?.find((p) => p.id === a.produtoId);
                    const cli = clientes?.find((c) => c.id === a.clienteId);
                    const lote = producoes?.find((p) => p.id === a.producaoId);
                    return (
                      <li key={a.id} className="p-4 sm:p-5 flex items-center justify-between gap-3 hover:bg-muted/20">
                        <div>
                          <p className="font-bold">{prod?.nome}</p>
                          <p className="text-xs text-muted-foreground mt-1">
                            <span className="font-bold border px-1 rounded-sm">{num(a.quantidade)} un</span> · {dateBR(a.data)} · lote {lote?.lote ?? "—"}
                            {cli ? ` · Cliente: ${cli.nome}` : ""}
                          </p>
                          {a.motivo && <p className="text-[10px] text-muted-foreground mt-1.5 uppercase font-medium">{a.motivo}</p>}
                        </div>
                        <div className="text-right flex items-center gap-4">
                          <div>
                             <p className="font-bold text-destructive text-lg">-{brl(a.custoTotal)}</p>
                             <p className="text-[10px] text-muted-foreground uppercase font-black">Prejuízo total</p>
                          </div>
                          {isAdmin && (
                            <Button 
                              size="icon" 
                              variant="ghost" 
                              className="text-muted-foreground hover:bg-destructive hover:text-white"
                              onClick={() => excluirAvaria(a)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
