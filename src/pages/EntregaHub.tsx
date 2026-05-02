import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, Pedido } from "@/lib/db";
import PageHeader from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Truck, MapPin, CheckCircle, ExternalLink, Package, Phone, Clock, Timer, MessageSquare, Save } from "lucide-react";
import { toast } from "sonner";
import { Label } from "@/components/ui/label";
import { brl } from "@/lib/format";
import HelpTooltip from "@/components/HelpTooltip";

export default function EntregaHub() {
  const [activeTab, setActiveTab] = useState("pendentes");
  const [tempoMedio, setTempoMedio] = useState(30); // 30 min por entrega padrão
  
  const allPedidos = useLiveQuery(() => 
    db.pedidos.where("status").anyOf("pronto", "em_rota").toArray()
  , []) || [];

  const clientes = useLiveQuery(() => db.clientes.toArray(), []) || [];

  // Ordenação inteligente por compromisso, faturamento e restrição de horário
  const sortPedidos = (list: Pedido[]) => {
    return [...list].sort((a, b) => {
      // 1. Prioridade para agendamentos mais próximos de vencer (Compromisso)
      if (a.dataEntregaSolicitada && b.dataEntregaSolicitada) {
        return a.dataEntregaSolicitada - b.dataEntregaSolicitada;
      }
      
      // 2. Prioridade por FATURAMENTO (Cliente com maior pedido tem prioridade)
      if (Math.abs(b.total - a.total) > 0.01) {
        return b.total - a.total;
      }
      
      // 3. Prioridade para clientes com horário de recebimento restrito (quem fecha primeiro)
      const cliA = clientes.find(c => c.id === a.clienteId);
      const cliB = clientes.find(c => c.id === b.clienteId);
      
      if (cliA?.recebimentoFim && cliB?.recebimentoFim) {
        return cliA.recebimentoFim.localeCompare(cliB.recebimentoFim);
      }

      // 4. Padrão por sequência manual
      return (a.sequenciaRota || 0) - (b.sequenciaRota || 0);
    });
  };

  const pendentes = sortPedidos(allPedidos.filter(p => p.status === "pronto"));
  const emRota = sortPedidos(allPedidos.filter(p => p.status === "em_rota"));
  
  // O tempo total agora foca na aba ativa ou no que falta
  const pedidosVisiveis = activeTab === "pendentes" ? pendentes : emRota;

  const totalMinutos = pedidosVisiveis.length * tempoMedio;
  const horas = Math.floor(totalMinutos / 60);
  const minutos = totalMinutos % 60;

  const previsaoRetorno = new Date(Date.now() + totalMinutos * 60000).toLocaleTimeString("pt-BR", { 
    hour: "2-digit", 
    minute: "2-digit" 
  });

  const atualizarStatus = async (pedido: Pedido, novoStatus: "em_rota" | "entregue") => {
    try {
      await db.pedidos.update(pedido.id!, { 
        status: novoStatus,
        dataEntregaRealizada: novoStatus === "entregue" ? Date.now() : undefined
      });
      toast.success(novoStatus === "em_rota" ? "Entrega iniciada!" : "Entrega finalizada com sucesso!");
    } catch (e) {
      toast.error("Erro ao atualizar status.");
    }
  };

  const abrirMapa = (p: Pedido) => {
    const endereco = `${p.ruaEntrega || ""}, ${p.numeroEntrega || ""} - ${p.bairroEntrega || ""}, ${p.cidadeEntrega || ""} - ${p.estadoEntrega || ""}`;
    const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(endereco)}`;
    window.open(url, "_blank");
  };

  const DeliveryCard = ({ pedido }: { pedido: Pedido }) => {
    const [obs, setObs] = useState(pedido.observacoesEntrega || "");
    const [savingObs, setSavingObs] = useState(false);

    const handleSaveObs = async () => {
      setSavingObs(true);
      try {
        await db.pedidos.update(pedido.id!, { observacoesEntrega: obs });
        toast.success("Observação salva!");
      } catch (e) {
        toast.error("Erro ao salvar observação.");
      } finally {
        setSavingObs(false);
      }
    };

    return (
      <Card className="card-surface p-5 hover:border-primary/30 transition-all border-l-4 border-l-primary/20">
        <div className="flex justify-between items-start mb-4">
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground bg-secondary px-2 py-1 rounded">
              {pedido.numero}
            </span>
            <h3 className="font-bold text-lg mt-1 truncate max-w-[150px]">{pedido.nomeCliente}</h3>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-bold text-muted-foreground uppercase">Total</p>
            <p className="font-black text-primary">{brl(pedido.total)}</p>
          </div>
        </div>

        <div className="space-y-3 mb-4">
          <div className="flex items-start gap-2 text-sm bg-muted/30 p-3 rounded-xl">
            <MapPin className="h-4 w-4 text-primary mt-0.5 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="font-bold text-foreground text-xs leading-tight">
                {pedido.ruaEntrega ? `${pedido.ruaEntrega}, ${pedido.numeroEntrega}` : "Endereço não estruturado"}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {pedido.bairroEntrega} • {pedido.cidadeEntrega}/{pedido.estadoEntrega}
              </p>
              {pedido.pontoReferenciaEntrega && (
                <div className="mt-2 py-1 px-2 bg-primary/5 rounded border border-primary/10">
                  <p className="text-[10px] text-primary font-bold italic">Ref: {pedido.pontoReferenciaEntrega}</p>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
              <div className="flex items-center gap-2 text-[11px] text-muted-foreground bg-secondary/50 px-2 py-1.5 rounded-lg">
                  <Package className="h-3.5 w-3.5" />
                  <span className="font-medium">{pedido.itens.length} {pedido.itens.length === 1 ? "item" : "itens"}</span>
              </div>

              {pedido.telefoneCliente && (
              <div className="flex items-center gap-2 text-[11px] text-muted-foreground bg-secondary/50 px-2 py-1.5 rounded-lg">
                  <Phone className="h-3.5 w-3.5" />
                  <span className="font-medium truncate">{pedido.telefoneCliente}</span>
              </div>
              )}
          </div>

          {/* Info de Recebimento */}
          {(() => {
            const cli = clientes.find(c => c.id === pedido.clienteId);
            if (!cli?.recebimentoInicio) return null;
            return (
              <div className="flex items-center gap-2 p-2 bg-orange-50 border border-orange-100 rounded-lg">
                <Clock className="h-3.5 w-3.5 text-orange-600" />
                <p className="text-[10px] font-bold text-orange-800 uppercase">
                  Recebimento: {cli.recebimentoInicio} às {cli.recebimentoFim}
                </p>
              </div>
            );
          })()}
        </div>

        <div className="space-y-2 mb-6">
          <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
            <MessageSquare className="h-3 w-3" /> Notas do Entregador
          </Label>
          <div className="relative group/obs">
            <Textarea 
              placeholder="Ex: Deixado na portaria, cliente não atendeu..."
              className="text-xs resize-none h-16 bg-muted/20 border-none ring-1 ring-border/50 focus-visible:ring-primary pr-10"
              value={obs}
              onChange={(e) => setObs(e.target.value)}
              onBlur={handleSaveObs}
            />
            {obs !== (pedido.observacoesEntrega || "") && (
              <Button 
                size="icon" 
                variant="ghost" 
                className="absolute right-2 bottom-2 h-7 w-7 text-primary animate-in fade-in zoom-in"
                onClick={handleSaveObs}
                disabled={savingObs}
              >
                <Save className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </div>

        <div className="flex gap-2">
          <Button 
            variant="outline" 
            className="flex-1 h-10 text-xs font-black uppercase tracking-tighter"
            onClick={() => abrirMapa(pedido)}
          >
            <ExternalLink className="h-3.5 w-3.5 mr-2" /> Abrir Maps
          </Button>
          {pedido.status === "pronto" ? (
            <Button 
              className="flex-1 h-10 text-xs font-black uppercase tracking-tighter shadow-lg shadow-primary/20"
              onClick={() => atualizarStatus(pedido, "em_rota")}
            >
              <Truck className="h-3.5 w-3.5 mr-2" /> Iniciar Rota
            </Button>
          ) : (
            <Button 
              className="flex-1 h-10 text-xs font-black uppercase tracking-tighter bg-green-600 hover:bg-green-700 shadow-lg shadow-green-500/20"
              onClick={() => atualizarStatus(pedido, "entregue")}
            >
              <CheckCircle className="h-3.5 w-3.5 mr-2" /> Confirmar
            </Button>
          )}
        </div>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader 
        title="Logística e Entregas" 
        description="Gestão de rotas e acompanhamento de motoboys"
        tutorialId="entregas"
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="card-surface p-4 bg-primary/5 border-primary/20 flex items-center gap-4">
          <div className="h-12 w-12 bg-primary rounded-xl flex items-center justify-center shrink-0 shadow-lg shadow-primary/20">
            <Timer className="h-6 w-6 text-white" />
          </div>
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-primary">Tempo Estimado Total</p>
            <p className="text-xl font-black text-foreground">
              {horas > 0 ? `${horas}h ` : ""}{minutos}min
            </p>
            <p className="text-[10px] text-primary font-bold uppercase mt-1">Retorno: {previsaoRetorno}</p>
          </div>
        </Card>

        <Card className="card-surface p-4 flex items-center gap-4">
          <div className="h-12 w-12 bg-secondary rounded-xl flex items-center justify-center shrink-0">
            <Truck className="h-6 w-6 text-muted-foreground" />
          </div>
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Total de Paradas</p>
            <p className="text-xl font-black text-foreground">{pedidosVisiveis.length}</p>
          </div>
        </Card>

        <Card className="card-surface p-4 flex items-center gap-4 md:col-span-2">
          <div className="flex-1">
            <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-2 flex items-center gap-1">
              Ajustar Tempo Médio por Entrega (minutos)
              <HelpTooltip content="Base para calcular o horário de retorno previsto do motoboy. Se o trajeto médio for 30min e houver 3 pedidos em rota, a previsão será em 1h30m." />
            </Label>
            <div className="flex items-center gap-4">
                <input 
                    type="range" 
                    min="5" 
                    max="120" 
                    step="5"
                    value={tempoMedio}
                    onChange={(e) => setTempoMedio(parseInt(e.target.value))}
                    className="flex-1 accent-primary h-2 bg-secondary rounded-lg appearance-none cursor-pointer"
                />
                <span className="font-black text-primary w-12 text-center">{tempoMedio}m</span>
            </div>
          </div>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid grid-cols-2 max-w-md bg-card border p-1 rounded-xl h-12 shadow-sm">
          <TabsTrigger value="pendentes" className="rounded-lg font-black text-xs uppercase tracking-widest data-[state=active]:bg-primary data-[state=active]:text-white transition-all flex items-center gap-1">
            A Entregar ({pendentes.length})
            <HelpTooltip content="Pedidos que estão prontos na loja, aguardando o motoboy retirar." className="data-[state=active]:text-white/80" />
          </TabsTrigger>
          <TabsTrigger value="em_rota" className="rounded-lg font-black text-xs uppercase tracking-widest data-[state=active]:bg-orange-500 data-[state=active]:text-white transition-all flex items-center gap-1">
            Em Rota ({emRota.length})
            <HelpTooltip content="Pedidos que o motoboy já levou e estão a caminho do cliente." className="data-[state=active]:text-white/80" />
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pendentes" className="mt-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
          {pendentes.length === 0 ? (
            <Card className="card-surface p-12 text-center border-dashed">
                <div className="h-16 w-16 bg-muted/30 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Package className="h-8 w-8 text-muted-foreground/30" />
                </div>
                <h3 className="text-lg font-semibold mb-1">Tudo em ordem!</h3>
                <p className="text-muted-foreground text-sm max-w-xs mx-auto">
                    Não há pedidos prontos aguardando entrega no momento.
                </p>
            </Card>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {pendentes.map(p => <DeliveryCard key={p.id} pedido={p} />)}
            </div>
          )}
        </TabsContent>

        <TabsContent value="em_rota" className="mt-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
          {emRota.length === 0 ? (
            <Card className="card-surface p-12 text-center border-dashed">
                <div className="h-16 w-16 bg-muted/30 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Truck className="h-8 w-8 text-muted-foreground/30" />
                </div>
                <h3 className="text-lg font-semibold mb-1">Base Vazia</h3>
                <p className="text-muted-foreground text-sm max-w-xs mx-auto">
                    Não há entregadores em rota no momento.
                </p>
            </Card>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {emRota.map(p => <DeliveryCard key={p.id} pedido={p} />)}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
