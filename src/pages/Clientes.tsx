import { useState, useEffect } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, Cliente } from "@/lib/db";
import { trackDeletion } from "@/lib/sync";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { 
  Plus, 
  Users, 
  Trash2, 
  Search, 
  MapPin, 
  Mail, 
  Phone, 
  CreditCard, 
  Building2, 
  User,
  MoreVertical,
  Edit2,
  TrendingUp
} from "lucide-react";
import { toast } from "sonner";
import { maskPhone, maskCPF, maskCNPJ, maskCEP } from "@/lib/format";
import HelpTooltip from "@/components/HelpTooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import ClientePerfil from "@/components/ClientePerfil";
import { Textarea } from "@/components/ui/textarea";

const formatDocument = (doc: string, tipo: string) => {
  if (!doc) return "";
  const num = doc.replace(/\D/g, "");
  if (tipo === "PF" && num.length === 11) {
    return num.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  } else if (tipo === "PJ" && num.length === 14) {
    return num.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
  }
  return doc;
};

const formatPhone = (phone: string) => maskPhone(phone);

export default function Clientes() {
  const clientes = useLiveQuery(() => db.clientes.toArray(), []);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  // Form states
  const [nome, setNome] = useState("");
  const [tipo, setTipo] = useState<"direto" | "revenda">("direto");
  const [tipoPessoa, setTipoPessoa] = useState<"PF" | "PJ">("PF");
  const [documento, setDocumento] = useState("");
  const [razaoSocial, setRazaoSocial] = useState("");
  const [email, setEmail] = useState("");
  const [telefone, setTelefone] = useState("");
  const [endereco, setEndereco] = useState("");
  const [rua, setRua] = useState("");
  const [numero, setNumero] = useState("");
  const [bairro, setBairro] = useState("");
  const [cidade, setCidade] = useState("");
  const [estado, setEstado] = useState("");
  const [cep, setCep] = useState("");
  const [pontoReferencia, setPontoReferencia] = useState("");
  const [isFetchingCnpj, setIsFetchingCnpj] = useState(false);
  const [isFetchingCep, setIsFetchingCep] = useState(false);

  // Novos campos CRM
  const [preferencias, setPreferencias] = useState("");
  const [dataNascimento, setDataNascimento] = useState("");
  const [selectedCliente, setSelectedCliente] = useState<Cliente | null>(null);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  useEffect(() => {
    const fetchCnpj = async () => {
      if (tipoPessoa !== "PJ") return;
      const cnpj = documento.replace(/\D/g, "");
      if (cnpj.length === 14) {
        setIsFetchingCnpj(true);
        try {
          const res = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`);
          if (res.ok) {
            const data = await res.json();
            if (data.razao_social) setRazaoSocial(data.razao_social);
            if (data.nome_fantasia) setNome(data.nome_fantasia);
            else if (data.razao_social && !nome) setNome(data.razao_social);
            
            // Opcional: preencher telefone e endereço se existirem
            if (data.ddd_telefone_1) setTelefone(data.ddd_telefone_1);
            if (data.logradouro) {
              const num = data.numero ? `, ${data.numero}` : "";
              setEndereco(`${data.logradouro}${num} - ${data.bairro}, ${data.municipio} - ${data.uf}`);
            }
            toast.success("Dados do CNPJ preenchidos automaticamente");
          } else {
            toast.error("CNPJ não encontrado");
          }
        } catch (error) {
          toast.error("Erro ao buscar CNPJ");
        } finally {
          setIsFetchingCnpj(false);
        }
      }
    };
    
    // Pequeno delay para evitar múltiplas chamadas enquanto digita rápido ou cola
    const timeout = setTimeout(fetchCnpj, 500);
    return () => clearTimeout(timeout);
  }, [documento, tipoPessoa]);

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
            } else {
              toast.error("CEP não encontrado");
            }
          }
        } catch (error) {
          toast.error("Erro ao buscar CEP");
        } finally {
          setIsFetchingCep(false);
        }
      }
    };

    fetchCep();
  }, [cep]);

  const filtered = clientes?.filter(c => 
    c.nome.toLowerCase().includes(search.toLowerCase()) ||
    c.documento?.includes(search) ||
    c.razaoSocial?.toLowerCase().includes(search.toLowerCase())
  );

  const openNew = () => {
    setEditingId(null);
    setNome(""); setTipo("direto"); setTipoPessoa("PF"); setDocumento("");
    setRazaoSocial(""); setEmail(""); setTelefone(""); setEndereco("");
    setRua(""); setNumero(""); setBairro(""); setCidade(""); setEstado(""); setCep(""); setPontoReferencia("");
    setPreferencias(""); setDataNascimento("");
    setOpen(true);
  };

  const openEdit = (c: Cliente) => {
    setEditingId(c.id!);
    setNome(c.nome);
    setTipo(c.tipo);
    setTipoPessoa(c.tipoPessoa || "PF");
    setDocumento(c.documento || "");
    setRazaoSocial(c.razaoSocial || "");
    setEmail(c.email || "");
    setTelefone(c.telefone || "");
    setEndereco(c.endereco || "");
    setRua(c.rua || "");
    setNumero(c.numero || "");
    setBairro(c.bairro || "");
    setCidade(c.cidade || "");
    setEstado(c.estado || "");
    setCep(c.cep || "");
    setPontoReferencia(c.pontoReferencia || "");
    setPreferencias(c.preferencias || "");
    setDataNascimento(c.dataNascimento ? new Date(c.dataNascimento).toISOString().split('T')[0] : "");
    setOpen(true);
  };

  const salvar = async () => {
    if (!nome.trim()) return toast.error("Informe o nome");
    
    const data: Omit<Cliente, "id"> = {
      nome,
      tipo,
      tipoPessoa,
      documento: documento || undefined,
      razaoSocial: tipoPessoa === "PJ" ? razaoSocial || undefined : undefined,
      email: email || undefined,
      telefone: telefone || undefined,
      endereco: endereco || undefined,
      rua: rua || undefined,
      numero: numero || undefined,
      bairro: bairro || undefined,
      cidade: cidade || undefined,
      estado: estado || undefined,
      cep: cep || undefined,
      pontoReferencia: pontoReferencia || undefined,
      preferencias: preferencias || undefined,
      dataNascimento: dataNascimento ? new Date(dataNascimento).getTime() : undefined,
    };

    if (editingId) {
      await db.clientes.update(editingId, data);
      toast.success("Cliente atualizado");
    } else {
      await db.clientes.add(data);
      toast.success("Cliente cadastrado");
    }

    setOpen(false);
  };

  const excluir = async (id: number) => {
    if (!confirm("Excluir cliente?")) return;
    await trackDeletion("clientes", id);
    await db.clientes.delete(id);
    toast.success("Cliente removido");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clientes"
        description="Gestão de clientes físicos e jurídicos, diretos ou revendedores"
        tutorialId="clientes"
        actions={
          <Button onClick={openNew} className="shadow-lg shadow-primary/20">
            <Plus className="h-4 w-4 mr-2" /> Novo Cliente
          </Button>
        }
      />

      <div className="relative group max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground transition-colors group-focus-within:text-primary" />
        <Input
          placeholder="Buscar por nome, documento ou razão social..."
          className="pl-10 bg-card border-none ring-1 ring-border focus-visible:ring-2 focus-visible:ring-primary h-11"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {filtered?.length === 0 ? (
        <Card className="card-surface p-12 text-center border-dashed">
          <div className="h-16 w-16 bg-muted/30 rounded-full flex items-center justify-center mx-auto mb-4">
            <Users className="h-8 w-8 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-semibold mb-1">Nenhum cliente</h3>
          <p className="text-muted-foreground max-w-xs mx-auto mb-6">
            Você ainda não cadastrou nenhum cliente no sistema.
          </p>
          <Button variant="outline" onClick={openNew}>Cadastrar Primeiro Cliente</Button>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered?.map((c) => (
            <Card key={c.id} className="card-surface p-5 hover:border-primary/30 transition-all duration-300 relative group">
              <div className="absolute top-4 right-4">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button size="icon" variant="ghost" className="h-8 w-8">
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => openEdit(c)}>
                      <Edit2 className="h-4 w-4 mr-2" /> Editar
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => { setSelectedCliente(c); setIsProfileOpen(true); }}>
                      <TrendingUp className="h-4 w-4 mr-2" /> Ver Perfil CRM
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => excluir(c.id!)} className="text-destructive focus:text-destructive">
                      <Trash2 className="h-4 w-4 mr-2" /> Excluir
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              <div className="flex items-start gap-4 mb-4 pr-10">
                <div className={`p-2.5 rounded-xl shrink-0 ${c.tipoPessoa === "PJ" ? "bg-accent-soft text-accent" : "bg-primary-soft text-primary"}`}>
                  {c.tipoPessoa === "PJ" ? <Building2 className="h-5 w-5" /> : <User className="h-5 w-5" />}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-bold leading-tight mb-1 group-hover:text-primary transition-colors truncate">{c.nome}</h3>
                  <div className="flex gap-2 flex-wrap">
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider ${
                      c.tipo === "direto" ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" : "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                    }`}>
                      {c.tipo}
                    </span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider bg-secondary text-muted-foreground">
                      {c.tipoPessoa || "PF"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-2 text-sm text-muted-foreground">
                {c.documento && (
                  <div className="flex items-center gap-2">
                    <CreditCard className="h-3.5 w-3.5" />
                    <span className="tabular-nums">{formatDocument(c.documento, c.tipoPessoa || "PF")}</span>
                  </div>
                )}
                {c.telefone && (
                  <div className="flex items-center gap-2">
                    <Phone className="h-3.5 w-3.5" />
                    <span>{formatPhone(c.telefone)}</span>
                  </div>
                )}
                {c.email && (
                  <div className="flex items-center gap-2">
                    <Mail className="h-3.5 w-3.5" />
                    <span className="truncate">{c.email}</span>
                  </div>
                )}
                {(c.endereco || c.rua) && (
                  <div className="flex items-start gap-2">
                    <MapPin className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                    <span className="line-clamp-2 text-xs">
                      {c.rua ? `${c.rua}${c.numero ? `, ${c.numero}` : ""} - ${c.bairro}, ${c.cidade}/${c.estado}` : c.endereco}
                    </span>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <ClientePerfil 
        cliente={selectedCliente} 
        isOpen={isProfileOpen} 
        onClose={() => setIsProfileOpen(false)} 
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{editingId ? "Editar Cliente" : "Novo Cliente"}</DialogTitle>
          </DialogHeader>
          
          <div className="grid gap-6 py-4">
            <Tabs value={tipoPessoa} onValueChange={(v) => setTipoPessoa(v as any)} className="w-full">
              <TabsList className="flex flex-row flex-nowrap overflow-x-auto w-full md:grid md:grid-cols-2 bg-muted/50 p-1 h-auto min-h-12 rounded-xl">
                <TabsTrigger value="PF" className="rounded-lg">Pessoa Física</TabsTrigger>
                <TabsTrigger value="PJ" className="rounded-lg">Pessoa Jurídica</TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="grid gap-2 col-span-2 sm:col-span-1">
                <Label htmlFor="nome">{tipoPessoa === "PF" ? "Nome Completo" : "Nome Fantasia"}</Label>
                <Input id="nome" value={nome} onChange={(e) => setNome(e.target.value)} />
              </div>
              <div className="grid gap-2 col-span-2 sm:col-span-1">
                <Label htmlFor="tipo" className="flex items-center gap-1">Tipo de Cliente <HelpTooltip content="Diferencie entre consumidores finais e revendedores para aplicar preços distintos no futuro." /></Label>
                <Select value={tipo} onValueChange={(v) => setTipo(v as any)}>
                  <SelectTrigger id="tipo"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="direto">Cliente Final</SelectItem>
                    <SelectItem value="revenda">Revenda</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="grid gap-2 col-span-2 sm:col-span-1">
                <Label htmlFor="documento">
                  {tipoPessoa === "PF" ? "CPF (Opcional)" : "CNPJ (Opcional)"}
                  {isFetchingCnpj && <span className="ml-2 text-xs text-primary animate-pulse">Buscando...</span>}
                </Label>
                <Input id="documento" placeholder={tipoPessoa === "PF" ? "000.000.000-00" : "00.000.000/0000-00"} value={documento} onChange={(e) => setDocumento(tipoPessoa === "PF" ? maskCPF(e.target.value) : maskCNPJ(e.target.value))} disabled={isFetchingCnpj} />
              </div>
              {tipoPessoa === "PJ" && (
                <div className="grid gap-2 col-span-2 sm:col-span-1">
                  <Label htmlFor="razao">Razão Social</Label>
                  <Input id="razao" value={razaoSocial} onChange={(e) => setRazaoSocial(e.target.value)} />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="tel">Telefone / WhatsApp</Label>
                <Input id="tel" value={telefone} onChange={(e) => setTelefone(maskPhone(e.target.value))} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-primary/5 p-4 rounded-xl border border-primary/10">
               <div className="grid gap-2 col-span-2 sm:col-span-1">
                 <Label htmlFor="nasc" className="text-primary font-bold">Data de Nascimento</Label>
                 <Input id="nasc" type="date" value={dataNascimento} onChange={(e) => setDataNascimento(e.target.value)} />
               </div>
               <div className="grid gap-2 col-span-2">
                                   <Label htmlFor="pref" className="text-primary font-bold flex items-center gap-1">Preferências / Notas CRM <HelpTooltip content="Anote informações importantes para o atendimento personalizado e fidelização." /></Label>
                 <Textarea 
                   id="pref" 
                   placeholder="Ex: Alérgico a glúten, prefere entregas após as 14h, compra muito pão de queijo..." 
                   value={preferencias} 
                   onChange={(e) => setPreferencias(e.target.value)}
                   className="resize-none h-20"
                 />
               </div>
            </div>

            <div className="bg-muted/30 p-4 rounded-xl border border-border/50 space-y-4">
              <h4 className="text-sm font-semibold flex items-center gap-2">
                <MapPin className="h-4 w-4 text-primary" /> Endereço de Entrega
              </h4>
              
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="cep">
                    CEP
                    {isFetchingCep && <span className="ml-2 text-xs text-primary animate-pulse">Buscando...</span>}
                  </Label>
                  <Input id="cep" placeholder="00000-000" value={cep} onChange={(e) => setCep(maskCEP(e.target.value))} />
                </div>
                <div className="grid gap-2 sm:col-span-2">
                  <Label htmlFor="rua">Logradouro (Rua)</Label>
                  <Input id="rua" value={rua} onChange={(e) => setRua(e.target.value)} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="numero">Número</Label>
                  <Input id="numero" value={numero} onChange={(e) => setNumero(e.target.value)} />
                </div>
                <div className="grid gap-2 sm:col-span-2">
                  <Label htmlFor="bairro">Bairro</Label>
                  <Input id="bairro" value={bairro} onChange={(e) => setBairro(e.target.value)} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="grid gap-2 sm:col-span-2">
                  <Label htmlFor="cidade">Cidade</Label>
                  <Input id="cidade" value={cidade} onChange={(e) => setCidade(e.target.value)} />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="estado">Estado (UF)</Label>
                  <Input id="estado" placeholder="EX: SP" maxLength={2} value={estado} onChange={(e) => setEstado(e.target.value.toUpperCase())} />
                </div>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="ponto">Ponto de Referência</Label>
                <Input id="ponto" value={pontoReferencia} onChange={(e) => setPontoReferencia(e.target.value)} />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="end" className="text-xs text-muted-foreground italic">Observações Adicionais / Endereço Manual</Label>
                <Input id="end" value={endereco} onChange={(e) => setEndereco(e.target.value)} className="h-9 text-xs" />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={salvar}>Salvar Cliente</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
