import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, Solicitacao } from "@/lib/db";
import { trackDeletion } from "@/lib/sync";
import PageHeader from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { 
  CheckCircle2, 
  XCircle, 
  Clock, 
  ShieldAlert, 
  User, 
  Calendar,
  Info,
  Trash2,
  Undo2
} from "lucide-react";
import { brl, dateBR, num } from "@/lib/format";

export default function Solicitacoes() {
  const solicitacoes = useLiveQuery(() => db.solicitacoes.orderBy("data").reverse().toArray(), []);
  const [loading, setLoading] = useState<number | null>(null);

  const processarSolicitacao = async (s: Solicitacao, aprovado: boolean) => {
    if (!s.id) return;
    setLoading(s.id);
    
    try {
      if (aprovado) {
        await executarAcao(s);
        await db.solicitacoes.update(s.id, { status: "aprovado" });
        toast.success("Solicitação aprovada e ação executada.");
      } else {
        await db.solicitacoes.update(s.id, { status: "rejeitado" });
        toast.info("Solicitação rejeitada.");
      }
    } catch (error: any) {
      console.error(error);
      toast.error("Erro ao processar: " + error.message);
    } finally {
      setLoading(null);
    }
  };

  const executarAcao = async (s: Solicitacao) => {
    const { tipo, dados } = s;

    switch (tipo) {
      case "excluir_venda":
        await db.transaction("rw", [db.vendas, db.producoes], async () => {
          const v = dados;
          const lote = await db.producoes.get(v.producaoId);
          if (lote) {
            await db.producoes.update(lote.id!, { 
              estoqueRestante: lote.estoqueRestante + v.quantidade 
            });
          }
          await trackDeletion("vendas", v.id);
          await db.vendas.delete(v.id!);
        });
        break;

      case "excluir_producao":
        await db.transaction("rw", [db.producoes, db.compras, db.receitas], async () => {
          const l = dados;
          // Lógica de reverter insumos (simplificada aqui para brevidade, idealmente reutilizar função)
          const r = await db.receitas.where("produtoId").equals(l.produtoId).first();
          if (r && r.rendimento > 0) {
            const multiplo = (l.quantidade / r.rendimento);
            for (const item of r.itens) {
              let qtdParaDevolver = item.quantidade * multiplo;
              const comprasInsumo = await db.compras.where("insumoId").equals(item.insumoId).sortBy("data");
              for (const c of comprasInsumo.reverse()) {
                if (qtdParaDevolver <= 0) break;
                const qtdAtual = c.quantidadeRestante !== undefined ? c.quantidadeRestante : c.quantidade;
                const espaco = c.quantidade - qtdAtual;
                if (espaco > 0) {
                  const devolvido = Math.min(espaco, qtdParaDevolver);
                  await db.compras.update(c.id!, { quantidadeRestante: qtdAtual + devolvido });
                  qtdParaDevolver -= devolvido;
                }
              }
            }
          }
          await trackDeletion("producoes", l.id);
          await db.producoes.delete(l.id!);
        });
        break;

      case "excluir_compra_revenda":
        const { id, loteObj } = dados;
        if (loteObj) {
           await trackDeletion("producoes", id);
           await db.producoes.delete(id);
        }
        break;

      case "excluir_compra_insumo":
        if (dados.action === "delete_insumo") {
          const purchases = await db.compras.where("insumoId").equals(dados.insId).toArray();
          for (const p of purchases) {
            await trackDeletion("compras", p.id);
          }
          await trackDeletion("insumos", dados.insId);
          await db.compras.where("insumoId").equals(dados.insId).delete();
          await db.insumos.delete(dados.insId);
        } else {
          await trackDeletion("compras", dados.id);
          await db.compras.delete(dados.id);
        }
        break;

      case "excluir_avaria":
        await db.transaction("rw", [db.avarias, db.producoes], async () => {
          const a = dados;
          const lote = await db.producoes.get(a.producaoId);
          if (lote) {
            await db.producoes.update(lote.id!, { 
              estoqueRestante: lote.estoqueRestante + a.quantidade 
            });
          }
          await trackDeletion("avarias", a.id);
          await db.avarias.delete(a.id!);
        });
        break;

      case "excluir_despesa":
        await trackDeletion("despesas", dados.id);
        await db.despesas.delete(dados.id);
        break;
    }
  };

  const getLabelTipo = (tipo: string) => {
    const labels: any = {
      excluir_venda: "Exclusão de Venda",
      excluir_producao: "Exclusão de Lote Produzido",
      excluir_compra_revenda: "Exclusão de Compra Revenda",
      excluir_compra_insumo: "Exclusão de Compra de Insumo",
      excluir_avaria: "Exclusão de Avaria",
      excluir_despesa: "Exclusão de Despesa"
    };
    return labels[tipo] || tipo;
  };

  return (
    <div className="space-y-6">
      <PageHeader 
        title="Solicitações de Aprovação" 
        description="Gerencie pedidos de exclusão e cancelamento feitos por outros usuários."
        icon={ShieldAlert}
      />

      <div className="grid gap-4">
        {solicitacoes?.length === 0 ? (
          <Card className="p-12 text-center border-dashed">
            <Clock className="h-12 w-12 mx-auto text-muted-foreground opacity-20 mb-4" />
            <p className="text-muted-foreground">Nenhuma solicitação pendente no momento.</p>
          </Card>
        ) : (
          solicitacoes?.map((s) => (
            <Card key={s.id} className={`p-4 border-l-4 transition-all ${s.status === 'pendente' ? 'border-l-orange-500' : s.status === 'aprovado' ? 'border-l-emerald-500' : 'border-l-destructive'}`}>
              <div className="flex flex-col md:flex-row justify-between gap-4">
                <div className="space-y-1 flex-1">
                  <div className="flex items-center gap-2">
                    <Badge variant={s.status === 'pendente' ? 'outline' : s.status === 'aprovado' ? 'secondary' : 'destructive'} className="uppercase text-[10px] font-black">
                      {s.status}
                    </Badge>
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <Calendar className="h-3 w-3" /> {dateBR(s.data)}
                    </span>
                  </div>
                  <h3 className="font-bold text-lg flex items-center gap-2">
                    <Undo2 className="h-4 w-4 text-primary" /> {getLabelTipo(s.tipo)}
                  </h3>
                  <p className="text-sm text-muted-foreground flex items-center gap-1">
                    <User className="h-3 w-3" /> Solicitado por: <span className="font-bold text-foreground">{s.usuarioNome}</span>
                  </p>
                  
                  <div className="mt-4 p-3 bg-muted/30 rounded-lg border border-border text-xs">
                    <p className="font-bold uppercase text-[9px] text-muted-foreground mb-1 flex items-center gap-1">
                      <Info className="h-3 w-3" /> Detalhes do Registro:
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {s.tipo === 'excluir_venda' && (
                        <>
                          <div><span className="text-muted-foreground">Valor:</span> {brl(s.dados.total)}</div>
                          <div><span className="text-muted-foreground">Qtd:</span> {num(s.dados.quantidade)} un</div>
                        </>
                      )}
                      {s.tipo === 'excluir_producao' && (
                        <>
                          <div><span className="text-muted-foreground">Lote:</span> {s.dados.lote}</div>
                          <div><span className="text-muted-foreground">Qtd:</span> {num(s.dados.quantidade)} un</div>
                        </>
                      )}
                      {s.tipo === 'excluir_despesa' && (
                        <>
                          <div><span className="text-muted-foreground">Valor:</span> {brl(s.dados.despesaObj.valor)}</div>
                          <div><span className="text-muted-foreground">Desc:</span> {s.dados.despesaObj.descricao}</div>
                        </>
                      )}
                      {/* Outros tipos podem ser detalhados aqui */}
                    </div>
                  </div>
                </div>

                {s.status === 'pendente' && (
                  <div className="flex items-center gap-2 self-end md:self-center">
                    <Button 
                      variant="outline" 
                      className="text-destructive hover:bg-destructive/10 border-destructive/20 h-10 px-4"
                      onClick={() => processarSolicitacao(s, false)}
                      disabled={loading === s.id}
                    >
                      <XCircle className="h-4 w-4 mr-2" /> Rejeitar
                    </Button>
                    <Button 
                      className="bg-emerald-600 hover:bg-emerald-700 text-white h-10 px-6"
                      onClick={() => processarSolicitacao(s, true)}
                      disabled={loading === s.id}
                    >
                      <CheckCircle2 className="h-4 w-4 mr-2" /> Aprovar Ação
                    </Button>
                  </div>
                )}
                
                {s.status !== 'pendente' && (
                   <div className="flex items-center gap-2 self-end md:self-center opacity-50">
                      <p className="text-xs italic">
                        {s.status === 'aprovado' ? "Ação concluída com sucesso." : "Solicitação foi negada."}
                      </p>
                      <Button variant="ghost" size="icon" onClick={() => db.solicitacoes.delete(s.id!)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                   </div>
                )}
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
