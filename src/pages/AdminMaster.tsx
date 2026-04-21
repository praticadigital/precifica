import { useState, useEffect } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, AppConfigSistema, PlanoConfig, MODULOS_DISPONIVEIS } from "@/lib/db";
import { createAdminClient } from "@/lib/supabase";
import PageHeader from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Database, ShieldCheck, CreditCard, Loader2, AlertCircle, Zap, UserPlus, Users, Trash2, Mail, Lock, Globe, Key, Shield, CheckCircle2, Building2, RefreshCw, Settings, CalendarPlus } from "lucide-react";

import { Switch } from "@/components/ui/switch";
import { testarConexaoAsaas } from "@/lib/asaas";
import { seedDatabase, clearDatabase } from "@/lib/seedData";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { getSupabaseClient } from "@/lib/supabase";
import { dateBR, brl } from "@/lib/format";

export default function AdminMaster() {
  const [config, setConfig] = useState<AppConfigSistema | null>(null);
  const [url, setUrl] = useState("");
  const [anonKey, setAnonKey] = useState("");
  const [serviceKey, setServiceKey] = useState("");
  const [asaasKey, setAsaasKey] = useState("");
  const [webhookSecret, setWebhookSecret] = useState(""); // Novo campo
  const [isSandbox, setIsSandbox] = useState(true);
  const [valorMensalidade, setValorMensalidade] = useState("49,90");
  const [valorExtra, setValorExtra] = useState("10,00");
  const [loading, setLoading] = useState(false);
  const [initializing, setInitializing] = useState(false);
  const [admins, setAdmins] = useState<any[]>([]);
  const [loadingAdmins, setLoadingAdmins] = useState(false);

  // Planos
  const defaultPlanos = {
    basico: { nome: "Básico", valor: 49.90, valorUsuarioExtra: 0, permiteUsuarios: false, modulos: ["dashboard", "produtos", "vendas", "clientes"] } as PlanoConfig,
    intermediario: { nome: "Intermediário", valor: 99.90, valorUsuarioExtra: 15, permiteUsuarios: true, modulos: ["dashboard", "insumos", "produtos", "producao", "vendas", "despesas", "recebimentos", "avarias", "clientes", "usuarios"] } as PlanoConfig,
    empresarial: { nome: "Empresarial", valor: 199.90, valorUsuarioExtra: 10, permiteUsuarios: true, modulos: MODULOS_DISPONIVEIS.map(m => m.id) } as PlanoConfig,
  };
  const [planos, setPlanos] = useState(defaultPlanos);

  // Modal de permissões individuais
  const [openPerms, setOpenPerms] = useState(false);
  const [permAdmin, setPermAdmin] = useState<any>(null);
  const [permModulos, setPermModulos] = useState<string[]>([]);
  
  // Modal de criação
  const [open, setOpen] = useState(false);
  const [novoNome, setNovoNome] = useState("");
  const [novoEmail, setNovoEmail] = useState("");
  const [novaSenha, setNovaSenha] = useState("");
  const [novoRole, setNovoRole] = useState<string>("vendedor");
  const [novoPlano, setNovoPlano] = useState<string>("basico");
  const [novaOperacao, setNovaOperacao] = useState<string>("");
  const [criando, setCriando] = useState(false);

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
        setUrl(c.supabaseUrl || "");
        setAnonKey(c.supabaseAnonKey || "");
        setServiceKey(c.supabaseServiceKey || "");
        setAsaasKey(c.asaasApiKey || "");
        setWebhookSecret(c.asaasWebhookSecret || "");
        setIsSandbox(c.sandboxMode !== false);
        if (c.planos) setPlanos(c.planos);
        carregarAdmins();
      }
    });
  }, []);

  const carregarAdmins = async () => {
    setLoadingAdmins(true);
    try {
      const supabase = await getSupabaseClient();
      if (!supabase) return;
      
      const { data: perfis, error } = await supabase
        .from("perfis")
        .select("*");
        
      if (error) {
        if (error.code === "42P01") throw new Error("Tabela 'perfis' não encontrada. Clique em 'Inicializar Banco' e execute o script no Supabase.");
        if (error.message.includes("policy")) throw new Error("Acesso negado às políticas de RLS. Certifique-se de executar o novo script SQL.");
        throw error;
      }
      
      // Mapear admins e contar seus sub-usuários (vendedores/operadores)
      const adminsOnly = perfis.filter(p => p.role === "admin");
      const subUsers = perfis.filter(p => p.role !== "admin" && p.role !== "master");
      
      const adminList = adminsOnly.map(adm => {
        const count = subUsers.filter(s => s.admin_id === adm.id).length;
        return { ...adm, subUserCount: count };
      });

      setAdmins(adminList);
    } catch (e: any) {
      console.error("Erro ao carregar admins:", e.message);
    } finally {
      setLoadingAdmins(false);
    }
  };

  const criarAdmin = async () => {
    if (!novoNome || !novoEmail || !novaSenha) return toast.error("Preencha todos os campos");
    if (!url || !serviceKey) return toast.error("Configure o Supabase primeiro.");

    setCriando(true);
    try {
      const adminClient = createAdminClient(url, serviceKey);
      
      // 1. Criar no Auth
      const { data: authData, error: authError } = await adminClient.auth.admin.createUser({
        email: novoEmail,
        password: novaSenha,
        email_confirm: true,
        user_metadata: { full_name: novoNome }
      });

      if (authError) throw authError;

      // 2. Criar Perfil
      const proximaExpiracao = new Date();
      proximaExpiracao.setDate(proximaExpiracao.getDate() + 7); // 7 dias de trial padrão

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
      setNovoNome(""); setNovoEmail(""); setNovaSenha(""); setNovaOperacao("");
      carregarAdmins();
    } catch (e: any) {
      toast.error(e.message || "Erro ao criar administrador");
    } finally {
      setCriando(false);
    }
  };

  const excluirAdmin = async (id: string) => {
    if (!confirm("Remover este administrador? O acesso será bloqueado imediatamente.")) return;
    try {
      const adminClient = createAdminClient(url, serviceKey);
      const { error } = await adminClient.auth.admin.deleteUser(id);
      if (error) throw error;
      toast.success("Administrador removido");
      carregarAdmins();
    } catch (e: any) {
      toast.error("Erro ao remover: " + e.message);
    }
  };

  const darCarencia = async (adm: any) => {
    if (!url || !serviceKey) return toast.error("Configure o Supabase primeiro.");
    if (!confirm(`Dar 10 dias de carência para ${adm.full_name}?`)) return;

    try {
      const adminClient = createAdminClient(url, serviceKey);
      const novaData = new Date(adm.expiresAt || Date.now());
      novaData.setDate(novaData.getDate() + 10);
      
      const { error } = await adminClient
        .from("perfis")
        .update({ expiresAt: novaData.getTime() })
        .eq("id", adm.id);

      if (error) throw error;
      
      toast.success("Período de carência concedido!");
      carregarAdmins();
    } catch (e: any) {
      toast.error("Erro ao conceder carência: " + e.message);
    }
  };

  const saveConfig = async () => {

    setLoading(true);
    try {
      await db.configSistema.put({
        id: "config",
        supabaseUrl: url,
        supabaseAnonKey: anonKey,
        supabaseServiceKey: serviceKey,
        asaasApiKey: asaasKey,
        asaasWebhookSecret: webhookSecret,
        sandboxMode: isSandbox,
        planos,
      });
      toast.success("Configurações salvas!");
      setTimeout(() => {
        window.location.reload();
      }, 1500);
    } catch (e) {
      toast.error("Erro ao salvar configurações");
    } finally {
      setTimeout(() => setLoading(false), 1500);
    }
  };
  
  const testarConexao = async () => {
    if (!asaasKey) return toast.error("Insira a chave de API para testar.");
    
    setTestingConnection(true);
    setConnectionStatus("idle");
    
    try {
      await testarConexaoAsaas(asaasKey, isSandbox);
      setConnectionStatus("success");
      setLastTest(new Date().toLocaleString("pt-BR"));
      toast.success("Conexão com Asaas estabelecida com sucesso!");
    } catch (e: any) {
      setConnectionStatus("error");
      toast.error(e.message || "Erro ao testar conexão.");
    } finally {
      setTestingConnection(false);
    }
  };

  const initializeDatabase = async () => {
    if (!url || !serviceKey) {
      return toast.error("URL e Service Role Key são necessários para inicializar o banco.");
    }
    
    setInitializing(true);
    try {
      const admin = createAdminClient(url, serviceKey);
      
      // Script SQL para as tabelas principais
      // Como o Supabase JS não permite rodar SQL bruto diretamente no cliente por razões de segurança,
      // aqui forneceremos o SQL para o usuário colar no SQL Editor do Supabase ou usaremos RPC se disponível.
      
      toast.info("Para este primeiro setup, por favor execute o script SQL no painel do Supabase.");
      
      const sql = `
-- 1. CRIAR AS TABELAS NO SUPABASE
CREATE TABLE IF NOT EXISTS perfis (
  id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  full_name TEXT,
  role TEXT DEFAULT 'vendedor',
  plano TEXT DEFAULT 'basico',
  operacao_id BIGINT,
  modulos_custom JSONB,
  status TEXT DEFAULT 'active',
  "expiresAt" BIGINT
);

CREATE TABLE IF NOT EXISTS insumos (
  id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  nome TEXT NOT NULL,
  unidade TEXT NOT NULL,
  "createdAt" BIGINT,
  user_id UUID REFERENCES auth.users DEFAULT auth.uid(),
  local_id BIGINT,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE TABLE IF NOT EXISTS compras (
  id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  "insumoId" BIGINT,
  marca TEXT,
  quantidade DECIMAL,
  preco DECIMAL,
  data BIGINT,
  user_id UUID REFERENCES auth.users DEFAULT auth.uid(),
  local_id BIGINT,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE TABLE IF NOT EXISTS produtos (
  id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  nome TEXT NOT NULL,
  sku TEXT,
  categoria TEXT,
  descricao TEXT,
  "precoVendaSugerido" DECIMAL,
  "validadeDias" INTEGER,
  "createdAt" BIGINT,
  user_id UUID REFERENCES auth.users DEFAULT auth.uid(),
  local_id BIGINT,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE TABLE IF NOT EXISTS receitas (
  id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  "produtoId" BIGINT,
  rendimento DECIMAL,
  itens JSONB,
  user_id UUID REFERENCES auth.users DEFAULT auth.uid(),
  local_id BIGINT,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE TABLE IF NOT EXISTS producoes (
  id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  "produtoId" BIGINT,
  "usuarioId" UUID,
  lote TEXT,
  quantidade DECIMAL,
  "custoUnitario" DECIMAL,
  "custoTotal" DECIMAL,
  data BIGINT,
  validade BIGINT,
  "estoqueRestante" DECIMAL,
  user_id UUID REFERENCES auth.users DEFAULT auth.uid(),
  local_id BIGINT,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE TABLE IF NOT EXISTS clientes (
  id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  nome TEXT NOT NULL,
  tipo TEXT,
  "tipoPessoa" TEXT,
  documento TEXT,
  "razaoSocial" TEXT,
  email TEXT,
  telefone TEXT,
  endereco TEXT,
  contato TEXT,
  user_id UUID REFERENCES auth.users DEFAULT auth.uid(),
  local_id BIGINT,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE TABLE IF NOT EXISTS vendas (
  id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  "produtoId" BIGINT,
  "usuarioId" UUID,
  "producaoId" BIGINT,
  "clienteId" BIGINT,
  modo TEXT,
  quantidade DECIMAL,
  "precoUnitario" DECIMAL,
  total DECIMAL,
  data BIGINT,
  user_id UUID REFERENCES auth.users DEFAULT auth.uid(),
  local_id BIGINT,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE TABLE IF NOT EXISTS avarias (
  id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  "produtoId" BIGINT,
  "producaoId" BIGINT,
  "clienteId" BIGINT,
  quantidade DECIMAL,
  "custoUnitario" DECIMAL,
  "custoTotal" DECIMAL,
  motivo TEXT,
  data BIGINT,
  user_id UUID REFERENCES auth.users DEFAULT auth.uid(),
  local_id BIGINT,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- 2. HABILITAR RLS (Row Level Security)
ALTER TABLE perfis ENABLE ROW LEVEL SECURITY;
ALTER TABLE insumos ENABLE ROW LEVEL SECURITY;
ALTER TABLE compras ENABLE ROW LEVEL SECURITY;
ALTER TABLE produtos ENABLE ROW LEVEL SECURITY;
ALTER TABLE receitas ENABLE ROW LEVEL SECURITY;
ALTER TABLE producoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE vendas ENABLE ROW LEVEL SECURITY;
ALTER TABLE avarias ENABLE ROW LEVEL SECURITY;

-- 3. CRIAR POLÍTICAS DE ACESSO
CREATE POLICY "Acesso Perfis" ON perfis FOR SELECT TO authenticated USING (true);
CREATE POLICY "Editar Perfil" ON perfis FOR UPDATE TO authenticated USING (auth.uid() = id);

-- Políticas Genéricas: Cada Administrador vê apenas seus dados (baseado no user_id)
CREATE POLICY "Gerenciar Insumos" ON insumos FOR ALL TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Gerenciar Compras" ON compras FOR ALL TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Gerenciar Produtos" ON produtos FOR ALL TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Gerenciar Receitas" ON receitas FOR ALL TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Gerenciar Producoes" ON producoes FOR ALL TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Gerenciar Clientes" ON clientes FOR ALL TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Gerenciar Vendas" ON vendas FOR ALL TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Gerenciar Avarias" ON avarias FOR ALL TO authenticated USING (auth.uid() = user_id);
      `;
      
      await navigator.clipboard.writeText(sql);
      toast.success("Script SQL copiado para a área de transferência!");
      
    } catch (e: any) {
      toast.error(e.message || "Erro ao conectar ao Supabase");
    } finally {
      setInitializing(false);
    }
  };

  return (
    <div className="space-y-8 pb-12">
      <PageHeader 
        title="Admin Master" 
        description="Gestão global do sistema e licenciamento"
      />

      <div className="grid lg:grid-cols-2 gap-8">
        {/* CARD SUPABASE */}
        <Card className="p-8 border-none shadow-xl bg-card/50 backdrop-blur flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-8">
              <div className="p-2 bg-primary/10 rounded-lg text-primary">
                <Database className="h-6 w-6" />
              </div>
              <h3 className="text-xl font-bold">Conexão Supabase</h3>
            </div>

            <div className="space-y-6">
              <div className="space-y-2">
                <Label>Supabase URL</Label>
                <Input 
                  placeholder="https://xxxx.supabase.co" 
                  value={url} 
                  onChange={e => setUrl(e.target.value)}
                  className="font-mono text-sm"
                />
              </div>
              
              <div className="space-y-2">
                <Label>Anon Public Key</Label>
                <Input 
                  placeholder="eyJhbG..." 
                  value={anonKey} 
                  onChange={e => setAnonKey(e.target.value)}
                  className="font-mono text-sm"
                />
              </div>

              <div className="space-y-2">
                <Label>Service Role Key (Apenas para Setup)</Label>
                <Input 
                  type="password"
                  placeholder="eyJhbG..." 
                  value={serviceKey} 
                  onChange={e => setServiceKey(e.target.value)}
                  className="font-mono text-sm"
                />
                <p className="text-[10px] text-muted-foreground italic">Necessária apenas para criar as tabelas automaticamente.</p>
              </div>
            </div>
          </div>

          <div className="flex gap-4 pt-8 mt-auto">
            <Button onClick={saveConfig} disabled={loading} className="flex-1 h-12 font-bold shadow-lg shadow-primary/20">
              {loading ? <Loader2 className="animate-spin h-5 w-5" /> : "Salvar Banco"}
            </Button>
            <Button onClick={initializeDatabase} variant="outline" disabled={initializing} className="h-12 border-primary/20 hover:bg-primary/5">
              {initializing ? <Loader2 className="animate-spin h-5 w-5" /> : "Inicializar Tabelas"}
            </Button>
          </div>
        </Card>

        {/* CARD ASAAS (MOVIDO PARA O TOPO) */}
        <Card className="p-8 border-none shadow-xl bg-card/50 backdrop-blur flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-8">
               <div className="flex items-center gap-3">
                  <div className="p-2 bg-primary/10 rounded-lg text-primary">
                     <Building2 className="h-5 w-5" />
                  </div>
                  <div>
                     <h3 className="text-xl font-bold">Credenciais Asaas</h3>
                  </div>
               </div>
               <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                     <Label htmlFor="sandbox" className="text-xs cursor-pointer text-muted-foreground uppercase font-bold tracking-tighter">Sandbox</Label>
                     <Switch id="sandbox" checked={isSandbox} onCheckedChange={setIsSandbox} />
                  </div>
                  <div className={`px-2 py-1 rounded-full text-[10px] font-black uppercase tracking-tighter flex items-center gap-1 ${
                     asaasKey ? "bg-green-100 text-green-700 border border-green-200" : "bg-muted text-muted-foreground"
                  }`}>
                     <CheckCircle2 className="h-3 w-3" />
                     {asaasKey ? "ATIVO" : "INATIVO"}
                  </div>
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

            {connectionStatus === "success" && (
               <div className="mt-6 p-4 bg-green-50 dark:bg-green-950/20 rounded-xl border border-green-100 flex items-start gap-3 transition-all animate-in fade-in slide-in-from-top-2">
                  <div className="h-6 w-6 bg-green-500 rounded-full flex items-center justify-center shrink-0 mt-0.5">
                     <CheckCircle2 className="h-3.5 w-3.5 text-white" />
                  </div>
                  <div>
                     <p className="text-sm font-bold text-green-700">Conexão estabelecida</p>
                     <p className="text-[10px] text-green-600/60 mt-0.5">Último teste: {lastTest}</p>
                  </div>
               </div>
            )}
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
      </div>

      {/* PLANOS EM LARGURA TOTAL */}
      <Card className="p-8 sm:p-10 border-none shadow-xl relative overflow-hidden bg-gradient-to-br from-card to-card/50">
        <div className="absolute top-0 right-0 p-32 bg-primary/5 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none" />
        
        <div className="relative">
          <div className="flex items-center gap-3 mb-10 text-orange-600">
            <CreditCard className="h-8 w-8" />
            <h3 className="text-2xl font-black tracking-tight">Planos de Assinatura & Precificação</h3>
          </div>

          <div className="grid lg:grid-cols-3 gap-8 mb-10">
            {(["basico", "intermediario", "empresarial"] as const).map((key) => {
              const p = planos[key];
              const cores = {
                basico: { border: "border-muted", bg: "bg-muted/10", text: "text-foreground", badge: "bg-muted text-muted-foreground" },
                intermediario: { border: "border-blue-200", bg: "bg-blue-50", text: "text-blue-800", badge: "bg-blue-100 text-blue-700" },
                empresarial: { border: "border-primary/30", bg: "bg-primary/5", text: "text-primary", badge: "bg-primary/10 text-primary" },
              };
              const cor = cores[key];
              return (
                <div key={key} className={`p-6 rounded-2xl border-2 ${cor.border} ${cor.bg} space-y-5`}>
                  <div className="text-center">
                    <span className={`text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full ${cor.badge}`}>{p.nome}</span>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <Label className="text-[10px] uppercase font-black text-muted-foreground">Valor Base (R$)</Label>
                      <Input value={p.valor.toString().replace(".", ",")} onChange={e => {
                        const v = parseFloat(e.target.value.replace(",", ".")) || 0;
                        setPlanos(prev => ({ ...prev, [key]: { ...prev[key], valor: v } }));
                      }} className="h-10 font-bold text-lg" />
                    </div>
                    <div>
                      <Label className="text-[10px] uppercase font-black text-muted-foreground">Valor Usuário Extra (R$)</Label>
                      <Input value={p.valorUsuarioExtra.toString().replace(".", ",")} onChange={e => {
                        const v = parseFloat(e.target.value.replace(",", ".")) || 0;
                        setPlanos(prev => ({ ...prev, [key]: { ...prev[key], valorUsuarioExtra: v } }));
                      }} className="h-10" disabled={!p.permiteUsuarios} />
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch checked={p.permiteUsuarios} onCheckedChange={v => {
                        setPlanos(prev => ({ ...prev, [key]: { ...prev[key], permiteUsuarios: v } }));
                      }} />
                      <Label className="text-xs">Permite criar usuários</Label>
                    </div>
                  </div>
                  <div className="pt-4 border-t border-border/50">
                    <Label className="text-[10px] uppercase font-black text-muted-foreground mb-2 block">Módulos Liberados</Label>
                    <div className="grid gap-1.5 max-h-[200px] overflow-y-auto pr-1">
                      {MODULOS_DISPONIVEIS.map(mod => (
                        <label key={mod.id} className="flex items-center gap-2 text-xs cursor-pointer select-none hover:bg-background/50 p-1 rounded">
                          <input type="checkbox" className="accent-primary rounded" checked={p.modulos.includes(mod.id)} onChange={e => {
                            setPlanos(prev => {
                              const current = prev[key].modulos;
                              const updated = e.target.checked ? [...current, mod.id] : current.filter(m => m !== mod.id);
                              return { ...prev, [key]: { ...prev[key], modulos: updated } };
                            });
                          }} />
                          {mod.label}
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="text-center">
            <Button onClick={saveConfig} disabled={loading} className="h-14 px-12 text-lg font-black bg-foreground text-background hover:bg-foreground/90 shadow-2xl transition-all hover:scale-105 active:scale-95">
              {loading ? <Loader2 className="animate-spin h-6 w-6 mr-3" /> : <CreditCard className="h-6 w-6 mr-3" />}
              SALVAR MODELO DE NEGÓCIOS
            </Button>
          </div>
        </div>
      </Card>

      <Card className="p-8 border-none shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div className="flex items-center gap-3 text-primary">
            <ShieldCheck className="h-6 w-6" />
            <h3 className="text-xl font-bold">Administradores e Licenças</h3>
          </div>
          <Button onClick={() => setOpen(true)} className="shadow-lg shadow-primary/20">
            <UserPlus className="h-4 w-4 mr-2" /> Novo Colaborador
          </Button>
        </div>
        
        <div className="bg-muted/30 rounded-xl overflow-hidden border border-border">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted font-bold text-muted-foreground border-b border-border text-left">
                <th className="p-4 uppercase tracking-widest text-[10px]">Empresa / Admin</th>
                <th className="p-4 uppercase tracking-widest text-[10px] text-center">Plano</th>
                <th className="p-4 uppercase tracking-widest text-[10px] text-center">Usuários</th>
                <th className="p-4 uppercase tracking-widest text-[10px] text-center">Valor</th>
                <th className="p-4 uppercase tracking-widest text-[10px] text-center">Status</th>
                <th className="p-4 uppercase tracking-widest text-[10px] text-center">Vencimento</th>
                <th className="p-4 uppercase tracking-widest text-[10px] text-right">Ações</th>
              </tr>

            </thead>
            <tbody className="divide-y divide-border">
              {loadingAdmins ? (
                <tr>
                  <td colSpan={6} className="p-12 text-center">
                    <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary/50" />
                  </td>
                </tr>
              ) : admins.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-12 text-center text-muted-foreground italic">
                    Nenhum administrador encontrado.
                  </td>
                </tr>
              ) : (
                admins.map((adm) => {
                  const planoKey = adm.plano || "basico";
                  const plano = planos[planoKey as keyof typeof planos] || planos.basico;
                  const total = plano.valor + (adm.subUserCount * plano.valorUsuarioExtra);
                  const planoBadge = {
                    basico: "bg-muted text-muted-foreground",
                    intermediario: "bg-blue-100 text-blue-700",
                    empresarial: "bg-primary/10 text-primary"
                  };

                  return (
                    <tr key={adm.id} className="hover:bg-muted/20 transition-colors">
                      <td className="p-4">
                        <p className="font-bold">{adm.full_name}</p>
                        <p className="text-[10px] uppercase text-muted-foreground">{adm.role} {adm.operacao_id && ` | Filial: ${operacoes?.find(o => o.id === adm.operacao_id)?.nome || adm.operacao_id}`}</p>
                      </td>
                      <td className="p-4 text-center">
                        <span className={`px-2 py-1 rounded-full text-[10px] font-black uppercase ${planoBadge[planoKey as keyof typeof planoBadge] || planoBadge.basico}`}>{plano.nome}</span>
                      </td>
                      <td className="p-4 text-center">
                        <span className="font-bold">{adm.subUserCount}</span>
                      </td>
                      <td className="p-4 text-center">
                        <span className="font-black text-primary">{brl(total)}</span>
                      </td>
                      <td className="p-4 text-center">
                        <span className="px-2 py-1 rounded-full text-[10px] font-black uppercase tracking-tighter bg-success/10 text-success border border-success/20">
                          {adm.status}
                        </span>
                      </td>
                      <td className="p-4 text-center">
                        <span className={`font-bold ${adm.expiresAt && adm.expiresAt < Date.now() ? "text-destructive" : "text-muted-foreground"}`}>
                          {adm.expiresAt ? dateBR(adm.expiresAt) : "N/A"}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <div className="flex gap-1 justify-end">
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-8 w-8 text-orange-500 hover:text-orange-700 hover:bg-orange-50"
                            title="Dar 10 dias de carência"
                            onClick={() => darCarencia(adm)}
                          >
                            <CalendarPlus className="h-4 w-4" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-8 w-8 text-blue-500 hover:text-blue-700 hover:bg-blue-50"
                            title="Gerenciar Módulos"
                            onClick={() => {
                              setPermAdmin(adm);
                              setPermModulos(adm.modulos_custom || plano.modulos || []);
                              setOpenPerms(true);
                            }}
                          >
                            <Settings className="h-4 w-4" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            onClick={() => excluirAdmin(adm.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-primary" /> Cadastrar Colaborador / Admin
            </DialogTitle>
          </DialogHeader>
          
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Nome do Administrador</Label>
              <Input 
                value={novoNome} 
                onChange={e => setNovoNome(e.target.value)} 
                placeholder="Ex: Carlos Oliveira" 
              />
            </div>

            <div className="grid gap-2">
              <Label>E-mail (Login)</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input 
                  type="email" 
                  className="pl-10"
                  value={novoEmail} 
                  onChange={e => setNovoEmail(e.target.value)} 
                  placeholder="admin@empresa.com" 
                />
              </div>
            </div>

            <div className="grid gap-2">
              <Label>Senha Inicial</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input 
                  type="password" 
                  className="pl-10"
                  value={novaSenha} 
                  onChange={e => setNovaSenha(e.target.value)} 
                  placeholder="••••••••" 
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Nível de Acesso</Label>
                <select value={novoRole} onChange={(e) => setNovoRole(e.target.value)} className="h-10 bg-card border border-border rounded-md px-3 text-sm">
                  <option value="vendedor">Vendedor / PDV</option>
                  <option value="operacao">Operação de Fábrica</option>
                  <option value="admin">Administrador Local</option>
                </select>
              </div>

              <div className="grid gap-2">
                <Label>Filial de Atuação</Label>
                <select value={novaOperacao} onChange={(e) => setNovaOperacao(e.target.value)} className="h-10 bg-card border border-border rounded-md px-3 text-sm">
                  <option value="">(Global / Sem Filial Fixa)</option>
                  {operacoes?.map(op => (
                    <option key={op.id} value={op.id}>{op.nome}</option>
                  ))}
                </select>
              </div>
            </div>

            {novoRole === "admin" && (
              <div className="grid gap-2">
                <Label>Plano Contratado</Label>
                <select value={novoPlano} onChange={(e) => setNovoPlano(e.target.value)} className="h-10 bg-card border border-border rounded-md px-3 text-sm">
                  <option value="basico">{planos.basico.nome} — R$ {planos.basico.valor.toFixed(2).replace(".", ",")}</option>
                  <option value="intermediario">{planos.intermediario.nome} — R$ {planos.intermediario.valor.toFixed(2).replace(".", ",")}</option>
                  <option value="empresarial">{planos.empresarial.nome} — R$ {planos.empresarial.valor.toFixed(2).replace(".", ",")}</option>
                </select>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={criarAdmin} disabled={criando} className="shadow-lg">
              {criando ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <UserPlus className="h-4 w-4 mr-2" />}
              Habilitar Acesso
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={openPerms} onOpenChange={setOpenPerms}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5 text-blue-500" /> Módulos de {permAdmin?.full_name}
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-xs text-muted-foreground mb-4">Marque ou desmarque módulos para personalizar o acesso deste administrador, independente do plano padrão.</p>
            <div className="grid gap-2 max-h-[350px] overflow-y-auto">
              {MODULOS_DISPONIVEIS.map(mod => (
                <label key={mod.id} className="flex items-center gap-3 p-2.5 rounded-xl border border-border hover:bg-muted/30 cursor-pointer select-none transition-colors">
                  <input type="checkbox" className="accent-primary h-4 w-4 rounded" checked={permModulos.includes(mod.id)} onChange={e => {
                    setPermModulos(prev => e.target.checked ? [...prev, mod.id] : prev.filter(m => m !== mod.id));
                  }} />
                  <span className="text-sm font-medium">{mod.label}</span>
                </label>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenPerms(false)}>Cancelar</Button>
            <Button className="shadow-lg" onClick={async () => {
              if (!permAdmin || !url || !serviceKey) return toast.error("Configure o Supabase.");
              try {
                const adminClient = createAdminClient(url, serviceKey);
                await adminClient.from("perfis").update({ modulos_custom: permModulos }).eq("id", permAdmin.id);
                toast.success("Permissões atualizadas!");
                setOpenPerms(false);
                carregarAdmins();
              } catch (e: any) {
                toast.error(e.message || "Erro ao salvar permissões.");
              }
            }}>
              Salvar Permissões
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Card className="p-8 border-none shadow-xl bg-muted/50 border border-dashed border-primary/20">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-primary/10 rounded-2xl text-primary">
              <Zap className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-xl font-bold">Laboratório de Testes</h3>
              <p className="text-sm text-muted-foreground">Gere dados fictícios para simular o sistema em larga escala.</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-4">
            <Button 
                variant="outline" 
                className="h-12 px-8 border-primary/20 hover:bg-primary/5 hover:text-primary transition-all font-bold"
                onClick={async () => {
                if (confirm("Isso adicionará centenas de registros fictícios para testes. Deseja continuar?")) {
                    toast.promise(seedDatabase(), {
                    loading: "Gerando dados fictícios...",
                    success: () => {
                        setTimeout(() => window.location.reload(), 1500);
                        return "Sistema alimentado com sucesso!";
                    },
                    error: "Erro ao gerar dados."
                    });
                }
                }}
            >
                GERAR DADOS FICTÍCIOS
            </Button>
            <Button 
                variant="ghost" 
                className="h-12 px-8 text-destructive hover:bg-destructive/10 transition-all font-bold"
                onClick={async () => {
                if (confirm("ATENÇÃO: Isso apagará TODOS os insumos, produtos, vendas e produções do sistema. Esta ação é irreversível. Deseja continuar?")) {
                    toast.promise(clearDatabase(), {
                    loading: "Limpando sistema...",
                    success: () => {
                        setTimeout(() => window.location.reload(), 1500);
                        return "Sistema zerado com sucesso!";
                    },
                    error: "Erro ao limpar sistema."
                    });
                }
                }}
            >
                ZERAR SISTEMA
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
