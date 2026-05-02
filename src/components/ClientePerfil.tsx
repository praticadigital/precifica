import { useLiveQuery } from "dexie-react-hooks";
import { db, Cliente } from "@/lib/db";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ShoppingBag, Star, Calendar, MessageSquare, TrendingUp, History, MapPin } from "lucide-react";
import { brl, dateBR } from "@/lib/format";

interface ClientePerfilProps {
  cliente: Cliente | null;
  isOpen: boolean;
  onClose: () => void;
}

export default function ClientePerfil({ cliente, isOpen, onClose }: ClientePerfilProps) {
  const vendas = useLiveQuery(
    () => (cliente ? db.vendas.where("clienteId").equals(cliente.id!).reverse().toArray() : []),
    [cliente]
  ) || [];

  const pedidos = useLiveQuery(
    () => (cliente ? db.pedidos.where("nomeCliente").equalsIgnoreCase(cliente.nome).reverse().toArray() : []),
    [cliente]
  ) || [];

  if (!cliente) return null;

  const totalGasto = vendas.reduce((acc, v) => acc + v.total, 0);
  const totalCompras = vendas.filter(v => !v.isParcela || v.parcelaInfo?.startsWith("1/")).length;
  const ticketMedio = totalCompras > 0 ? totalGasto / totalCompras : 0;

  // Encontrar produto favorito
  const prodCounts: Record<number, number> = {};
  vendas.forEach(v => {
    if (v.produtoId) {
      prodCounts[v.produtoId] = (prodCounts[v.produtoId] || 0) + (v.quantidade || 1);
    }
  });
  
  const mostBoughtProdId = Object.entries(prodCounts).sort((a, b) => b[1] - a[1])[0]?.[0];

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3 text-2xl font-black">
            <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center text-primary">
               {cliente.nome.charAt(0).toUpperCase()}
            </div>
            <div>
               <p>{cliente.nome}</p>
               <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">{cliente.tipo} • {cliente.tipoPessoa}</p>
            </div>
          </DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
          <Card className="p-4 bg-primary/5 border-primary/20">
             <div className="flex items-center gap-2 text-primary mb-2">
                <TrendingUp className="h-4 w-4" />
                <span className="text-[10px] font-black uppercase tracking-widest">Valor Total Gasto (LTV)</span>
             </div>
             <p className="text-2xl font-black text-primary">{brl(totalGasto)}</p>
             <p className="text-[10px] text-muted-foreground mt-1">Ticket Médio: {brl(ticketMedio)}</p>
          </Card>

          <Card className="p-4 bg-orange-50 border-orange-200">
             <div className="flex items-center gap-2 text-orange-600 mb-2">
                <ShoppingBag className="h-4 w-4" />
                <span className="text-[10px] font-black uppercase tracking-widest">Frequência de Compras</span>
             </div>
             <p className="text-2xl font-black text-orange-700">{totalCompras}</p>
             <p className="text-[10px] text-orange-600/70 mt-1">Pedidos realizados</p>
          </Card>

          <Card className="p-4 bg-emerald-50 border-emerald-200">
             <div className="flex items-center gap-2 text-emerald-600 mb-2">
                <Star className="h-4 w-4" />
                <span className="text-[10px] font-black uppercase tracking-widest">Pontos Fidelidade</span>
             </div>
             <p className="text-2xl font-black text-emerald-700">{cliente.pontosFidelidade || 0}</p>
             <p className="text-[10px] text-emerald-600/70 mt-1">Acumulados</p>
          </Card>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
          <div className="space-y-4">
            <h4 className="font-bold flex items-center gap-2"><MessageSquare className="h-4 w-4 text-primary" /> Preferências e Notas</h4>
            <div className="p-4 bg-muted/30 rounded-xl min-h-[100px] text-sm text-muted-foreground whitespace-pre-wrap">
              {cliente.preferencias || "Nenhuma preferência registrada ainda."}
            </div>
            
            {cliente.dataNascimento && (
              <div className="flex items-center gap-2 text-sm">
                <Calendar className="h-4 w-4 text-primary" />
                <span className="font-bold">Aniversário:</span>
                <span>{dateBR(cliente.dataNascimento)}</span>
              </div>
            )}

            <div className="flex items-center gap-2 text-sm">
              <MapPin className="h-4 w-4 text-primary" />
              <span className="font-bold">Endereço Principal:</span>
              <span className="text-xs truncate">
                {cliente.rua ? `${cliente.rua}, ${cliente.numero}` : "Não informado"}
              </span>
            </div>
          </div>

          <div className="space-y-4">
            <h4 className="font-bold flex items-center gap-2"><History className="h-4 w-4 text-primary" /> Últimos Pedidos</h4>
            <div className="space-y-2">
               {pedidos.slice(0, 5).map(p => (
                 <div key={p.id} className="flex items-center justify-between p-3 bg-card border rounded-lg hover:border-primary/50 transition-colors">
                    <div>
                       <p className="text-xs font-black text-primary">{p.numero}</p>
                       <p className="text-[10px] text-muted-foreground">{dateBR(p.dataPedido)}</p>
                    </div>
                    <div className="text-right">
                       <p className="text-xs font-bold">{brl(p.total)}</p>
                       <Badge variant="outline" className="text-[9px] uppercase h-4">{p.status}</Badge>
                    </div>
                 </div>
               ))}
               {pedidos.length === 0 && <p className="text-xs text-muted-foreground text-center py-4 italic">Nenhum pedido registrado.</p>}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
