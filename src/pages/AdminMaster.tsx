import { useState, useEffect } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { useNavigate } from "react-router-dom";
import { db, AppConfigSistema, PlanoConfig, MODULOS_DISPONIVEIS } from "@/lib/db";
import { createAdminClient } from "@/lib/supabase";
import PageHeader from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { 
  Database, ShieldCheck, CreditCard, Loader2, AlertCircle, Zap, UserPlus, 
  Users, Trash2, Mail, Lock, Globe, Key, Shield, CheckCircle2, 
  Building2, RefreshCw, Settings, CalendarPlus, Cloud, HelpCircle, 
  UserCheck, ShieldAlert, ClipboardList
} from "lucide-react";

import { Switch } from "@/components/ui/switch";
import { testarConexaoAsaas } from "@/lib/asaas";
import { seedDatabase, clearDatabase } from "@/lib/seedData";
import { cleanupMockData } from "@/lib/cleanupMock";
import { runAutoMigration } from "@/lib/migrator";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { getSupabaseClient } from "@/lib/supabase";
import { dateBR, brl } from "@/lib/format";

export default function AdminMaster() {
  const navigate = useNavigate();

  // ── Guard: somente o usuário Master real pode acessar ──────────────────
  const _currentUser = (() => {
    try { return JSON.parse(localStorage.getItem("precifica_user") || "{}"); } catch { return {}; }
  })();
  const _isBlocked = _currentUser.isDemo || _currentUser.role !== "master";
  useEffect(() => {
    if (_isBlocked) navigate("/dashboard", { replace: true });
  }, [_isBlocked]);
  if (_isBlocked) return null;
  // ────────────────────────────────────────────────────────────────────────

  const [config, setConfig] = useState<AppConfigSistema | null>(null);
  const [asaasKey, setAsaasKey] = useState("");
  const [webhookSecret, setWebhookSecret] = useState("");
  const [loading, setLoading] = useState(false);
  const [initializing, setInitializing] = useState(false);
  const [admins, setAdmins] = useState<any[]>([]);
  const [loadingAdmins, setLoadingAdmins] = useState(false);

  // Planos
  const defaultPlanos = (() => {
    const getModulosComSub = (ids: string[]) => {
      let finalIds: string[] = [];
      ids.forEach(id => {
        finalIds.push(id);
        const mod = MODULOS_DISPONIVEIS.find(m => m.id === id);
        if (mod && mod.subModulos) {
          mod.subModulos.forEach(s => finalIds.push(s.id));
        }
      });
      return finalIds;
    };

    return {
      basico: { nome: "Básico", valor: 49.90, valorUsuarioExtra: 0, permiteUsuarios: false, modulos: getModulosComSub(["dashboard", "produtos", "vendas", "pedidos", "clientes", "ajustes"]) } as PlanoConfig,
      intermediario: { nome: "Intermediário", valor: 99.90, valorUsuarioExtra: 15, permiteUsuarios: true, modulos: getModulosComSub(["dashboard", "insumos", "produtos", "producao", "vendas", "pedidos", "despesas", "recebimentos", "avarias", "clientes", "usuarios", "ajustes"]) } as PlanoConfig,
      empresarial: { nome: "Empresarial", valor: 199.90, valorUsuarioExtra: 10, permiteUsuarios: true, modulos: getModulosComSub(MODULOS_DISPONIVEIS.map(m => m.id)) } as PlanoConfig,
    };
  })();
  const [planos, setPlanos] = useState(defaultPlanos);
  const [displayPlanos, setDisplayPlanos] = useState<Record<string, string>>({
    basico_valor: "49,90",
    basico_valorUsuarioExtra: "0,00",
    intermediario_valor: "99,90",
    intermediario_valorUsuarioExtra: "15,00",
    empresarial_valor: "199,90",
    empresarial_valorUsuarioExtra: "10,00",
  });

  // Modal de criação
  const [open, setOpen] = useState(false);
  const [novoNome, setNovoNome] = useState("");
  const [novoEmail, setNovoEmail] = useState("");
  const [novaSenha, setNovaSenha] = useState("");
  const [novoRole, setNovoRole] = useState<string>("admin");
  const [novoPlano, setNovoPlano] = useState<string>("basico");
  const [novaOperacao, setNovaOperacao] = useState<string>("");
  const [criando, setCriando] = useState(false);

  // Edição de Permissões de Usuário
  const [editPermsOpen, setEditPermsOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<any>(null);
  const [userPerms, setUserPerms] = useState<string[]>([]);

  const operacoes = useLiveQuery(() => db.operacoes.toArray(), []);

  // Status Conexão Asaas
  const [testingConnection, setTestingConnection] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<"idle" | "success" | "error">("idle");
  const [lastTest, setLastTest] = useState<string | null>(null);

  const webhookUrl = `${window.location.origin}/api/webhook/asaas`;

  useEffect(() => {
    db.configSistema.get("config").then(c => {
      if (c) {
        setConfig(c);
        setAsaasKey(c.asaasApiKey || "");
        setWebhookSecret(c.asaasWebhookSecret || "");
        
        let loadedPlanos = c.planos;
        
        // Auto-update legacy plans that don't have the new modules
        if (loadedPlanos && loadedPlanos.basico && !loadedPlanos.basico.modulos.includes("pedidos")) {
           loadedPlanos = defaultPlanos;
           db.configSistema.update("config", { planos: loadedPlanos, synced: 0 });
        }

        if (loadedPlanos) {
          setPlanos(loadedPlanos);
          const d: Record<string, string> = {};
          Object.entries(loadedPlanos).forEach(([k, p]: [string, any]) => {
            d[`${k}_valor`] = p.valor.toString().replace(".", ",");
            d[`${k}_valorUsuarioExtra`] = p.valorUsuarioExtra.toString().replace(".", ",");
          });
          setDisplayPlanos(d);
        }
        carregarAdmins();
      }
    });
  }, []);

  const carregarAdmins = async () => {
    setLoadingAdmins(true);
    try {
      const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = await import("../lib/supabase");
      const adminClient = createAdminClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

      const { data: profiles, error } = await adminClient
        .from("perfis")
        .select("*")
        .order("full_name");

      if (error) throw error;
      // Filtramos apenas o master da lista para não aparecer para si mesmo
      setAdmins(profiles?.filter(p => p.role !== "master") || []);
    } catch (e: any) {
      toast.error("Erro ao carregar administradores: " + e.message);
    } finally {
      setLoadingAdmins(false);
    }
  };

  const criarAdministrador = async () => {
    if (!novoNome || !novoEmail || !novaSenha) return toast.error("Preencha todos os campos");
    
    setCriando(true);
    try {
      const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = await import("../lib/supabase");
      const adminClient = createAdminClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

      // 1. Criar Auth
      const { data: authData, error: authError } = await adminClient.auth.admin.createUser({
        email: novoEmail,
        password: novaSenha,
        email_confirm: true,
        user_metadata: { full_name: novoNome }
      });

      if (authError) throw authError;

      // 2. Criar Perfil
      const proximaExpiracao = new Date();
      proximaExpiracao.setDate(proximaExpiracao.getDate() + 7);

      const { error: profileError } = await adminClient
        .from("perfis")
        .insert({
          id: authData.user.id,
          full_name: novoNome,
          role: novoRole,
          operacao_id: novaOperacao ? parseInt(novaOperacao) : null,
          plano: novoRole === "admin" ? novoPlano : null,
          status: "active",
          expiresAt: proximaExpiracao.getTime()
        });

      if (profileError) throw profileError;

      toast.success("Administrador criado com sucesso!");
      setOpen(false);
      setNovoNome(""); setNovoEmail(""); setNovaSenha("");
      carregarAdmins();
    } catch (e: any) {
      toast.error(e.message || "Erro ao criar administrador");
    } finally {
      setCriando(false);
    }
  };

  const carregarPermissoesUsuario = (user: any) => {
    setEditingUser(user);
    setUserPerms(user.modulos_acesso || []);
    setEditPermsOpen(true);
  };

  const salvarPermissoesUsuario = async () => {
    if (!editingUser) return;
    setLoading(true);
    try {
      const supabase = await getSupabaseClient();
      if (!supabase) return;

      const { error } = await supabase
        .from("perfis")
        .update({ modulos_acesso: userPerms })
        .eq("id", editingUser.id);

      if (error) throw error;
      toast.success("Permissões atualizadas com sucesso!");
      setEditPermsOpen(false);
      carregarAdmins();
    } catch (e: any) {
      toast.error("Erro ao salvar permissões: " + e.message);
    } finally {
      setLoading(false);
    }
  };

  const saveConfig = async () => {
    setLoading(true);
    try {
      await db.configSistema.put({
        ...config,
        id: "config",
        asaasApiKey: asaasKey,
        asaasWebhookSecret: webhookSecret,
        planos,
        synced: 0, // Garante que o motor de sync envie para o Supabase
      });
      const { pushChanges } = await import("../lib/sync");
      await pushChanges();
      
      toast.success("Configurações salvas e sincronizadas!");
      setTimeout(() => window.location.reload(), 1500);
    } catch (e) {
      toast.error("Erro ao salvar configurações");
    } finally {
      setLoading(false);
    }
  };

  const testarConexao = async () => {
    if (!asaasKey) return toast.error("Insira a chave de API para testar.");
    setTestingConnection(true);
    try {
      const ok = await testarConexaoAsaas(asaasKey);
      if (ok) {
        setConnectionStatus("success");
        setLastTest(new Date().toLocaleTimeString());
        toast.success("Conexão com Asaas OK!");
      } else {
        setConnectionStatus("error");
        toast.error("Chave inválida ou erro na API Asaas.");
      }
    } catch (e) {
      setConnectionStatus("error");
      toast.error("Falha técnica no teste.");
    } finally {
      setTestingConnection(false);
    }
  };

  const copyCorrectionSQL = async () => {
    const { SCHEMA_MIGRATION_SQL } = await import("../lib/migrator");
    try {
      await navigator.clipboard.writeText(SCHEMA_MIGRATION_SQL);
      toast.success("Script SQL copiado! Cole no SQL Editor do Supabase.");
    } catch (e) {
      toast.error("Erro ao copiar SQL.");
    }
  };

  const forceMigrate = async () => {
    setInitializing(true);
    try {
      const { SUPABASE_URL, SUPABASE_PAT } = await import("../lib/supabase");
      await runAutoMigration(SUPABASE_URL, SUPABASE_PAT);
      toast.success("Banco de dados atualizado com sucesso!");
    } catch (e: any) {
      console.error("Erro na migração:", e);
      if (e.message.includes("Failed to fetch")) {
        toast.error("CORS Bloqueado pelo Navegador. Use o botão 'Copiar SQL' e cole no Supabase.", { duration: 6000 });
      } else {
        toast.error("Erro na migração: " + e.message);
      }
    } finally {
      setInitializing(false);
    }
  };

  useEffect(() => {
    const autoInit = async () => {
      const { SUPABASE_URL, SUPABASE_PAT } = await import("../lib/supabase");
      // @ts-ignore
      if (SUPABASE_URL && SUPABASE_PAT && !window.autoMigrated) {
        try {
          await runAutoMigration(SUPABASE_URL, SUPABASE_PAT);
          // @ts-ignore
          window.autoMigrated = true;
          console.log("🚀 Auto-migração concluída.");
        } catch (e) {
          console.error("Auto-migração falhou:", e);
        }
      }
    };
    autoInit();
  }, []);

  const handlePlanValueChange = (key: string, field: "valor" | "valorUsuarioExtra", raw: string) => {
    const val = raw.replace(/\D/g, "");
    const numeric = parseFloat(val) / 100;
    
    setPlanos(prev => ({
      ...prev,
      [key]: { ...prev[key], [field]: numeric }
    }));
    
    const formatted = numeric.toLocaleString("pt-BR", { minimumFractionDigits: 2 });
    setDisplayPlanos(prev => ({
      ...prev,
      [`${key}_${field}`]: formatted
    }));
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-20">
      <div className="bg-white border-b sticky top-0 z-30 px-4 sm:px-8 py-4 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-4">
          <div className="p-2 bg-primary/10 rounded-xl">
             <ShieldCheck className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight">Admin Master</h1>
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Gestão global do sistema e licenciamento</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" className="hidden sm:flex gap-2 rounded-full border-primary/20 hover:bg-primary/5" onClick={copyCorrectionSQL}>
              <ClipboardList className="h-4 w-4" />
              Copiar SQL
            </Button>
            <Button variant="outline" size="sm" className="hidden sm:flex gap-2 rounded-full border-primary/20 hover:bg-primary/5" onClick={forceMigrate} disabled={initializing}>
              {initializing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              Sincronizar Banco
            </Button>
            <Button variant="outline" size="sm" className="hidden sm:flex gap-2 rounded-full border-primary/20 hover:bg-primary/5" onClick={() => window.open('/tutorial', '_blank')}>
              <HelpCircle className="h-4 w-4" />
              Ajuda
            </Button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto p-4 sm:p-8 space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
           <Card className="p-6 border-none shadow-lg bg-primary text-primary-foreground flex items-center gap-4">
              <div className="p-3 bg-white/20 rounded-2xl">
                 <Cloud className="h-8 w-8" />
              </div>
              <div>
                 <p className="text-[10px] font-black uppercase opacity-70">Supabase Status</p>
                 <p className="text-lg font-bold">Conectado Automático</p>
              </div>
           </Card>
           <Card className="p-6 border-none shadow-lg bg-foreground text-background flex items-center gap-4">
              <div className="p-3 bg-white/10 rounded-2xl">
                 <ShieldCheck className="h-8 w-8" />
              </div>
              <div>
                 <p className="text-[10px] font-black uppercase opacity-70">Licenciamento</p>
                 <p className="text-lg font-bold">Auto-Management ATIVO</p>
              </div>
           </Card>
           <Card className="p-6 border-none shadow-lg bg-white flex items-center gap-4">
              <div className="p-3 bg-primary/10 rounded-2xl text-primary">
                 <Zap className="h-8 w-8" />
              </div>
              <div>
                 <p className="text-[10px] font-black uppercase text-muted-foreground">Version</p>
                 <p className="text-lg font-bold">v2.1.7 (Pro Production)</p>
              </div>
           </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <Card className="p-8 border-none shadow-xl bg-card/50 backdrop-blur flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-8">
                 <div className="flex items-center gap-3">
                    <div className="p-2 bg-primary/10 rounded-lg text-primary">
                       <Building2 className="h-5 w-5" />
                    </div>
                    <h3 className="text-xl font-bold">Credenciais Asaas</h3>
                 </div>
                 <div className={`px-2 py-1 rounded-full text-[10px] font-black uppercase tracking-tighter flex items-center gap-1 ${
                    asaasKey ? "bg-green-100 text-green-700 border border-green-200" : "bg-muted text-muted-foreground"
                 }`}>
                    <CheckCircle2 className="h-3 w-3" />
                    {asaasKey ? "ATIVO (PRODUÇÃO)" : "INATIVO"}
                 </div>
              </div>

              <div className="space-y-6">
                 <div className="space-y-2">
                    <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Chave de API (Secret Key)</Label>
                    <div className="relative">
                       <Key className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                       <Input 
                          type="password"
                          placeholder="$asaas_key_..." 
                          className="font-mono text-sm pl-10 h-11 bg-muted/20 focus-visible:ring-1 focus-visible:ring-primary/20"
                          value={asaasKey} 
                          onChange={e => { setAsaasKey(e.target.value); setConnectionStatus("idle"); }} 
                       />
                    </div>
                 </div>

                 <div className="space-y-2">
                    <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">URL de Webhook (PIX)</Label>
                    <div className="relative">
                       <Globe className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                       <Input 
                          readOnly 
                          value={webhookUrl} 
                          className="font-mono text-sm pl-10 h-11 bg-muted/20 text-muted-foreground"
                       />
                    </div>
                 </div>

                 <div className="space-y-2">
                    <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Token de Webhook</Label>
                    <div className="relative">
                       <Shield className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                       <Input 
                          type="password"
                          placeholder="Token secreto" 
                          className="font-mono text-sm pl-10 h-11 bg-muted/20 focus-visible:ring-1 focus-visible:ring-primary/20"
                          value={webhookSecret} 
                          onChange={e => setWebhookSecret(e.target.value)} 
                       />
                    </div>
                 </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-8 pt-4">
               <Button 
                  variant="secondary" 
                  onClick={testarConexao} 
                  disabled={testingConnection || !asaasKey} 
                  className="h-12 font-bold bg-muted/50 hover:bg-muted text-foreground transition-all shadow-none"
               >
                  {testingConnection ? <Loader2 className="animate-spin h-5 w-5" /> : <RefreshCw className="h-5 w-5 mr-2" />}
                  {testingConnection ? "TESTANDO..." : "TESTAR"}
               </Button>
               <Button 
                  onClick={saveConfig} 
                  disabled={loading} 
                  className="h-12 font-bold shadow-lg shadow-primary/20"
               >
                  {loading ? <Loader2 className="animate-spin h-5 w-5" /> : "SALVAR COBRANÇA"}
               </Button>
            </div>
          </Card>

          <Card className="p-8 border-none shadow-xl bg-card/50 backdrop-blur flex flex-col items-center justify-center text-center">
             <div className="p-4 bg-primary/10 rounded-full mb-4">
                <Users className="h-8 w-8 text-primary" />
             </div>
             <h3 className="text-xl font-bold mb-2">Gestão de Assinaturas</h3>
             <p className="text-sm text-muted-foreground mb-6">
                O gerenciamento de clientes, planos e senhas foi movido para o novo módulo dedicado de Gestão de Assinaturas.
             </p>
             <Button onClick={() => navigate("/gestao_assinaturas")} className="font-bold">
                ACESSAR GESTÃO DE ASSINATURAS
             </Button>
          </Card>
        </div>

        <Card className="p-10 border-none shadow-xl bg-gradient-to-br from-card to-card/50">
           <div className="flex items-center gap-3 mb-10 text-orange-600">
             <CreditCard className="h-8 w-8" />
             <h3 className="text-2xl font-black tracking-tight">Planos de Assinatura & Módulos</h3>
           </div>
           
           <div className="grid lg:grid-cols-3 gap-8 mb-10">
              {(["basico", "intermediario", "empresarial"] as const).map((key) => {
                 const p = planos[key];
                 return (
                   <div key={key} className="p-6 rounded-2xl border-2 space-y-6 bg-background/50 border-primary/10">
                      <div className="text-center">
                         <span className="text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full bg-primary/10 text-primary">{p.nome}</span>
                      </div>
                      
                      <div className="space-y-4">
                         <div>
                            <Label className="text-[10px] uppercase font-black text-muted-foreground">Valor Base (R$)</Label>
                            <Input 
                              value={displayPlanos[`${key}_valor`]} 
                              onChange={e => handlePlanValueChange(key, "valor", e.target.value)}
                              className="h-10 font-bold text-lg" 
                            />
                         </div>
                         <div>
                            <Label className="text-[10px] uppercase font-black text-muted-foreground">Valor Usuário Extra (R$)</Label>
                            <Input 
                              value={displayPlanos[`${key}_valorUsuarioExtra`]} 
                              onChange={e => handlePlanValueChange(key, "valorUsuarioExtra", e.target.value)}
                              className="h-10" 
                            />
                         </div>
                         <div className="flex items-center gap-2">
                           <Switch 
                              checked={p.permiteUsuarios} 
                              onCheckedChange={v => setPlanos(prev => ({ ...prev, [key]: { ...prev[key], permiteUsuarios: v } }))} 
                           />
                           <Label className="text-xs">Permite usuários extras</Label>
                         </div>
                      </div>

                      <div className="pt-4 border-t border-border/50">
                        <Label className="text-[10px] uppercase font-black text-muted-foreground mb-3 block">Módulos Liberados</Label>
                        <div className="grid gap-2 max-h-[300px] overflow-y-auto pr-2">
                          {MODULOS_DISPONIVEIS.map(mod => (
                            <div key={mod.id} className="space-y-1">
                               <label className="flex items-center gap-2 text-xs font-bold cursor-pointer select-none hover:bg-primary/5 p-1.5 rounded transition-colors">
                                  <input 
                                    type="checkbox" 
                                    className="accent-primary rounded h-4 w-4" 
                                    checked={p.modulos.includes(mod.id)} 
                                    onChange={e => {
                                      setPlanos(prev => {
                                        const current = prev[key].modulos;
                                        let updated = e.target.checked ? [...current, mod.id] : current.filter(m => m !== mod.id);
                                        
                                        // Auto-check submodules
                                        if (e.target.checked && mod.subModulos) {
                                          mod.subModulos.forEach(s => { if (!updated.includes(s.id)) updated.push(s.id); });
                                        } else if (!e.target.checked && mod.subModulos) {
                                          updated = updated.filter(m => !mod.subModulos!.some(s => s.id === m));
                                        }
                                        
                                        return { ...prev, [key]: { ...prev[key], modulos: updated } };
                                      });
                                    }} 
                                  />
                                  {mod.label}
                               </label>
                               
                               {mod.subModulos && (
                                 <div className="pl-6 space-y-1">
                                   {mod.subModulos.map(sub => (
                                     <label key={sub.id} className="flex items-center gap-2 text-[11px] text-muted-foreground cursor-pointer select-none hover:text-foreground transition-colors">
                                        <input 
                                          type="checkbox" 
                                          className="accent-primary rounded h-3 w-3" 
                                          checked={p.modulos.includes(sub.id)} 
                                          onChange={e => {
                                            setPlanos(prev => {
                                              const current = prev[key].modulos;
                                              let updated = e.target.checked ? [...current, sub.id] : current.filter(m => m !== sub.id);
                                              
                                              // Auto-check parent
                                              if (e.target.checked && !updated.includes(mod.id)) {
                                                updated.push(mod.id);
                                              }
                                              
                                              return { ...prev, [key]: { ...prev[key], modulos: updated } };
                                            });
                                          }} 
                                        />
                                        {sub.label}
                                     </label>
                                   ))}
                                 </div>
                               )}
                            </div>
                          ))}
                        </div>
                      </div>
                   </div>
                 );
              })}
           </div>
           
           <div className="text-center">
             <Button onClick={saveConfig} disabled={loading} className="h-14 px-12 text-lg font-black bg-foreground text-background hover:bg-foreground/90 shadow-2xl transition-all">
                SALVAR ALTERAÇÕES
             </Button>
           </div>
        </Card>

        <Card className="p-10 border-none shadow-xl bg-destructive/5">
            <div className="flex items-center gap-3 mb-6 text-destructive">
                <ShieldAlert className="h-8 w-8" />
                <h3 className="text-2xl font-black tracking-tight">Zona de Risco</h3>
            </div>
            <div className="flex flex-wrap gap-4">
                <Button 
                    variant="outline" 
                    className="h-12 border-destructive/20 text-destructive hover:bg-destructive/10 font-bold"
                    onClick={async () => {
                        if (!confirm("Isso gerará centenas de registros fictícios locais. Continuar?")) return;
                        const tId = toast.loading("Gerando dados...");
                        try {
                            await seedDatabase();
                            toast.success("Dados gerados!", { id: tId });
                            setTimeout(() => window.location.reload(), 1000);
                        } catch (e: any) {
                            toast.error("Erro: " + e.message, { id: tId });
                        }
                    }}
                >
                    GERAR DADOS FICTÍCIOS
                </Button>
                <Button 
                    variant="outline" 
                    className="h-12 border-orange-500/20 text-orange-600 hover:bg-orange-50 font-bold"
                    onClick={async () => {
                        if (!confirm("Isso irá rastrear e apagar os dados fictícios locais e da nuvem. Continuar?")) return;
                        const tId = toast.loading("Limpando lixo fictício...");
                        try {
                            const res = await cleanupMockData();
                            if (res.error) throw new Error(res.error);
                            toast.success("Dados fictícios apagados!", { id: tId });
                            setTimeout(() => window.location.reload(), 1000);
                        } catch (e: any) {
                            toast.error("Erro: " + e.message, { id: tId });
                        }
                    }}
                >
                    LIMPAR LIXO FICTÍCIO
                </Button>
                <Button 
                    variant="ghost" 
                    className="h-12 text-destructive hover:bg-destructive/10 font-bold"
                    onClick={async () => {
                        if (!confirm("Isso zerará TODO o sistema local. Continuar?")) return;
                        try {
                            await clearDatabase();
                            toast.success("Sistema zerado!");
                            setTimeout(() => window.location.reload(), 1000);
                        } catch (e: any) {
                            toast.error("Erro ao zerar");
                        }
                    }}
                >
                    ZERAR SISTEMA
                </Button>
            </div>
        </Card>
      </div>

      {/* Modal de Permissões Individuais */}
      <Dialog open={editPermsOpen} onOpenChange={setEditPermsOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" />
              Permissões de {editingUser?.full_name}
            </DialogTitle>
          </DialogHeader>
          
          <div className="py-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            {MODULOS_DISPONIVEIS.map(mod => (
              <div key={mod.id} className="p-4 rounded-2xl border bg-muted/20 space-y-3">
                <label className="flex items-center gap-3 font-black text-xs uppercase tracking-widest cursor-pointer">
                  <input 
                    type="checkbox" 
                    className="h-4 w-4 accent-primary rounded"
                    checked={userPerms.includes(mod.id)}
                    onChange={(e) => {
                      let updated = e.target.checked ? [...userPerms, mod.id] : userPerms.filter(m => m !== mod.id);
                      if (e.target.checked && mod.subModulos) {
                        mod.subModulos.forEach(s => { if (!updated.includes(s.id)) updated.push(s.id); });
                      } else if (!e.target.checked && mod.subModulos) {
                        updated = updated.filter(m => !mod.subModulos!.some(s => s.id === m));
                      }
                      setUserPerms(updated);
                    }}
                  />
                  {mod.label}
                </label>

                {mod.subModulos && (
                  <div className="pl-7 space-y-2">
                    {mod.subModulos.map(sub => (
                      <label key={sub.id} className="flex items-center gap-2 text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer transition-colors">
                        <input 
                          type="checkbox" 
                          className="h-3.5 w-3.5 accent-primary rounded"
                          checked={userPerms.includes(sub.id)}
                          onChange={(e) => {
                            let updated = e.target.checked ? [...userPerms, sub.id] : userPerms.filter(m => m !== sub.id);
                            if (e.target.checked && !updated.includes(mod.id)) updated.push(mod.id);
                            setUserPerms(updated);
                          }}
                        />
                        {sub.label}
                      </label>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          <DialogFooter className="sticky bottom-0 bg-background pt-4 border-t">
            <Button variant="outline" onClick={() => setEditPermsOpen(false)}>Cancelar</Button>
            <Button onClick={salvarPermissoesUsuario} disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "SALVAR PERMISSÕES"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
