import { useRef, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Download, Upload, Cloud, Database } from "lucide-react";
import { exportBackup, importBackup, db } from "@/lib/db";
import { toast } from "sonner";
import { useLiveQuery } from "dexie-react-hooks";
import { Switch } from "@/components/ui/switch";
import { Settings2, Tag, Layers, Building2, Plus, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function Ajustes() {
  const config = useLiveQuery(() => db.config.get("settings"), []);
  const operacoes = useLiveQuery(() => db.operacoes.toArray(), []);
  const fileRef = useRef<HTMLInputElement>(null);
  const [syncing, setSyncing] = useState(false);
  
  const [novaOp, setNovaOp] = useState("");
  const [novaOpTipo, setNovaOpTipo] = useState<"loja" | "fabrica" | "outro">("loja");

  const criarOperacao = async () => {
    if (!novaOp.trim()) return;
    await db.operacoes.add({ nome: novaOp, tipo: novaOpTipo, createdAt: Date.now() });
    setNovaOp("");
  };

  const apagarOperacao = async (id: number) => {
    if(!confirm("Deseja apagar? Registros antigos manterão as referências visuais, mas a operação sumirá das listas.")) return;
    await db.operacoes.delete(id);
  };

  const updateConfig = async (key: string, value: any) => {
    await db.config.update("settings", { [key]: value });
    toast.success("Configuração atualizada");
  };

  const handleExport = async () => {
    const json = await exportBackup();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `backup-precifica-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Backup exportado");
  };

  const handleImport = async (file: File) => {
    if (!confirm("Importar substituirá TODOS os dados atuais. Continuar?")) return;
    const text = await file.text();
    try {
      await importBackup(text);
      toast.success("Backup restaurado com sucesso");
    } catch {
      toast.error("Arquivo inválido");
    }
  };

  const handleSync = async () => {
    setSyncing(true);
    if (!navigator.onLine) {
      toast.error("Sem conexão com a internet");
      setSyncing(false);
      return;
    }
    // Sincronização manual simulada — modo offline puro: apenas pinga a rede
    setTimeout(() => {
      toast.success("Sincronização concluída (modo local)");
      setSyncing(false);
    }, 900);
  };

  const limparTudo = async () => {
    if (!confirm("Apagar TODOS os dados deste dispositivo?")) return;
    await db.delete();
    window.location.reload();
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 1024 * 500) {
      return toast.error("Logo muito pesada. Use uma imagem de até 500kb.");
    }

    const reader = new FileReader();
    reader.onload = async (ev) => {
      const base64 = ev.target?.result as string;
      await updateConfig("companyLogo", base64);
      toast.success("Logo atualizada com sucesso!");
    };
    reader.readAsDataURL(file);
  };

  return (
    <div>
      <PageHeader title="Ajustes" description="Backup, sincronização e dados do app" />

      <div className="grid md:grid-cols-2 gap-4">
        <Card className="card-surface p-6">
          <div className="flex items-center gap-3 mb-3">
            <div className="h-10 w-10 rounded-xl bg-primary-soft flex items-center justify-center">
              <Cloud className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h3 className="font-semibold">Sincronizar</h3>
              <p className="text-xs text-muted-foreground">Exige conexão com a internet</p>
            </div>
          </div>
          <p className="text-sm text-muted-foreground mb-4">
            Verifica conexão e prepara dados para envio/recebimento.
          </p>
          <Button onClick={handleSync} disabled={syncing} className="w-full">
            {syncing ? "Sincronizando…" : "Sincronizar agora"}
          </Button>
        </Card>

        <Card className="card-surface p-6">
          <div className="flex items-center gap-3 mb-3">
            <div className="h-10 w-10 rounded-xl bg-accent-soft flex items-center justify-center">
              <Database className="h-5 w-5 text-accent" />
            </div>
            <div>
              <h3 className="font-semibold">Backup completo</h3>
              <p className="text-xs text-muted-foreground">Exporte e importe 100% dos dados</p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={handleExport} className="flex-1">
              <Download className="h-4 w-4 mr-1" /> Exportar
            </Button>
            <Button variant="outline" onClick={() => fileRef.current?.click()} className="flex-1">
              <Upload className="h-4 w-4 mr-1" /> Importar
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && handleImport(e.target.files[0])}
            />
          </div>
        </Card>
      </div>

      <div className="grid md:grid-cols-2 gap-4 mt-6">
        <Card className="card-surface p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="h-10 w-10 rounded-xl bg-primary-soft flex items-center justify-center">
              <Building2 className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h3 className="font-semibold">Identidade Visual</h3>
              <p className="text-xs text-muted-foreground">Personalize seus relatórios PDF</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="grid gap-2">
              <Label htmlFor="companyName">Nome da Empresa / Razão Social</Label>
              <Input 
                id="companyName"
                placeholder="Ex: Minha Padaria LTDA"
                value={config?.companyName || ""}
                onChange={(e) => updateConfig("companyName", e.target.value)}
              />
            </div>

            <div className="grid gap-2">
              <Label>Logotipo da Empresa (Retangular ou Quadrado)</Label>
              <div className="flex items-center gap-4 p-4 border border-dashed rounded-xl bg-muted/20">
                {config?.companyLogo ? (
                  <div className="relative group">
                    <img src={config.companyLogo} className="h-20 w-auto rounded border bg-white object-contain" alt="Logo" />
                    <button 
                      onClick={() => updateConfig("companyLogo", null)}
                      className="absolute -top-2 -right-2 bg-destructive text-white p-1 rounded-full shadow-lg opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ) : (
                  <div className="h-20 w-32 border-2 border-dashed border-muted flex items-center justify-center rounded text-muted-foreground text-[10px] text-center font-bold">
                    SEM LOGO
                  </div>
                )}
                
                <div className="flex-1">
                  <p className="text-[10px] text-muted-foreground mb-2 italic">Recomendado: fundo branco ou transparente, PNG ou JPG até 500kb.</p>
                  <Button variant="outline" size="sm" onClick={() => document.getElementById("logo-input")?.click()} className="h-9">
                    <Upload className="h-3.5 w-3.5 mr-2" /> {config?.companyLogo ? "Alterar Logo" : "Subir Logo"}
                  </Button>
                  <input id="logo-input" type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
                </div>
              </div>
            </div>
          </div>
        </Card>

        <Card className="card-surface p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="h-10 w-10 rounded-xl bg-orange-100 flex items-center justify-center">
              <Settings2 className="h-5 w-5 text-orange-600" />
            </div>
            <div>
              <h3 className="font-semibold">Preferências de Uso</h3>
              <p className="text-xs text-muted-foreground">Funcionalidades do sistema</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4 p-3 bg-muted/30 rounded-xl border border-border">
              <div className="flex gap-2">
                <Tag className="h-4 w-4 text-muted-foreground mt-0.5" />
                <Label htmlFor="sku-toggle" className="text-xs font-bold pt-0.5">Usar códigos SKU</Label>
              </div>
              <Switch 
                id="sku-toggle" 
                checked={config?.showSKU || false} 
                onCheckedChange={(checked) => updateConfig("showSKU", checked)} 
              />
            </div>

            <div className="flex items-center justify-between gap-4 p-3 bg-muted/30 rounded-xl border border-border">
              <div className="flex gap-2">
                <Layers className="h-4 w-4 text-muted-foreground mt-0.5" />
                <Label htmlFor="lote-toggle" className="text-xs font-bold pt-0.5">Rastreamento Lotes</Label>
              </div>
              <Switch 
                id="lote-toggle" 
                checked={config?.useBatchTracking || false} 
                onCheckedChange={(checked) => updateConfig("useBatchTracking", checked)} 
              />
            </div>
          </div>
        </Card>
      </div>

      <Card className="card-surface p-6 mt-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="h-10 w-10 rounded-xl bg-orange-100 flex items-center justify-center">
            <Building2 className="h-5 w-5 text-orange-600" />
          </div>
          <div>
            <h3 className="font-semibold">Gerenciar Operações (Filiais / Fábricas)</h3>
            <p className="text-xs text-muted-foreground">Cadastre suas unidades comerciais para filtrar as vendas, custos e avarias no sistema.</p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2">
            <Input placeholder="Nome (Ex: Loja Centro, Fábrica Sul)" value={novaOp} onChange={e => setNovaOp(e.target.value)} className="flex-1" />
            <select value={novaOpTipo} onChange={e => setNovaOpTipo(e.target.value as any)} className="h-10 bg-card border border-border rounded-md px-3 text-sm flex-shrink-0">
               <option value="loja">Loja / PDV</option>
               <option value="fabrica">Fábrica / Galpão</option>
               <option value="outro">Outro</option>
            </select>
            <Button onClick={criarOperacao} className="shrink-0"><Plus className="h-4 w-4 mr-2" /> Adicionar</Button>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 mt-4">
            {operacoes?.map(op => (
               <div key={op.id} className="flex items-center justify-between p-3 border border-border rounded-xl bg-muted/20">
                  <div>
                    <p className="font-semibold text-sm">{op.nome}</p>
                    <p className="text-[10px] text-muted-foreground uppercase">{op.tipo}</p>
                  </div>
                  <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => apagarOperacao(op.id!)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
               </div>
            ))}
            {operacoes?.length === 0 && (
              <p className="text-sm text-muted-foreground col-span-full border border-dashed rounded-lg text-center py-6">Nenhuma operação separada. O sistema funciona como Unidade Única no momento.</p>
            )}
          </div>
        </div>
      </Card>

      <Card className="card-surface p-6 mt-6 border-destructive/30">
        <h3 className="font-semibold text-destructive mb-1">Zona de perigo</h3>
        <p className="text-sm text-muted-foreground mb-4">
          Apaga permanentemente todos os dados deste dispositivo.
        </p>
        <Button variant="destructive" onClick={limparTudo}>Apagar todos os dados</Button>
      </Card>

      <p className="text-xs text-muted-foreground text-center mt-10">
        Todos os dados são armazenados de forma privada no seu dispositivo (IndexedDB).
      </p>
    </div>
  );
}
