import { useState, useEffect } from "react";
import { db, Produto } from "@/lib/db";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { brl, maskPhone, maskCEP } from "@/lib/format";
import { Plus, Minus, Trash2, ShoppingCart, Loader2, MapPin } from "lucide-react";
import { useLiveQuery } from "dexie-react-hooks";

interface ItemPedido {
  produto: Produto;
  quantidade: number;
  precoUnitario: number;
}

export default function NovoPedidoModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [nomeCliente, setNomeCliente] = useState("");
  const [telefoneCliente, setTelefoneCliente] = useState("");
  const [dataEntrega, setDataEntrega] = useState("");
  const [itens, setItens] = useState<ItemPedido[]>([]);
  const [produtoSelecionadoId, setProdutoSelecionadoId] = useState("");
  const [saving, setSaving] = useState(false);
  const [clienteId, setClienteId] = useState<number | null>(null);
  const [rua, setRua] = useState("");
  const [numero, setNumero] = useState("");
  const [bairro, setBairro] = useState("");
  const [cidade, setCidade] = useState("");
  const [estado, setEstado] = useState("");
  const [cep, setCep] = useState("");
  const [pontoReferencia, setPontoReferencia] = useState("");
  const [isFetchingCep, setIsFetchingCep] = useState(false);

  const produtos = useLiveQuery(() => db.produtos.toArray(), []) || [];
  const clientes = useLiveQuery(() => db.clientes.toArray(), []) || [];

  useEffect(() => {
    if (isOpen) {
      setNomeCliente("");
      setTelefoneCliente("");
      setDataEntrega("");
      setItens([]);
      setProdutoSelecionadoId("");
      setClienteId(null);
      setRua(""); setNumero(""); setBairro(""); setCidade(""); setEstado(""); setCep(""); setPontoReferencia("");
    }
  }, [isOpen]);

  // CEP Lookup
  useEffect(() => {
    const fetchCep = async () => {
      const cleanCep = cep.replace(/\D/g, "");
      if (cleanCep.length === 8) {
        setIsFetchingCep(true);
        try {
          const res = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`);
          if (res.ok) {
            const data = await res.json();
            if (!data.erro) {
              if (data.logradouro) setRua(data.logradouro);
              if (data.bairro) setBairro(data.bairro);
              if (data.localidade) setCidade(data.localidade);
              if (data.uf) setEstado(data.uf);
              toast.success("Endereço preenchido via CEP");
            }
          }
        } catch (error) {
          // Silencioso em caso de erro na busca automática
        } finally {
          setIsFetchingCep(false);
        }
      }
    };
    fetchCep();
  }, [cep]);

  const handleClienteChange = (nome: string) => {
    setNomeCliente(nome);
    const existing = clientes.find(c => c.nome.toLowerCase() === nome.toLowerCase());
    if (existing) {
      setTelefoneCliente(existing.telefone || "");
      setClienteId(existing.id || null);
      setRua(existing.rua || "");
      setNumero(existing.numero || "");
      setBairro(existing.bairro || "");
      setCidade(existing.cidade || "");
      setEstado(existing.estado || "");
      setCep(existing.cep || "");
      setPontoReferencia(existing.pontoReferencia || "");
    } else {
      setClienteId(null);
    }
  };

  const handleAddItem = () => {
    if (!produtoSelecionadoId) return;
    const produto = produtos.find(p => p.id === parseInt(produtoSelecionadoId));
    if (!produto) return;

    const exist = itens.find(i => i.produto.id === produto.id);
    if (exist) {
      setItens(itens.map(i => i.produto.id === produto.id ? { ...i, quantidade: i.quantidade + 1 } : i));
    } else {
      setItens([...itens, { produto, quantidade: 1, precoUnitario: produto.precoVendaSugerido || 0 }]);
    }
    setProdutoSelecionadoId("");
  };

  const removeItem = (id: number) => {
    setItens(itens.filter(i => i.produto.id !== id));
  };

  const updateQtd = (id: number, delta: number) => {
    setItens(itens.map(i => {
      if (i.produto.id === id) {
        const nova = i.quantidade + delta;
        return { ...i, quantidade: nova > 0 ? nova : 1 };
      }
      return i;
    }));
  };

  const updatePrice = (id: number, price: number) => {
    setItens(itens.map(i => i.produto.id === id ? { ...i, precoUnitario: price } : i));
  };

  const total = itens.reduce((acc, item) => acc + (item.precoUnitario * item.quantidade), 0);

  const handleSalvar = async () => {
    if (!nomeCliente.trim()) return toast.error("Informe o nome do cliente.");
    if (itens.length === 0) return toast.error("Adicione pelo menos um produto.");

    setSaving(true);
    try {
      const tsEntrega = dataEntrega ? new Date(dataEntrega + "T12:00:00").getTime() : undefined;
      const numero = `PED-${Math.floor(Math.random() * 100000).toString().padStart(5, "0")}`;

      // Se o cliente não existe, criar novo cadastro
      let finalClienteId = clienteId;
      if (!finalClienteId) {
        finalClienteId = await db.clientes.add({
          nome: nomeCliente,
          tipo: "direto",
          telefone: telefoneCliente,
          rua,
          numero,
          bairro,
          cidade,
          estado,
          cep,
          pontoReferencia,
          synced: 0
        });
        toast.success(`Novo cliente "${nomeCliente}" cadastrado automaticamente.`);
      }

      const itensDb = itens.map(i => ({
        produtoId: i.produto.id!,
        nomeProduto: i.produto.nome,
        quantidade: i.quantidade,
        precoUnitario: i.precoUnitario,
        subtotal: i.precoUnitario * i.quantidade
      }));

      await db.pedidos.add({
        numero,
        nomeCliente,
        clienteId: finalClienteId || undefined,
        telefoneCliente: telefoneCliente || "Não informado",
        ruaEntrega: rua,
        numeroEntrega: numero,
        bairroEntrega: bairro,
        cidadeEntrega: cidade,
        estadoEntrega: estado,
        cepEntrega: cep,
        pontoReferenciaEntrega: pontoReferencia,
        itens: itensDb,
        total,
        status: "novo",
        dataPedido: Date.now(),
        dataEntregaProposta: tsEntrega,
        synced: 0
      });

      toast.success("Pedido registrado com sucesso!");
      onClose();
    } catch (e) {
      toast.error("Erro ao salvar pedido.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShoppingCart className="h-5 w-5 text-primary" />
            Novo Pedido Manual
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 py-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Nome do Cliente</Label>
              <Input 
                list="clientes-list"
                value={nomeCliente} 
                onChange={e => handleClienteChange(e.target.value)} 
                placeholder="Ex: Maria Silva" 
              />
              <datalist id="clientes-list">
                {clientes.map(c => (
                  <option key={c.id} value={c.nome} />
                ))}
              </datalist>
            </div>
            <div className="space-y-2">
              <Label>Telefone / WhatsApp</Label>
              <Input value={telefoneCliente} onChange={e => setTelefoneCliente(maskPhone(e.target.value))} placeholder="(11) 99999-9999" />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Data de Entrega (Opcional)</Label>
              <Input type="date" value={dataEntrega} onChange={e => setDataEntrega(e.target.value)} />
            </div>
          </div>

          <div className="bg-muted/30 p-4 rounded-xl border border-border/50 space-y-4">
            <h4 className="text-sm font-semibold flex items-center gap-2">
              <MapPin className="h-4 w-4 text-primary" /> Endereço de Entrega
            </h4>
            
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="cep-p">
                  CEP
                  {isFetchingCep && <span className="ml-2 text-xs text-primary animate-pulse">Buscando...</span>}
                </Label>
                <Input id="cep-p" placeholder="00000-000" value={cep} onChange={(e) => setCep(maskCEP(e.target.value))} />
              </div>
              <div className="grid gap-2 sm:col-span-2">
                <Label htmlFor="rua-p">Rua</Label>
                <Input id="rua-p" value={rua} onChange={(e) => setRua(e.target.value)} />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="num-p">Número</Label>
                <Input id="num-p" value={numero} onChange={(e) => setNumero(e.target.value)} />
              </div>
              <div className="grid gap-2 sm:col-span-2">
                <Label htmlFor="bair-p">Bairro</Label>
                <Input id="bair-p" value={bairro} onChange={(e) => setBairro(e.target.value)} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="est-p">UF</Label>
                <Input id="est-p" maxLength={2} value={estado} onChange={(e) => setEstado(e.target.value.toUpperCase())} />
              </div>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="cid-p">Cidade</Label>
              <Input id="cid-p" value={cidade} onChange={(e) => setCidade(e.target.value)} />
            </div>
          </div>

          <div className="space-y-3 bg-muted/20 p-4 rounded-xl border border-border">
            <Label className="font-bold">Produtos do Pedido</Label>
            <div className="flex gap-2">
              <select 
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background"
                value={produtoSelecionadoId}
                onChange={e => setProdutoSelecionadoId(e.target.value)}
              >
                <option value="">Selecione um produto...</option>
                {produtos.map(p => (
                  <option key={p.id} value={p.id}>{p.nome} - {brl(p.precoVendaSugerido || 0)}</option>
                ))}
              </select>
              <Button type="button" onClick={handleAddItem} disabled={!produtoSelecionadoId}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>

            {itens.length > 0 ? (
              <div className="mt-4 space-y-2">
                {itens.map(item => (
                  <div key={item.produto.id} className="flex items-center justify-between bg-card p-2 rounded-lg border shadow-sm">
                    <div className="flex-1 min-w-0 pr-2">
                      <p className="text-sm font-bold truncate">{item.produto.nome}</p>
                      <div className="flex items-center gap-1 mt-1">
                        <span className="text-[10px] text-muted-foreground font-black">R$</span>
                        <Input 
                          type="number"
                          step="0.01"
                          className="h-6 w-20 text-[11px] p-1 font-bold"
                          value={item.precoUnitario}
                          onChange={(e) => updatePrice(item.produto.id!, parseFloat(e.target.value) || 0)}
                        />
                        <span className="text-[10px] text-muted-foreground">/ unid.</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1 bg-muted rounded-md p-1">
                        <button type="button" onClick={() => updateQtd(item.produto.id!, -1)} className="p-1 hover:bg-background rounded">
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="text-sm font-bold w-6 text-center">{item.quantidade}</span>
                        <button type="button" onClick={() => updateQtd(item.produto.id!, 1)} className="p-1 hover:bg-background rounded">
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <div className="w-20 text-right text-sm font-black text-primary">
                        {brl(item.precoUnitario * item.quantidade)}
                      </div>
                      <button type="button" onClick={() => removeItem(item.produto.id!)} className="p-1 text-destructive hover:bg-destructive/10 rounded">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
                
                <div className="flex justify-between items-center pt-3 mt-3 border-t border-border">
                  <span className="font-bold">Total do Pedido:</span>
                  <span className="text-xl font-black text-primary">{brl(total)}</span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-center text-muted-foreground py-4 italic">Nenhum produto adicionado.</p>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={handleSalvar} disabled={saving || itens.length === 0}>
            {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <ShoppingCart className="h-4 w-4 mr-2" />}
            Confirmar Pedido
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
