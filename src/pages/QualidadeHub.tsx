import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, InspeccaoQualidade, Producao } from "@/lib/db";
import PageHeader from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  ClipboardCheck, 
  AlertCircle, 
  CheckCircle2, 
  XCircle, 
  History, 
  Plus, 
  Search,
  Check,
  X
} from "lucide-react";
import { dateBR, num } from "@/lib/format";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Settings2, Trash2 } from "lucide-react";
import HelpTooltip from "@/components/HelpTooltip";

const DEFAULT_CHECKLIST = [
  "Embalagem íntegra",
  "Data de validade visível",
  "Aspecto visual padrão",
  "Peso/Volume correto",
];

export default function QualidadeHub() {
  const producoes = useLiveQuery(() => db.producoes.reverse().toArray(), []) || [];
  const produtos = useLiveQuery(() => db.produtos.toArray(), []) || [];
  const inspecoes = useLiveQuery(() => db.qualidade.reverse().toArray(), []) || [];
  
  const [searchTerm, setSearchTerm] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [selectedProd, setSelectedProd] = useState<Producao | null>(null);
  const [configProduct, setConfigProduct] = useState<number | null>(null);
  
  // Form state
  const [status, setStatus] = useState<"aprovado" | "reprovado" | "alerta">("aprovado");
  const [observacoes, setObservacoes] = useState("");
  const [checklist, setChecklist] = useState<{ item: string; ok: boolean }[]>([]);

  // Config state
  const [customItems, setCustomItems] = useState<string[]>([]);
  const [newItem, setNewItem] = useState("");

  const toggleCheck = (index: number) => {
    const newCheck = [...checklist];
    newCheck[index].ok = !newCheck[index].ok;
    setChecklist(newCheck);
  };

  const abrirInspeccao = (p: Producao) => {
    setSelectedProd(p);
    const prod = produtos.find(item => item.id === p.produtoId);
    const baseItems = prod?.checklistQualidade && prod.checklistQualidade.length > 0 
      ? prod.checklistQualidade 
      : DEFAULT_CHECKLIST;
    
    setChecklist(baseItems.map(item => ({ item, ok: true })));
    setIsModalOpen(true);
  };

  const abrirConfigChecklist = (produtoId: number) => {
    setConfigProduct(produtoId);
    const prod = produtos.find(p => p.id === produtoId);
    setCustomItems(prod?.checklistQualidade || DEFAULT_CHECKLIST);
    setIsConfigModalOpen(true);
  };

  const salvarConfigChecklist = async () => {
    if (configProduct === null) return;
    try {
      await db.produtos.update(configProduct, { checklistQualidade: customItems });
      toast.success("Checklist personalizado salvo!");
      setIsConfigModalOpen(false);
    } catch (e) {
      toast.error("Erro ao salvar checklist");
    }
  };

  const salvarInspeccao = async () => {
    if (!selectedProd) return;
    
    const user = JSON.parse(localStorage.getItem("precifica_user") || "{}");
    
    const nova: InspeccaoQualidade = {
      producaoId: selectedProd.id!,
      data: Date.now(),
      status,
      checklist,
      observacoes,
      usuarioId: user.id || "unknown",
      synced: 0
    };

    await db.qualidade.add(nova);
    toast.success("Inspeção registrada com sucesso!");
    setIsModalOpen(false);
    setObservacoes("");
  };

  const getProdutoNome = (id: number) => produtos.find(p => p.id === id)?.nome || "Produto removido";

  const getInspeccao = (prodId: number) => inspecoes.find(i => i.producaoId === prodId);

  return (
    <div className="space-y-6">
      <PageHeader 
        title="Controle de Qualidade" 
        description="Checklist de produção, inspeções de lotes e registro de conformidade"
        tutorialId="qualidade"
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
         <Card className="p-4 bg-emerald-50 border-emerald-100 flex items-center gap-4">
            <div className="h-10 w-10 rounded-full bg-emerald-500 flex items-center justify-center text-white">
               <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
               <p className="text-2xl font-black text-emerald-700">{inspecoes.filter(i => i.status === 'aprovado').length}</p>
               <p className="text-[10px] font-bold text-emerald-600 uppercase flex items-center gap-1">Aprovados <HelpTooltip content="Lotes que passaram em todos os itens do checklist de qualidade." /></p>
            </div>
         </Card>
         
         <Card className="p-4 bg-red-50 border-red-100 flex items-center gap-4">
            <div className="h-10 w-10 rounded-full bg-red-500 flex items-center justify-center text-white">
               <XCircle className="h-6 w-6" />
            </div>
            <div>
               <p className="text-2xl font-black text-red-700">{inspecoes.filter(i => i.status === 'reprovado').length}</p>
               <p className="text-[10px] font-bold text-red-600 uppercase flex items-center gap-1">Reprovados <HelpTooltip content="Lotes que falharam em itens críticos e não devem ser vendidos." /></p>
            </div>
         </Card>

         <Card className="p-4 bg-orange-50 border-orange-100 flex items-center gap-4">
            <div className="h-10 w-10 rounded-full bg-orange-500 flex items-center justify-center text-white">
               <AlertCircle className="h-6 w-6" />
            </div>
            <div>
               <p className="text-2xl font-black text-orange-700">{inspecoes.filter(i => i.status === 'alerta').length}</p>
               <p className="text-[10px] font-bold text-orange-600 uppercase flex items-center gap-1">Com Alerta <HelpTooltip content="Lotes com observações pontuais que exigem atenção, mas foram liberados." /></p>
            </div>
         </Card>

         <Card className="p-4 bg-primary/5 border-primary/10 flex items-center gap-4">
            <div className="h-10 w-10 rounded-full bg-primary flex items-center justify-center text-white">
               <ClipboardCheck className="h-6 w-6" />
            </div>
            <div>
               <p className="text-2xl font-black text-primary">{inspecoes.length}</p>
               <p className="text-[10px] font-bold text-primary/70 uppercase">Total Inspeções</p>
            </div>
         </Card>
      </div>

      <div className="relative group">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
        <Input 
          placeholder="Buscar lote ou produto..." 
          className="pl-10 h-12 bg-card border-none ring-1 ring-border focus-visible:ring-2 focus-visible:ring-primary"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      <div className="space-y-4">
         <h3 className="font-black text-lg flex items-center gap-2">
            <History className="h-5 w-5 text-primary" /> Lotes Recentes para Inspeção
         </h3>
         
         <div className="grid gap-4">
            {([...producoes] || [])
              .sort((a, b) => {
                const inspA = getInspeccao(a.id!);
                const inspB = getInspeccao(b.id!);
                // Pendentes primeiro
                if (!inspA && inspB) return -1;
                if (inspA && !inspB) return 1;
                // Mais recentes primeiro
                return b.data - a.data;
              })
              .filter(p => getProdutoNome(p.produtoId).toLowerCase().includes(searchTerm.toLowerCase()) || p.lote.toLowerCase().includes(searchTerm.toLowerCase()))
              .slice(0, 20)
              .map(p => {
                const insp = getInspeccao(p.id!);
                const loteDisplay = p.lote.startsWith("LOTE-") ? p.lote.replace("LOTE-", "") : p.lote;
                
                return (
                  <Card key={p.id} className="group overflow-hidden border-none shadow-sm hover:shadow-xl hover:ring-1 hover:ring-primary/20 transition-all duration-300 bg-white p-0">
                     <div className="flex flex-col sm:flex-row sm:items-center p-4 gap-4">
                        <div className="flex items-center gap-4 flex-1">
                           <div className="h-14 w-14 shrink-0 rounded-2xl bg-slate-50 border border-slate-100 flex flex-col items-center justify-center shadow-inner group-hover:bg-primary/5 group-hover:border-primary/20 transition-colors">
                              <span className="text-[9px] font-black text-slate-400 uppercase tracking-tighter">ID Lote</span>
                              <span className="text-sm font-black text-slate-700 group-hover:text-primary transition-colors">#{loteDisplay}</span>
                           </div>
                           <div className="min-w-0">
                              <h4 className="font-black text-slate-800 text-base leading-tight truncate">{getProdutoNome(p.produtoId)}</h4>
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1">
                                 <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                                    <History className="h-3 w-3 opacity-50" />
                                    {dateBR(p.data)}
                                 </div>
                                 <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                                    <Plus className="h-3 w-3 opacity-50" />
                                    {num(p.quantidade)} un.
                                 </div>
                              </div>
                           </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0 sm:ml-auto">
                           {insp ? (
                              <div className={cn(
                                "flex items-center gap-2 px-3 py-1.5 rounded-xl border font-bold text-[10px] uppercase tracking-widest",
                                insp.status === 'aprovado' ? "bg-emerald-50 border-emerald-100 text-emerald-600" :
                                insp.status === 'reprovado' ? "bg-red-50 border-red-100 text-red-600" :
                                "bg-orange-50 border-orange-100 text-orange-600"
                              )}>
                                 {insp.status === 'aprovado' && <CheckCircle2 className="h-3 w-3" />}
                                 {insp.status === 'reprovado' && <XCircle className="h-3 w-3" />}
                                 {insp.status === 'alerta' && <AlertCircle className="h-3 w-3" />}
                                 {insp.status}
                              </div>
                           ) : (
                              <div className="flex items-center gap-2">
                                 <Button 
                                   onClick={() => abrirInspeccao(p)}
                                   className="h-10 px-6 rounded-xl font-black text-[10px] uppercase tracking-widest shadow-lg shadow-primary/20 hover:shadow-primary/30 hover:-translate-y-0.5 active:translate-y-0 transition-all"
                                 >
                                    INSPECIONAR
                                 </Button>
                                 <Button
                                   variant="ghost"
                                   size="icon"
                                   className="h-10 w-10 rounded-xl text-slate-400 hover:text-primary hover:bg-primary/5"
                                   onClick={() => abrirConfigChecklist(p.produtoId)}
                                   title="Configurar Checklist"
                                 >
                                    <Settings2 className="h-4 w-4" />
                                 </Button>
                              </div>
                           )}
                        </div>
                     </div>
                  </Card>
                );
              })}
         </div>
      </div>

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
         <DialogContent className="max-w-md">
            <DialogHeader>
               <DialogTitle className="flex items-center gap-2">
                  <ClipboardCheck className="h-5 w-5 text-primary" />
                  Inspeção de Lote: {selectedProd?.lote}
               </DialogTitle>
            </DialogHeader>

            <div className="space-y-6 py-4">
               <div className="space-y-3">
                  <Label className="text-xs font-black uppercase tracking-widest opacity-50">Checklist de Conformidade</Label>
                  <div className="space-y-2">
                     {checklist.map((item, idx) => (
                        <div 
                          key={idx} 
                          className="flex items-center justify-between p-3 rounded-xl border bg-muted/20 cursor-pointer hover:bg-muted/40 transition-colors"
                          onClick={() => toggleCheck(idx)}
                        >
                           <span className="text-sm font-medium">{item.item}</span>
                           <div className={`h-6 w-6 rounded-full flex items-center justify-center ${item.ok ? 'bg-emerald-500 text-white' : 'bg-red-100 text-red-500'}`}>
                              {item.ok ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
                           </div>
                        </div>
                     ))}
                  </div>
               </div>

               <div className="space-y-3">
                  <Label className="text-xs font-black uppercase tracking-widest opacity-50">Resultado Final</Label>
                  <div className="flex gap-2">
                     <Button 
                       variant={status === 'aprovado' ? 'default' : 'outline'} 
                       className={`flex-1 h-12 rounded-xl font-bold ${status === 'aprovado' ? 'bg-emerald-500 hover:bg-emerald-600' : ''}`}
                       onClick={() => setStatus('aprovado')}
                     >
                        Aprovado
                     </Button>
                     <Button 
                       variant={status === 'reprovado' ? 'destructive' : 'outline'} 
                       className="flex-1 h-12 rounded-xl font-bold"
                       onClick={() => setStatus('reprovado')}
                     >
                        Reprovado
                     </Button>
                     <Button 
                       variant={status === 'alerta' ? 'secondary' : 'outline'} 
                       className={`flex-1 h-12 rounded-xl font-bold ${status === 'alerta' ? 'bg-orange-500 text-white hover:bg-orange-600 border-none' : ''}`}
                       onClick={() => setStatus('alerta')}
                     >
                        Alerta
                     </Button>
                  </div>
               </div>

               <div className="space-y-2">
                  <Label htmlFor="obs" className="text-xs font-black uppercase tracking-widest opacity-50">Observações Adicionais</Label>
                  <Textarea 
                    id="obs" 
                    placeholder="Descreva qualquer detalhe relevante sobre a inspeção..." 
                    className="min-h-[100px] rounded-xl resize-none"
                    value={observacoes}
                    onChange={(e) => setObservacoes(e.target.value)}
                  />
               </div>
            </div>

            <DialogFooter className="flex gap-2 justify-end border-t pt-4">
                <Button variant="outline" onClick={() => setIsModalOpen(false)} className="rounded-xl h-11 px-6 font-bold text-xs">Cancelar</Button>
                <Button onClick={salvarInspeccao} className="rounded-xl h-11 px-8 font-black uppercase tracking-widest text-xs">Salvar Inspeção</Button>
            </DialogFooter>
         </DialogContent>
      </Dialog>

      {/* Modal de Configuração de Checklist por Produto */}
      <Dialog open={isConfigModalOpen} onOpenChange={setIsConfigModalOpen}>
         <DialogContent className="max-w-md">
            <DialogHeader>
               <DialogTitle className="flex items-center gap-2 text-slate-800">
                  <Settings2 className="h-5 w-5 text-primary" />
                  Checklist: {produtos.find(p => p.id === configProduct)?.nome}
               </DialogTitle>
            </DialogHeader>

            <div className="space-y-6 py-4">
               <div className="space-y-2">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Itens do Checklist</Label>
                  <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2">
                     {customItems.map((item, idx) => (
                        <div key={idx} className="flex items-center gap-2 group">
                           <div className="flex-1 p-3 bg-slate-50 border border-slate-100 rounded-xl text-sm font-medium text-slate-700">
                              {item}
                           </div>
                           <Button 
                             variant="ghost" 
                             size="icon" 
                             className="text-slate-300 hover:text-red-500 transition-opacity"
                             onClick={() => setCustomItems(customItems.filter((_, i) => i !== idx))}
                           >
                              <Trash2 className="h-4 w-4" />
                           </Button>
                        </div>
                     ))}
                     {customItems.length === 0 && (
                        <p className="text-center py-4 text-xs text-slate-400 italic">Nenhum item configurado. Usará o padrão do sistema.</p>
                     )}
                  </div>
               </div>

               <div className="space-y-2 pt-4 border-t">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Adicionar Novo Item</Label>
                  <div className="flex gap-2">
                     <Input 
                       placeholder="Ex: Textura firme..." 
                       value={newItem}
                       onChange={(e) => setNewItem(e.target.value)}
                       onKeyDown={(e) => {
                          if (e.key === 'Enter' && newItem.trim()) {
                             setCustomItems([...customItems, newItem.trim()]);
                             setNewItem("");
                          }
                       }}
                       className="rounded-xl h-11"
                     />
                     <Button 
                       disabled={!newItem.trim()}
                       onClick={() => {
                          setCustomItems([...customItems, newItem.trim()]);
                          setNewItem("");
                       }}
                       className="rounded-xl h-11 px-4"
                     >
                        <Plus className="h-4 w-4" />
                     </Button>
                  </div>
               </div>
            </div>

             <DialogFooter className="flex flex-col sm:flex-row gap-3 items-center justify-between border-t pt-4">
                <Button 
                  variant="ghost" 
                  onClick={() => setCustomItems(DEFAULT_CHECKLIST)} 
                  className="text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-primary hover:bg-primary/5"
                >
                   Restaurar Padrão
                </Button>
                <div className="flex items-center gap-2 w-full sm:w-auto">
                   <Button variant="outline" onClick={() => setIsConfigModalOpen(false)} className="flex-1 sm:flex-none rounded-xl h-11 px-6 font-bold text-xs">Cancelar</Button>
                   <Button onClick={salvarConfigChecklist} className="flex-1 sm:flex-none rounded-xl h-11 px-8 font-black text-xs uppercase tracking-widest">Salvar</Button>
                </div>
             </DialogFooter>
         </DialogContent>
      </Dialog>
    </div>
  );
}
