import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { createAdminClient } from "@/lib/supabase";
import { db, AppConfigSistema } from "@/lib/db";
import PageHeader from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { 
  Users, TrendingUp, AlertTriangle, Loader2, MoreVertical, 
  ShieldAlert, Edit, Trash2, KeyRound, CheckCircle2, Lock, Unlock, 
  RefreshCw, Search, Filter, Calendar, Activity, Clock
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { brl, dateBR } from "@/lib/format";
import { cn } from "@/lib/utils";

type Tenant = {
  id: string;
  email: string;
  full_name: string;
  plano: string;
  status: string;
  expiresAt: number;
  subUsers: number;
  isExpired: boolean;
  valorMensal: number;
  last_access?: number;
  subscriptionStart?: number;
};

type FilterType = 'all' | 'active' | 'expired' | 'trial' | 'inactive';

export default function MasterAssinaturas() {
  const navigate = useNavigate();

  const _currentUser = (() => {
    try { return JSON.parse(localStorage.getItem("precifica_user") || "{}"); } catch { return {}; }
  })();
  const _isBlocked = _currentUser.isDemo || _currentUser.role !== "master";
  
  useEffect(() => {
    if (_isBlocked) navigate("/dashboard", { replace: true });
  }, [_isBlocked]);

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [totalProfiles, setTotalProfiles] = useState<number | null>(null);
  const [totalAuth, setTotalAuth] = useState<number | null>(null);
  const [config, setConfig] = useState<AppConfigSistema | null>(null);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterType>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [editTenant, setEditTenant] = useState<Tenant | null>(null);
  const [editNome, setEditNome] = useState("");
  const [editPlano, setEditPlano] = useState("");
  const [editExpiresAt, setEditExpiresAt] = useState("");
  
  const [passwordTenant, setPasswordTenant] = useState<Tenant | null>(null);
  const [newPassword, setNewPassword] = useState("");

  if (_isBlocked) return null;

  const loadData = async () => {
    setLoading(true);
    try {
      const c = await db.configSistema.get("config");
      setConfig(c || null);

      const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = await import("../lib/supabase");
      if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) throw new Error("Chaves Supabase não configuradas.");
      
      const adminClient = createAdminClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

      const { data: profiles, error: pError } = await adminClient.from("perfis").select("*");
      if (pError) throw pError;
      
      setTotalProfiles(profiles?.length || 0);

      const { data: authData, error: authError } = await adminClient.auth.admin.listUsers();
      if (authError) toast.warning("Não foi possível listar e-mails (Auth Admin)");

      const authUsers = authData?.users || [];
      setTotalAuth(authUsers.length);

      const filteredProfiles = profiles ? profiles.filter(p => p.role !== "master") : [];
      
      const tenantsData: Tenant[] = filteredProfiles.map(p => {
        const isSubUser = !!p.admin_id;
        const subUsers = profiles ? profiles.filter(p2 => p2.admin_id === p.id && p2.status === "active").length : 0;
        
        const planoStr = p.modulos_custom?.plano || p.plano || "basico";
        const planoCfg = c?.planos?.[planoStr];
        const valorBase = planoCfg?.valor || 0;
        const valorExtra = (planoCfg?.valorUsuarioExtra || 0) * subUsers;
        const valorMensal = valorBase + valorExtra;

        const isExpired = p.expiresAt ? p.expiresAt < Date.now() : false;
        const authUser = authUsers.find(u => u.id === p.id);
        
        return {
          id: p.id,
          email: authUser?.email || "Sem e-mail",
          full_name: p.full_name || "Sem Nome",
          plano: isSubUser ? "Sub-usuário" : planoStr,
          status: p.status || "active",
          expiresAt: p.expiresAt,
          subUsers,
          isExpired,
          valorMensal: isSubUser ? 0 : valorMensal,
          last_access: p.last_access,
          subscriptionStart: p.subscriptionStart
        };
      });

      tenantsData.sort((a, b) => b.valorMensal - a.valorMensal);
      setTenants(tenantsData);

    } catch (e: any) {
      toast.error("Erro ao carregar dados: " + e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const getFilteredTenants = () => {
    return tenants.filter(t => {
      const matchSearch = t.full_name.toLowerCase().includes(search.toLowerCase()) || t.email.toLowerCase().includes(search.toLowerCase());
      if (!matchSearch) return false;

      const isTrial = t.subscriptionStart && (Date.now() - t.subscriptionStart < 10 * 24 * 60 * 60 * 1000);
      const daysSinceAccess = t.last_access ? Math.floor((Date.now() - t.last_access) / (1000 * 60 * 60 * 24)) : 999;

      if (filter === 'active') return t.status === 'active' && !t.isExpired;
      if (filter === 'expired') return t.isExpired;
      if (filter === 'trial') return !!isTrial;
      if (filter === 'inactive') return daysSinceAccess >= 7;
      
      return true;
    });
  };

  const visibleTenants = getFilteredTenants();

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    if (!confirm(`EXCLUIR DEFINITIVAMENTE ${selectedIds.size} usuários selecionados? Esta ação não pode ser desfeita.`)) return;

    setActionLoading(true);
    try {
      const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = await import("../lib/supabase");
      const adminClient = createAdminClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

      const idsArray = Array.from(selectedIds);
      
      // Exclui perfis e usuários auth
      for (const id of idsArray) {
        await adminClient.from("perfis").delete().eq("id", id);
        await adminClient.auth.admin.deleteUser(id);
      }

      toast.success(`${selectedIds.size} usuários excluídos com sucesso!`);
      setSelectedIds(new Set());
      loadData();
    } catch (e: any) {
      toast.error("Erro na exclusão em massa: " + e.message);
    } finally {
      setActionLoading(false);
    }
  };

  const toggleSelect = (id: string) => {
    const newSelected = new Set(selectedIds);
    if (newSelected.has(id)) newSelected.delete(id);
    else newSelected.add(id);
    setSelectedIds(newSelected);
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === visibleTenants.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(visibleTenants.map(t => t.id)));
    }
  };

  const kpiAtivos = tenants.filter(t => t.status === "active" && !t.isExpired).length;
  const kpiVencidos = tenants.filter(t => t.isExpired).length;
  const kpiTrial = tenants.filter(t => t.subscriptionStart && (Date.now() - t.subscriptionStart < 10 * 24 * 60 * 60 * 1000)).length;
  const kpiInativos = tenants.filter(t => {
    const days = t.last_access ? Math.floor((Date.now() - t.last_access) / (1000 * 60 * 60 * 24)) : 999;
    return days >= 7;
  }).length;
  
  const kpiLucroPresumido = tenants
    .filter(t => t.status === "active" && !t.isExpired)
    .reduce((acc, t) => acc + t.valorMensal, 0);

  const handleUpdatePassword = async () => {
    if (!newPassword || newPassword.length < 6) return toast.error("A senha deve ter no mínimo 6 caracteres.");
    setActionLoading(true);
    try {
      const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = await import("../lib/supabase");
      const adminClient = createAdminClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
      const { error } = await adminClient.auth.admin.updateUserById(passwordTenant!.id, { password: newPassword });
      if (error) throw error;
      toast.success("Senha alterada!");
      setPasswordTenant(null);
      setNewPassword("");
    } catch (e: any) {
      toast.error("Erro: " + e.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleUpdateTenant = async () => {
    if (!editNome) return toast.error("Nome obrigatório");
    setActionLoading(true);
    try {
      const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = await import("../lib/supabase");
      const adminClient = createAdminClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
      const expDate = editExpiresAt ? new Date(editExpiresAt + "T12:00:00Z").getTime() : editTenant!.expiresAt;

      const { error } = await adminClient.from("perfis").update({
        full_name: editNome,
        plano: editPlano,
        expiresAt: expDate
      }).eq("id", editTenant!.id);

      if (error) throw error;
      toast.success("Usuário atualizado!");
      setEditTenant(null);
      loadData();
    } catch (e: any) {
      toast.error("Erro: " + e.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleToggleStatus = async (tenant: Tenant) => {
    const newStatus = tenant.status === "blocked" ? "active" : "blocked";
    if (!confirm(`Deseja realmente mudar status de ${tenant.full_name}?`)) return;
    setActionLoading(true);
    try {
      const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = await import("../lib/supabase");
      const adminClient = createAdminClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
      const { error } = await adminClient.from("perfis").update({ status: newStatus }).eq("id", tenant.id);
      if (error) throw error;
      toast.success("Status atualizado!");
      loadData();
    } catch (e: any) {
      toast.error("Erro: " + e.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteTenant = async (tenant: Tenant) => {
    if (!confirm(`EXCLUIR DEFINITIVAMENTE o cliente ${tenant.full_name}?`)) return;
    setActionLoading(true);
    try {
      const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = await import("../lib/supabase");
      const adminClient = createAdminClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
      await adminClient.from("perfis").delete().eq("id", tenant.id);
      const { error: authError } = await adminClient.auth.admin.deleteUser(tenant.id);
      if (authError) throw authError;
      toast.success("Cliente excluído!");
      loadData();
    } catch (e: any) {
      toast.error("Erro: " + e.message);
    } finally {
      setActionLoading(false);
    }
  };

  const reparoCompleto = async () => {
    setActionLoading(true);
    try {
       const { SUPABASE_URL, SUPABASE_PAT } = await import("../lib/supabase");
       const { runAutoMigration } = await import("../lib/migrator");
       await runAutoMigration(SUPABASE_URL, SUPABASE_PAT);
       toast.success("Banco de dados sincronizado!");
       loadData();
    } catch (e: any) {
       toast.error("Erro no reparo: " + e.message);
    } finally {
       setActionLoading(false);
    }
  };

  return (
    <div className="space-y-6 pb-20">
      <PageHeader 
        title="Gestão de Assinaturas" 
        description={`Controle total dos ${totalProfiles || 0} usuários e faturamento do sistema.`} 
        actions={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={reparoCompleto} disabled={actionLoading}>
              <ShieldAlert className="h-4 w-4 mr-2" /> Sincronizar DB
            </Button>
            <Button variant="outline" size="sm" onClick={loadData} disabled={loading}>
              <RefreshCw className={cn("h-4 w-4 mr-2", loading && "animate-spin")} /> Atualizar
            </Button>
          </div>
        }
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Card className="p-4 border-none shadow-sm bg-card">
          <div className="flex items-center gap-3 mb-2">
             <div className="p-2 bg-primary/10 rounded-lg text-primary"><CheckCircle2 className="h-4 w-4" /></div>
             <span className="text-[10px] font-black uppercase text-muted-foreground">Ativas</span>
          </div>
          <p className="text-2xl font-black">{loading ? "..." : kpiAtivos}</p>
        </Card>
        
        <Card className="p-4 border-none shadow-sm bg-card">
          <div className="flex items-center gap-3 mb-2">
             <div className="p-2 bg-destructive/10 rounded-lg text-destructive"><AlertTriangle className="h-4 w-4" /></div>
             <span className="text-[10px] font-black uppercase text-muted-foreground">Vencidas</span>
          </div>
          <p className="text-2xl font-black">{loading ? "..." : kpiVencidos}</p>
        </Card>

        <Card className="p-4 border-none shadow-sm bg-card">
          <div className="flex items-center gap-3 mb-2">
             <div className="p-2 bg-blue-500/10 rounded-lg text-blue-600"><Clock className="h-4 w-4" /></div>
             <span className="text-[10px] font-black uppercase text-muted-foreground">Teste</span>
          </div>
          <p className="text-2xl font-black">{loading ? "..." : kpiTrial}</p>
        </Card>

        <Card className="p-4 border-none shadow-sm bg-card">
          <div className="flex items-center gap-3 mb-2">
             <div className="p-2 bg-orange-500/10 rounded-lg text-orange-600"><Activity className="h-4 w-4" /></div>
             <span className="text-[10px] font-black uppercase text-muted-foreground">Inativas</span>
          </div>
          <p className="text-2xl font-black">{loading ? "..." : kpiInativos}</p>
        </Card>

        <Card className="p-4 border-none shadow-sm bg-green-50">
          <div className="flex items-center gap-3 mb-2">
             <div className="p-2 bg-green-500/20 rounded-lg text-green-700"><TrendingUp className="h-4 w-4" /></div>
             <span className="text-[10px] font-black uppercase text-green-700/70">Receita Estimada</span>
          </div>
          <p className="text-xl font-black text-green-700">{loading ? "..." : brl(kpiLucroPresumido)}</p>
        </Card>
      </div>

      <Card className="p-4 border-none shadow-xl bg-card">
        {/* Filters and Actions */}
        <div className="flex flex-col md:flex-row gap-4 mb-6 items-center justify-between">
          <div className="flex flex-1 w-full gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Buscar por nome ou e-mail..." 
                className="pl-10 h-10 rounded-xl"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="h-10 rounded-xl px-4 gap-2">
                  <Filter className="h-4 w-4" />
                  <span className="hidden md:inline">Filtrar: {filter === 'all' ? 'Todos' : filter === 'active' ? 'Ativos' : filter === 'expired' ? 'Vencidos' : filter === 'trial' ? 'Teste' : 'Inativos'}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                 <DropdownMenuItem onClick={() => setFilter('all')}>Todos</DropdownMenuItem>
                 <DropdownMenuItem onClick={() => setFilter('active')}>Apenas Ativos</DropdownMenuItem>
                 <DropdownMenuItem onClick={() => setFilter('expired')}>Apenas Vencidos</DropdownMenuItem>
                 <DropdownMenuItem onClick={() => setFilter('trial')}>Em Período de Teste</DropdownMenuItem>
                 <DropdownMenuItem onClick={() => setFilter('inactive')}>Inativos (7+ dias)</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto">
            {selectedIds.size > 0 && (
              <Button 
                variant="destructive" 
                className="h-10 rounded-xl gap-2 animate-in fade-in zoom-in"
                onClick={handleBulkDelete}
                disabled={actionLoading}
              >
                <Trash2 className="h-4 w-4" />
                Excluir Selecionados ({selectedIds.size})
              </Button>
            )}
            <p className="text-xs text-muted-foreground font-medium hidden md:block">
              Exibindo {visibleTenants.length} de {tenants.length} usuários
            </p>
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
            <Loader2 className="h-10 w-10 animate-spin mb-4 text-primary" />
            <p className="font-bold">Carregando inteligência de gestão...</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead className="bg-muted/50 text-[10px] uppercase text-muted-foreground font-black tracking-widest border-b border-border">
                <tr>
                  <th className="px-4 py-4 w-10 text-center">
                    <Checkbox checked={selectedIds.size === visibleTenants.length && visibleTenants.length > 0} onCheckedChange={toggleSelectAll} />
                  </th>
                  <th className="px-4 py-4">Usuário</th>
                  <th className="px-4 py-4">Plano</th>
                  <th className="px-4 py-4">Faturamento</th>
                  <th className="px-4 py-4">Atividade</th>
                  <th className="px-4 py-4">Status</th>
                  <th className="px-4 py-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {visibleTenants.map(t => {
                  const daysSinceAccess = t.last_access ? Math.floor((Date.now() - t.last_access) / (1000 * 60 * 60 * 24)) : null;
                  const isTrial = t.subscriptionStart && (Date.now() - t.subscriptionStart < 10 * 24 * 60 * 60 * 1000);
                  
                  return (
                    <tr key={t.id} className={cn("hover:bg-muted/30 transition-colors group", selectedIds.has(t.id) && "bg-primary/5")}>
                      <td className="px-4 py-4 text-center">
                        <Checkbox checked={selectedIds.has(t.id)} onCheckedChange={() => toggleSelect(t.id)} />
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-3">
                          <div className={cn(
                            "h-10 w-10 rounded-full flex items-center justify-center font-black text-xs transition-transform group-hover:scale-110",
                            t.isExpired ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary"
                          )}>
                            {t.full_name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-bold text-foreground leading-tight">{t.full_name}</p>
                            <p className="text-[11px] text-muted-foreground">{t.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex flex-col gap-1">
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 bg-secondary rounded-md border border-border w-fit">
                            {t.plano}
                          </span>
                          {isTrial && <span className="text-[9px] font-black uppercase text-blue-600 flex items-center gap-1"><Clock className="h-3 w-3" /> Em Teste</span>}
                        </div>
                      </td>
                      <td className="px-4 py-4 font-bold text-foreground">{brl(t.valorMensal)}</td>
                      <td className="px-4 py-4">
                        <div className="flex flex-col">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                            <Activity className={cn("h-3 w-3", (daysSinceAccess === null || daysSinceAccess > 7) ? "text-destructive" : "text-success")} />
                            {daysSinceAccess === null ? "Nunca acessou" : daysSinceAccess === 0 ? "Ativo hoje" : `${daysSinceAccess} dias atrás`}
                          </div>
                          <p className="text-[10px] text-muted-foreground mt-0.5">Vence: {t.expiresAt ? dateBR(t.expiresAt) : 'Sem data'}</p>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex flex-col gap-1.5">
                          {t.status === "blocked" ? (
                            <span className="flex items-center gap-1.5 text-[10px] font-black uppercase text-destructive bg-destructive/10 px-2.5 py-1 rounded-full w-fit">
                              <Lock className="h-3 w-3" /> Bloqueado
                            </span>
                          ) : t.isExpired ? (
                            <span className="flex items-center gap-1.5 text-[10px] font-black uppercase text-orange-600 bg-orange-500/10 px-2.5 py-1 rounded-full w-fit">
                              <AlertTriangle className="h-3 w-3" /> Expirado
                            </span>
                          ) : (
                            <span className="flex items-center gap-1.5 text-[10px] font-black uppercase text-success bg-success/10 px-2.5 py-1 rounded-full w-fit">
                              <CheckCircle2 className="h-3 w-3" /> Ativo
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-4 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8 rounded-full hover:bg-primary/10 transition-colors"><MoreVertical className="h-4 w-4 text-muted-foreground" /></Button></DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-52 rounded-xl p-2 shadow-xl border-primary/10">
                            <DropdownMenuItem className="rounded-lg gap-3" onClick={() => setEditTenant(t)}><Edit className="h-4 w-4 text-primary" /> Editar Perfil</DropdownMenuItem>
                            <DropdownMenuItem className="rounded-lg gap-3" onClick={() => setPasswordTenant(t)}><KeyRound className="h-4 w-4 text-primary" /> Redefinir Senha</DropdownMenuItem>
                            <DropdownMenuItem className="rounded-lg gap-3" onClick={() => handleToggleStatus(t)}>
                              {t.status === "blocked" ? <><Unlock className="h-4 w-4 text-success" /> <span className="text-success font-bold">Desbloquear</span></> : <><Lock className="h-4 w-4 text-orange-500" /> <span className="text-orange-500 font-bold">Bloquear Acesso</span></>}
                            </DropdownMenuItem>
                            <div className="my-1 border-t border-border" />
                            <DropdownMenuItem onClick={() => handleDeleteTenant(t)} className="rounded-lg gap-3 text-destructive focus:text-destructive focus:bg-destructive/10"><Trash2 className="h-4 w-4" /> Excluir Cliente</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  );
                })}
                {visibleTenants.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-20 text-center">
                       <div className="flex flex-col items-center gap-2 opacity-30">
                          <Search className="h-12 w-12" />
                          <p className="font-bold uppercase tracking-widest text-xs">Nenhum resultado encontrado</p>
                       </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Modals remain same but with minor UI touch ups */}
      <Dialog open={!!editTenant} onOpenChange={(o) => !o && setEditTenant(null)}>
        <DialogContent className="sm:max-w-md rounded-3xl border-none shadow-2xl">
          <DialogHeader><DialogTitle className="text-xl font-black">Editar Cliente</DialogTitle></DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2"><Label className="text-[10px] font-black uppercase text-muted-foreground">Nome Completo</Label><Input className="h-12 rounded-xl" value={editNome} onChange={e => setEditNome(e.target.value)} /></div>
            <div className="space-y-2"><Label className="text-[10px] font-black uppercase text-muted-foreground">Plano</Label><select className="w-full h-12 rounded-xl border border-input bg-background px-4 py-2 text-sm focus:ring-2 focus:ring-primary/20 outline-none" value={editPlano} onChange={e => setEditPlano(e.target.value)}><option value="basico">Básico</option><option value="intermediario">Intermediário</option><option value="empresarial">Empresarial</option></select></div>
            <div className="space-y-2">
              <Label className="text-[10px] font-black uppercase text-muted-foreground flex items-center justify-between">
                <span>Vencimento</span>
                <Calendar className="h-3 w-3" />
              </Label>
              <Input type="date" className="h-12 rounded-xl" value={editExpiresAt} onChange={e => setEditExpiresAt(e.target.value)} />
            </div>
          </div>
          <DialogFooter className="gap-2"><Button variant="ghost" className="rounded-xl" onClick={() => setEditTenant(null)}>Cancelar</Button><Button className="rounded-xl h-11 px-8 font-bold" onClick={handleUpdateTenant} disabled={actionLoading}>{actionLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Salvar</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!passwordTenant} onOpenChange={(o) => !o && setPasswordTenant(null)}>
        <DialogContent className="sm:max-w-md rounded-3xl border-none shadow-2xl">
          <DialogHeader><DialogTitle className="text-xl font-black">Nova Senha</DialogTitle></DialogHeader>
          <div className="space-y-4 py-4">
            <div className="p-4 bg-orange-50 border border-orange-200 rounded-2xl flex items-start gap-3"><ShieldAlert className="h-5 w-5 text-orange-600 shrink-0 mt-0.5" /><p className="text-xs text-orange-700 leading-relaxed font-medium">Você está alterando a senha de <strong>{passwordTenant?.full_name}</strong>. Certifique-se de avisar o cliente após a troca.</p></div>
            <div className="space-y-2"><Label className="text-[10px] font-black uppercase text-muted-foreground">Senha Provisória</Label><Input type="text" className="h-12 rounded-xl" placeholder="Mínimo 6 caracteres" value={newPassword} onChange={e => setNewPassword(e.target.value)} /></div>
          </div>
          <DialogFooter className="gap-2"><Button variant="ghost" className="rounded-xl" onClick={() => setPasswordTenant(null)}>Voltar</Button><Button onClick={handleUpdatePassword} disabled={actionLoading} variant="default" className="bg-orange-600 hover:bg-orange-700 rounded-xl h-11 px-8 font-bold">{actionLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Confirmar Troca</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
