import { useState, useEffect } from "react";
import { getSupabaseClient, createAdminClient } from "@/lib/supabase";
import { db } from "@/lib/db";
import PageHeader from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  UserPlus, Users, Shield, Trash2, Loader2, Edit2, Plus,
  LayoutDashboard, Package, BookOpen, Factory, ShoppingCart,
  AlertTriangle, UserCheck, Settings, Building2, ChevronRight,
  ShoppingBag, Truck, ClipboardList, HandCoins, BarChart3
} from "lucide-react";
import HelpTooltip from "@/components/HelpTooltip";

// ─── Todos os módulos disponíveis ────────────────────────────────────────────
const TODOS_MODULOS = [
  { id: "dashboard",  label: "Painel de Controle", icon: LayoutDashboard },
  { id: "pedidos",    label: "Gestão de Pedidos",   icon: ShoppingBag },
  { id: "entrega",    label: "Entregas & Logística",icon: Truck },
  { id: "insumos",    label: "Insumos & Compras",   icon: Package },
  { id: "produtos",   label: "Catálogo & Preços",   icon: BookOpen },
  { id: "producao",   label: "Produção & Fábrica",  icon: Factory },
  { id: "qualidade",  label: "Gestão de Qualidade", icon: ClipboardList },
  { id: "vendas",     label: "Vendas & PDV",        icon: ShoppingCart },
  { id: "avarias",    label: "Avarias & Perdas",    icon: AlertTriangle },
  { id: "clientes",   label: "Gestão de Clientes",  icon: Users },
  { id: "despesas",   label: "Financeiro & DRE",    icon: HandCoins },
  { id: "usuarios",   label: "Gerenciar Equipe",     icon: UserCheck },
  { id: "ajustes",    label: "Ajustes Gerais",      icon: Settings },
];

// Permissões padrão por tipo de cargo
const PERMISSOES_PADRAO: Record<string, string[]> = {
  admin:    ["dashboard", "pedidos", "entrega", "insumos", "produtos", "producao", "producao_full", "qualidade", "vendas", "vendas_full", "avarias", "clientes", "despesas", "usuarios", "ajustes"],
  vendedor: ["vendas"], // Restrito
  operacao: ["producao"], // Restrito
};

// ─── Tipos ───────────────────────────────────────────────────────────────────
interface Funcao {
  id: string;
  nome: string;
  setor: string;
  permissoes: string[];
  cor: string;
}

interface Usuario {
  id: string;
  full_name: string;
  email?: string;
  role: string;
  status: string;
  setor?: string;
  funcao_id?: string;
  permissoes?: string[];
}

const CORES = ["bg-blue-500", "bg-violet-500", "bg-emerald-500", "bg-orange-500", "bg-pink-500", "bg-cyan-500"];

// ─── Componente Principal ─────────────────────────────────────────────────────
export default function GerenciarUsuarios() {
  const userLogado = JSON.parse(localStorage.getItem("precifica_user") || "{}");

  // Estado de dados
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [funcoes, setFuncoes] = useState<Funcao[]>(() => {
    const saved = localStorage.getItem("precifica_funcoes");
    return saved ? JSON.parse(saved) : [
      { id: "f1", nome: "Vendedor", setor: "Comercial", permissoes: PERMISSOES_PADRAO.vendedor, cor: CORES[0] },
      { id: "f2", nome: "Operador", setor: "Produção",  permissoes: PERMISSOES_PADRAO.operacao, cor: CORES[2] },
      { id: "f3", nome: "Gerente",  setor: "Gestão",    permissoes: PERMISSOES_PADRAO.admin,    cor: CORES[1] },
    ];
  });

  const [loading, setLoading] = useState(true);

  // Dialogs
  const [openUser, setOpenUser] = useState(false);
  const [openFuncao, setOpenFuncao] = useState(false);
  const [editingFuncao, setEditingFuncao] = useState<Funcao | null>(null);
  const [editingUser, setEditingUser] = useState<Usuario | null>(null);
  const [saving, setSaving] = useState(false);

  // Form usuário
  const [formEmail, setFormEmail] = useState("");
  const [formSenha, setFormSenha] = useState("");
  const [formNome, setFormNome] = useState("");
  const [formFuncaoId, setFormFuncaoId] = useState("");
  const [formPermissoes, setFormPermissoes] = useState<string[]>([]);

  // Form função
  const [funcaoNome, setFuncaoNome] = useState("");
  const [funcaoSetor, setFuncaoSetor] = useState("");
  const [funcaoPermissoes, setFuncaoPermissoes] = useState<string[]>([]);
  const [funcaoCor, setFuncaoCor] = useState(CORES[0]);

  // ── Persistir funções ──────────────────────────────────────────────────────
  const salvarFuncoes = (novas: Funcao[]) => {
    setFuncoes(novas);
    localStorage.setItem("precifica_funcoes", JSON.stringify(novas));
  };

  // ── Carregar usuários ──────────────────────────────────────────────────────
  const carregarUsuarios = async () => {
    setLoading(true);
    try {
      const isDemo = localStorage.getItem("precifica_demo_active") === "true";
      if (isDemo) {
        const data = await db.perfis.toArray();
        setUsuarios(data);
        setLoading(false);
        return;
      }

      const supabase = await getSupabaseClient();
      if (!supabase) { setLoading(false); return; }
      const { data, error } = await supabase.from("perfis").select("*");
      if (error) throw error;
      setUsuarios(data || []);
    } catch (e: any) {
      toast.error("Erro ao carregar usuários: " + e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { carregarUsuarios(); }, []);

  // ── Abrir form novo usuário ────────────────────────────────────────────────
  const abrirNovoUsuario = () => {
    setEditingUser(null);
    setFormEmail(""); setFormSenha(""); setFormNome(""); setFormFuncaoId("");
    setFormPermissoes(PERMISSOES_PADRAO.vendedor);
    setOpenUser(true);
  };

  // ── Abrir form editar usuário ──────────────────────────────────────────────
  const abrirEditarUsuario = (u: Usuario) => {
    setEditingUser(u);
    setFormNome(u.full_name);
    setFormEmail(u.email || "");
    setFormSenha("");
    setFormFuncaoId(u.funcao_id || "");
    setFormPermissoes(u.permissoes || PERMISSOES_PADRAO[u.role] || []);
    setOpenUser(true);
  };

  // ── Criar / Atualizar usuário ──────────────────────────────────────────────
  const salvarUsuario = async () => {
    if (!formNome.trim()) return toast.error("Informe o nome");
    setSaving(true);
    try {
      const isDemo = localStorage.getItem("precifica_demo_active") === "true";
      if (isDemo) {
        const id = editingUser?.id || `demo_${Date.now()}`;
        const uData = {
          id,
          full_name: formNome,
          email: formEmail,
          role: "vendedor",
          funcao_id: formFuncaoId,
          permissoes: formPermissoes,
          updated_at: Date.now()
        };
        await db.perfis.put(uData);
        toast.success("Usuário salvo (Modo Demo)");
        setOpenUser(false);
        carregarUsuarios();
        return;
      }

      const config = await db.configSistema.get("config");
      if (!config?.supabaseUrl || !config?.supabaseServiceKey)
        throw new Error("Configure o Supabase no Admin Master primeiro.");

      const adminClient = createAdminClient(config.supabaseUrl, config.supabaseServiceKey);
      const funcaoSelecionada = funcoes.find(f => f.id === formFuncaoId);
      const permissoesFinal = formPermissoes;
      const roleMap: Record<string, string> = {
        "Vendedor": "vendedor", "Operador": "operacao", "Gerente": "admin"
      };
      const roleInferido = funcaoSelecionada
        ? (roleMap[funcaoSelecionada.nome] || "vendedor")
        : "vendedor";

      if (editingUser) {
        // Atualizar perfil existente
        const { error } = await adminClient.from("perfis").update({
          full_name: formNome,
          role: roleInferido,
          permissoes: permissoesFinal,
        }).eq("id", editingUser.id);
        if (error) throw error;
        toast.success("Usuário atualizado!");
      } else {
        // Criar novo usuário
        if (!formEmail || !formSenha) return toast.error("E-mail e senha são obrigatórios");
        const { data: authData, error: authError } = await adminClient.auth.admin.createUser({
          email: formEmail, password: formSenha,
          email_confirm: true,
          user_metadata: { full_name: formNome }
        });
        if (authError) throw authError;

        const { error: profileError } = await adminClient.from("perfis").insert({
          id: authData.user.id,
          full_name: formNome,
          role: roleInferido,
          status: "active",
          permissoes: permissoesFinal,
        });
        if (profileError) throw profileError;
        toast.success("Usuário criado com sucesso!");
      }

      setOpenUser(false);
      carregarUsuarios();
    } catch (e: any) {
      toast.error(e.message || "Erro ao salvar usuário");
    } finally {
      setSaving(false);
    }
  };

  // ── Excluir usuário ────────────────────────────────────────────────────────
  const excluirUsuario = async (id: string) => {
    if (!confirm("Tem certeza que deseja remover este usuário?")) return;
    
    try {
      const isDemo = localStorage.getItem("precifica_demo_active") === "true";
      if (isDemo) {
        await db.perfis.delete(id);
        toast.success("Usuário removido (Modo Demo)");
        carregarUsuarios();
        return;
      }

      const config = await db.configSistema.get("config");
      const adminClient = createAdminClient(config!.supabaseUrl!, config!.supabaseServiceKey!);
      const { error } = await adminClient.auth.admin.deleteUser(id);
      if (error) throw error;
      toast.success("Usuário removido");
      carregarUsuarios();
    } catch (e: any) {
      toast.error("Erro: " + e.message);
    }
  };

  // ── Abrir form função ──────────────────────────────────────────────────────
  const abrirNovaFuncao = () => {
    setEditingFuncao(null);
    setFuncaoNome(""); setFuncaoSetor(""); setFuncaoPermissoes([]); setFuncaoCor(CORES[0]);
    setOpenFuncao(true);
  };

  const abrirEditarFuncao = (f: Funcao) => {
    setEditingFuncao(f);
    setFuncaoNome(f.nome); setFuncaoSetor(f.setor);
    setFuncaoPermissoes([...f.permissoes]); setFuncaoCor(f.cor);
    setOpenFuncao(true);
  };

  // ── Salvar função ──────────────────────────────────────────────────────────
  const salvarFuncao = () => {
    if (!funcaoNome.trim() || !funcaoSetor.trim()) return toast.error("Preencha nome e setor");
    if (editingFuncao) {
      const novas = funcoes.map(f => f.id === editingFuncao.id
        ? { ...f, nome: funcaoNome, setor: funcaoSetor, permissoes: funcaoPermissoes, cor: funcaoCor }
        : f
      );
      salvarFuncoes(novas);
    } else {
      const nova: Funcao = { id: `f_${Date.now()}`, nome: funcaoNome, setor: funcaoSetor, permissoes: funcaoPermissoes, cor: funcaoCor };
      salvarFuncoes([...funcoes, nova]);
    }
    toast.success(editingFuncao ? "Função atualizada!" : "Função criada!");
    setOpenFuncao(false);
  };

  const excluirFuncao = (id: string) => {
    if (!confirm("Excluir esta função?")) return;
    salvarFuncoes(funcoes.filter(f => f.id !== id));
    toast.success("Função removida");
  };

  // ── Toggle permissão ────────────────────────────────────────────────────────
  const togglePerm = (id: string, lista: string[], setLista: (v: string[]) => void) => {
    setLista(lista.includes(id) ? lista.filter(p => p !== id) : [...lista, id]);
  };

  const getFuncao = (id?: string) => funcoes.find(f => f.id === id);

  // ─── JSX ──────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      <PageHeader
        title="Gerenciar Colaboradores"
        description="Configure funções, setores e controle de acesso por módulo."
        tutorialId="usuarios"
        actions={
          <Button onClick={abrirNovoUsuario} className="shadow-lg shadow-primary/20">
            <UserPlus className="h-4 w-4 mr-2" /> Novo Colaborador
          </Button>
        }
      />

      <Tabs defaultValue="usuarios" className="w-full">
        <TabsList className="flex flex-row flex-nowrap overflow-x-auto w-full md:grid md:grid-cols-2 bg-muted/50 p-1 h-auto min-h-12 rounded-xl">
          <TabsTrigger value="usuarios" className="rounded-lg data-[state=active]:bg-card data-[state=active]:shadow-sm flex items-center gap-1">
            <Users className="h-4 w-4 mr-2" /> Colaboradores <HelpTooltip content="Visualize e gerencie todos os acessos individuais da sua equipe." />
          </TabsTrigger>
          <TabsTrigger value="funcoes" className="rounded-lg data-[state=active]:bg-card data-[state=active]:shadow-sm flex items-center gap-1">
            <Shield className="h-4 w-4 mr-2" /> Funções e Setores <HelpTooltip content="Crie cargos padrão (Ex: Vendedor, Caixa) com permissões pré-definidas." />
          </TabsTrigger>
        </TabsList>

        {/* ─── Tab Colaboradores ─── */}
        <TabsContent value="usuarios" className="mt-0">
          <Card className="border-none shadow-sm overflow-hidden">
            {loading ? (
              <div className="p-12 text-center">
                <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary opacity-50" />
                <p className="text-sm text-muted-foreground mt-2">Carregando equipe...</p>
              </div>
            ) : usuarios.length === 0 ? (
              <div className="p-12 text-center">
                <div className="h-16 w-16 bg-muted/30 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Users className="h-8 w-8 text-muted-foreground" />
                </div>
                <h3 className="text-lg font-semibold mb-1">Nenhum colaborador cadastrado</h3>
                <p className="text-muted-foreground text-sm mb-6">Crie a equipe para liberar acesso ao sistema.</p>
                <Button variant="outline" onClick={abrirNovoUsuario}>Adicionar Primeiro Colaborador</Button>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {usuarios.map((u) => {
                  const funcao = getFuncao(u.funcao_id);
                  return (
                    <div key={u.id} className="flex items-center gap-4 p-4 hover:bg-muted/20 transition-colors">
                      <div className={`h-10 w-10 rounded-xl flex items-center justify-center text-white font-black text-sm shrink-0 ${funcao?.cor || "bg-primary"}`}>
                        {u.full_name?.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-bold truncate">{u.full_name}</p>
                        <p className="text-xs text-muted-foreground truncate">{u.email || "Sem e-mail"}</p>
                      </div>
                      <div className="hidden sm:flex items-center gap-2">
                        {funcao ? (
                          <Badge variant="outline" className="text-xs font-bold gap-1">
                            <Building2 className="h-3 w-3" />
                            {funcao.setor} · {funcao.nome}
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-xs">{u.role}</Badge>
                        )}
                      </div>
                      <div className="hidden md:flex flex-wrap gap-1 max-w-xs">
                        {(u.permissoes || PERMISSOES_PADRAO[u.role] || []).slice(0, 4).map(p => {
                          const mod = TODOS_MODULOS.find(m => m.id === p);
                          return mod ? (
                            <span key={p} className="text-[10px] font-bold px-1.5 py-0.5 bg-primary/10 text-primary rounded-md">{mod.label}</span>
                          ) : null;
                        })}
                        {(u.permissoes || []).length > 4 && (
                          <span className="text-[10px] text-muted-foreground px-1 py-0.5">+{(u.permissoes || []).length - 4}</span>
                        )}
                      </div>
                      <div className="flex gap-1 shrink-0">
                        <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground hover:text-primary" onClick={() => abrirEditarUsuario(u)}>
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        {u.id !== userLogado.id && (
                          <Button size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => excluirUsuario(u.id)}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </TabsContent>

        {/* ─── Tab Funções ─── */}
        <TabsContent value="funcoes" className="mt-0 space-y-4">
          <div className="flex justify-end">
            <Button onClick={abrirNovaFuncao} variant="outline" className="gap-2">
              <Plus className="h-4 w-4" /> Nova Função
            </Button>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {funcoes.map(f => (
              <Card key={f.id} className="p-5 border-none shadow-sm hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className={`h-9 w-9 rounded-xl flex items-center justify-center text-white ${f.cor}`}>
                      <Shield className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="font-bold text-sm">{f.nome}</p>
                      <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                        <Building2 className="h-3 w-3" />{f.setor}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-muted-foreground hover:text-primary" onClick={() => abrirEditarFuncao(f)}>
                      <Edit2 className="h-3 w-3" />
                    </Button>
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-muted-foreground hover:text-destructive" onClick={() => excluirFuncao(f.id)}>
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1">
                  {f.permissoes.map(p => {
                    const mod = TODOS_MODULOS.find(m => m.id === p);
                    return mod ? (
                      <span key={p} className="text-[10px] font-bold px-1.5 py-0.5 bg-muted rounded-md text-muted-foreground">{mod.label}</span>
                    ) : null;
                  })}
                  {f.permissoes.length === 0 && <span className="text-xs text-muted-foreground italic">Sem módulos liberados</span>}
                </div>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      {/* ─── Dialog: Criar / Editar Usuário ─── */}
      <Dialog open={openUser} onOpenChange={setOpenUser}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-primary" />
              {editingUser ? "Editar Colaborador" : "Novo Colaborador"}
            </DialogTitle>
          </DialogHeader>
          <div className="grid gap-5 py-2">
            <div className="grid gap-2">
              <Label>Nome Completo</Label>
              <Input value={formNome} onChange={e => setFormNome(e.target.value)} placeholder="Ex: João Silva" />
            </div>
            {!editingUser && (
              <>
                <div className="grid gap-2">
                  <Label>E-mail de Acesso</Label>
                  <Input type="email" value={formEmail} onChange={e => setFormEmail(e.target.value)} placeholder="joao@empresa.com" />
                </div>
                <div className="grid gap-2">
                  <Label>Senha Inicial</Label>
                  <Input type="password" value={formSenha} onChange={e => setFormSenha(e.target.value)} placeholder="Mínimo 6 caracteres" />
                </div>
              </>
            )}

            {/* Função */}
            <div className="grid gap-2">
              <Label>Função / Cargo</Label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {funcoes.map(f => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setFormFuncaoId(f.id);
                      setFormPermissoes([...f.permissoes]);
                    }}
                    className={`flex items-center gap-2 p-3 rounded-xl border-2 text-left transition-all text-sm font-medium ${
                      formFuncaoId === f.id ? "border-primary bg-primary/5 text-primary" : "border-border hover:border-primary/40"
                    }`}
                  >
                    <div className={`h-6 w-6 rounded-lg flex items-center justify-center text-white shrink-0 ${f.cor}`}>
                      <Shield className="h-3 w-3" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold truncate">{f.nome}</p>
                      <p className="text-[10px] text-muted-foreground">{f.setor}</p>
                    </div>
                    {formFuncaoId === f.id && <ChevronRight className="h-4 w-4 ml-auto shrink-0" />}
                  </button>
                ))}
              </div>
            </div>

            {/* Permissões Granulares */}
            <div className="grid gap-3">
              <Label className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-primary" />
                Módulos Liberados
                <span className="text-xs text-muted-foreground font-normal ml-1">(ajuste fino por colaborador)</span>
              </Label>
              <div className="grid grid-cols-1 gap-2 p-4 bg-muted/30 rounded-xl border">
                {TODOS_MODULOS.map(m => (
                  <div key={m.id} className="flex flex-col gap-2 border-b border-border/50 pb-2 last:border-0 last:pb-0">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <m.icon className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm font-medium">{m.label}</span>
                      </div>
                      <Switch
                        checked={formPermissoes.includes(m.id)}
                        onCheckedChange={() => togglePerm(m.id, formPermissoes, setFormPermissoes)}
                      />
                    </div>
                    {/* Sub-permissão para Vendas */}
                    {m.id === "vendas" && formPermissoes.includes("vendas") && (
                      <div className="pl-6 flex items-center justify-between mt-1">
                        <span className="text-xs text-muted-foreground">↳ Acesso ao Histórico de Vendas</span>
                        <Switch
                          checked={formPermissoes.includes("vendas_full")}
                          onCheckedChange={() => togglePerm("vendas_full", formPermissoes, setFormPermissoes)}
                          className="scale-75 origin-right"
                        />
                      </div>
                    )}
                    {/* Sub-permissão para Produção */}
                    {m.id === "producao" && formPermissoes.includes("producao") && (
                      <div className="pl-6 flex items-center justify-between mt-1">
                        <span className="text-xs text-muted-foreground">↳ Acesso a Estoque e Históricos</span>
                        <Switch
                          checked={formPermissoes.includes("producao_full")}
                          onCheckedChange={() => togglePerm("producao_full", formPermissoes, setFormPermissoes)}
                          className="scale-75 origin-right"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenUser(false)}>Cancelar</Button>
            <Button onClick={salvarUsuario} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : editingUser ? "Salvar Alterações" : "Criar Colaborador"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Dialog: Criar / Editar Função ─── */}
      <Dialog open={openFuncao} onOpenChange={setOpenFuncao}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" />
              {editingFuncao ? "Editar Função" : "Nova Função"}
            </DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label>Nome da Função</Label>
              <Input value={funcaoNome} onChange={e => setFuncaoNome(e.target.value)} placeholder="Ex: Vendedor, Supervisor..." />
            </div>
            <div className="grid gap-2">
              <Label>Setor</Label>
              <Input value={funcaoSetor} onChange={e => setFuncaoSetor(e.target.value)} placeholder="Ex: Comercial, Produção, Gestão..." />
            </div>
            <div className="grid gap-2">
              <Label>Cor de Identificação</Label>
              <div className="flex gap-2">
                {CORES.map(c => (
                  <button
                    key={c} type="button"
                    onClick={() => setFuncaoCor(c)}
                    className={`h-8 w-8 rounded-lg ${c} transition-all ${funcaoCor === c ? "ring-2 ring-offset-2 ring-primary scale-110" : "opacity-60 hover:opacity-100"}`}
                  />
                ))}
              </div>
            </div>
            <div className="grid gap-3">
              <Label>Módulos acessíveis para esta função</Label>
              <div className="grid gap-2 p-3 bg-muted/30 rounded-xl border">
                {TODOS_MODULOS.map(m => (
                  <div key={m.id} className="flex flex-col gap-2 border-b border-border/50 pb-2 last:border-0 last:pb-0">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-sm">
                        <m.icon className="h-4 w-4 text-muted-foreground" />
                        {m.label}
                      </div>
                      <Switch
                        checked={funcaoPermissoes.includes(m.id)}
                        onCheckedChange={() => togglePerm(m.id, funcaoPermissoes, setFuncaoPermissoes)}
                      />
                    </div>
                    {/* Sub-permissão para Vendas */}
                    {m.id === "vendas" && funcaoPermissoes.includes("vendas") && (
                      <div className="pl-6 flex items-center justify-between mt-1">
                        <span className="text-xs text-muted-foreground">↳ Históricos e Logs</span>
                        <Switch
                          checked={funcaoPermissoes.includes("vendas_full")}
                          onCheckedChange={() => togglePerm("vendas_full", funcaoPermissoes, setFuncaoPermissoes)}
                          className="scale-75 origin-right"
                        />
                      </div>
                    )}
                    {/* Sub-permissão para Produção */}
                    {m.id === "producao" && funcaoPermissoes.includes("producao") && (
                      <div className="pl-6 flex items-center justify-between mt-1">
                        <span className="text-xs text-muted-foreground">↳ Visão Global (Estoque e Relatórios)</span>
                        <Switch
                          checked={funcaoPermissoes.includes("producao_full")}
                          onCheckedChange={() => togglePerm("producao_full", funcaoPermissoes, setFuncaoPermissoes)}
                          className="scale-75 origin-right"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenFuncao(false)}>Cancelar</Button>
            <Button onClick={salvarFuncao}>
              {editingFuncao ? "Salvar Função" : "Criar Função"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
