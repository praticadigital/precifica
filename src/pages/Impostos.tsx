import { useState, useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, NotaFiscal } from "@/lib/db";
import { trackDeletion } from "@/lib/sync";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { FileText, Plus, Trash2, TrendingDown, TrendingUp, DollarSign, Upload, Image as ImageIcon, FileArchive, ScanLine } from "lucide-react";
import * as pdfjsLib from "pdfjs-dist";
import Tesseract from "tesseract.js";
import { brl, dateBR, num } from "@/lib/format";
import { toast } from "sonner";
import { 
  startOfMonth, 
  endOfMonth, 
  startOfYear, 
  endOfYear,
  eachMonthOfInterval,
  isSameMonth
} from "date-fns";
import { ptBR } from "date-fns/locale";
import HelpTooltip from "@/components/HelpTooltip";

export default function Impostos() {
  const notas = useLiveQuery(() => db.notasfiscais.toArray(), []);
  const vendas = useLiveQuery(() => db.vendas.toArray(), []);

  const [openNF, setOpenNF] = useState(false);
  const [dataEmissao, setDataEmissao] = useState("");
  const [numeroNF, setNumeroNF] = useState("");
  const [nomeEmissor, setNomeEmissor] = useState("");
  const [cnpjEmissor, setCnpjEmissor] = useState("");
  const [valorTotal, setValorTotal] = useState("");
  const [descricao, setDescricao] = useState("");

  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<string>(String(new Date().getMonth()));

  const years = useMemo(() => {
    const current = new Date().getFullYear();
    return [current, current - 1, current - 2];
  }, []);

  const months = [
    { value: "0", label: "Janeiro" }, { value: "1", label: "Fevereiro" },
    { value: "2", label: "Março" }, { value: "3", label: "Abril" },
    { value: "4", label: "Maio" }, { value: "5", label: "Junho" },
    { value: "6", label: "Julho" }, { value: "7", label: "Agosto" },
    { value: "8", label: "Setembro" }, { value: "9", label: "Outubro" },
    { value: "10", label: "Novembro" }, { value: "11", label: "Dezembro" },
  ];

  const handleXmlUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const xmlStr = e.target?.result as string;
        
        const dhEmiMatch = xmlStr.match(/<dhEmi>(.*?)<\/dhEmi>/);
        const vNFMatch = xmlStr.match(/<vNF>(.*?)<\/vNF>/);
        const nNFMatch = xmlStr.match(/<nNF>(.*?)<\/nNF>/);
        const emitMatch = xmlStr.match(/<emit>([\s\S]*?)<\/emit>/);
        
        let CNPJ = "", xNome = "";
        if (emitMatch) {
            CNPJ = emitMatch[1].match(/<CNPJ>(.*?)<\/CNPJ>/)?.[1] || "";
            xNome = emitMatch[1].match(/<xNome>(.*?)<\/xNome>/)?.[1] || "";
        }
        
        const prodMatches = [...xmlStr.matchAll(/<xProd>(.*?)<\/xProd>/g)];
        const itemNames = prodMatches.map(m => m[1]);

        if (dhEmiMatch) {
            const dataOnly = dhEmiMatch[1].split('T')[0];
            setDataEmissao(dataOnly);
        }
        if (vNFMatch) setValorTotal(parseFloat(vNFMatch[1]).toFixed(2).replace('.', ','));
        if (nNFMatch) setNumeroNF(nNFMatch[1]);
        if (CNPJ) setCnpjEmissor(CNPJ.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5"));
        if (xNome) setNomeEmissor(xNome);
        
        if (itemNames.length > 0) {
            const desc = itemNames.join(', ');
            setDescricao(desc.length > 150 ? desc.substring(0, 150) + "..." : desc);
        }

        toast.success("Dados da nota importados do XML com sucesso!");
      } catch (err) {
        toast.error("Erro ao processar arquivo XML.");
      }
      
      event.target.value = '';
    };
    reader.readAsText(file);
  };

  const handlePdfUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    
    const toastId = toast.loading("Extraindo texto do PDF...");
    try {
        const arrayBuffer = await file.arrayBuffer();
        pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
        const pdf = await pdfjsLib.getDocument(arrayBuffer).promise;
        let fullText = "";
        for (let i = 1; i <= pdf.numPages; i++) {
           const page = await pdf.getPage(i);
           const content = await page.getTextContent();
           fullText += content.items.map((item: any) => item.str).join(" ") + " ";
        }
        
        const regexCNPJ = /\b\d{2}\.\d{3}\.\d{3}\/\d{4}\-\d{2}\b/g;
        const cnps = fullText.match(regexCNPJ) || [];
        
        const regexValor = /(?:VALOR TOTAL|TOTAL|R\$|TOTAL R\$)\s*[:]?\s*(\d{1,3}(?:\.\d{3})*,\d{2})/i;
        const valorMatch = fullText.match(regexValor);
        
        const regexData = /\b(\d{2}\/\d{2}\/\d{4})\b/g;
        const datas = fullText.match(regexData) || [];

        if (datas.length > 0) {
            const parts = datas[0].split("/");
            setDataEmissao(`${parts[2]}-${parts[1]}-${parts[0]}`);
        }
        if (valorMatch) setValorTotal(valorMatch[1]);
        if (cnps.length > 0) setCnpjEmissor(cnps[0]);
        
        setDescricao("Itens lidos a partir do PDF.");
        
        toast.success("PDF importado com sucesso!", { id: toastId });
    } catch(err) {
        console.error(err);
        toast.error("Erro ao ler o documento PDF.", { id: toastId });
    }
    event.target.value = '';
  };

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    
    const toastId = toast.loading("Acelerando IA para escanear a imagem do cupom... (Pode levar alguns segundos)");
    try {
        const result = await Tesseract.recognize(file, 'por');
        const text = result.data.text;
        
        // Remove quebras de linha sujas
        const cleanText = text.replace(/\n/g, ' ');

        const regexCNPJFormatado = /\b\d{2}\.\d{3}\.\d{3}\/\d{4}\-\d{2}\b/g;
        const regexCNPJSujo = /\b\d{14}\b/g;
        
        const cnpsFormatados = cleanText.match(regexCNPJFormatado) || [];
        const cnpsSujos = cleanText.match(regexCNPJSujo) || [];
        
        const regexValor = /(?:TOTAL|VALOR|R\$)\s*[:=]?\s*(\d{1,3}(?:\.\d{3})*,\d{2})/i;
        const valorMatch = cleanText.match(regexValor);
        
        const regexData = /\b(\d{2}\/\d{2}\/\d{4})\b/g;
        const datas = cleanText.match(regexData) || [];

        if (datas.length > 0) {
            const parts = datas[0].split("/");
            setDataEmissao(`${parts[2]}-${parts[1]}-${parts[0]}`);
        }
        if (valorMatch) setValorTotal(valorMatch[1]);
        
        let foundCnpj = cnpsFormatados[0] || cnpsSujos[0] || "";
        if (foundCnpj && !foundCnpj.includes(".")) {
             foundCnpj = foundCnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
        }
        if (foundCnpj) setCnpjEmissor(foundCnpj);
        
        setDescricao("Cupom escaneado via IA. (Verifique as informações lidas da imagem).");
        
        toast.success("Foto do Cupom decifrada pela IA!", { id: toastId });
    } catch(err) {
        console.error(err);
        toast.error("Erro ao rodar processamento visual.", { id: toastId });
    }
    event.target.value = '';
  };

  const salvarNovaNF = async () => {
    const pValor = parseFloat(valorTotal.replace(",", "."));
    if (!dataEmissao || !pValor) {
      return toast.error("Data de emissão e valor total são obrigatórios.");
    }
    
    // Convert YYYY-MM-DD input date or any valid date string to timestamp
    let tsData = Date.now();
    if (dataEmissao) {
       const [ano, mes, dia] = dataEmissao.split("-").map(Number);
       if (ano && mes && dia) {
         tsData = new Date(ano, mes - 1, dia, 12, 0, 0).getTime();
       }
    }

    try {
      await db.notasfiscais.add({
        dataEmissao: tsData,
        numeroNF: numeroNF || undefined,
        nomeEmissor: nomeEmissor || undefined,
        cnpjEmissor: cnpjEmissor || undefined,
        descricao: descricao || undefined,
        valorTotal: pValor,
        synced: 0
      });

      toast.success("Nota Fiscal registrada com sucesso!");
      setOpenNF(false);
      setDataEmissao("");
      setNumeroNF("");
      setNomeEmissor("");
      setCnpjEmissor("");
      setValorTotal("");
      setDescricao("");
    } catch (error) {
      toast.error("Erro ao salvar Nota Fiscal.");
    }
  };

  const apagarNF = async (id: number) => {
    if (confirm("Deseja realmente apagar esta Nota Fiscal?")) {
      await trackDeletion("notasfiscais", id);
      await db.notasfiscais.delete(id);
      toast.success("Nota Fiscal apagada.");
    }
  };

  const getResumo = (inicio: number, fim: number) => {
    const faturamentoBruto = (vendas || [])
      .filter((v) => v.data >= inicio && v.data <= fim)
      .reduce((acc, val) => acc + (val.total || 0), 0);

    const custoNFs = (notas || [])
      .filter((n) => n.dataEmissao >= inicio && n.dataEmissao <= fim)
      .reduce((acc, val) => acc + (val.valorTotal || 0), 0);

    const lucroLiquidofiscal = faturamentoBruto - custoNFs;

    return {
      faturamentoBruto,
      custoNFs,
      lucroLiquidofiscal
    };
  };

  // Mensal calculations
  const monthStart = startOfMonth(new Date(selectedYear, parseInt(selectedMonth), 1)).getTime();
  const monthEnd = endOfMonth(new Date(selectedYear, parseInt(selectedMonth), 1)).getTime();
  const resumoMensal = getResumo(monthStart, monthEnd);

  // Anual calculations
  const yearStart = startOfYear(new Date(selectedYear, 0, 1)).getTime();
  const yearEnd = endOfYear(new Date(selectedYear, 0, 1)).getTime();
  const resumoAnual = getResumo(yearStart, yearEnd);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Impostos & NFs"
        description="Controle suas despesas através de Notas Fiscais para abatimento e cálculo de Lucro Real Tributável."
        tutorialId="impostos"
        actions={
          <div className="flex gap-2">
            <Button onClick={() => setOpenNF(true)}>
              <Plus className="h-4 w-4 mr-2" /> Lançar NF
            </Button>
          </div>
        }
      />

      <div className="flex items-center gap-2 mb-6">
        <select 
          value={selectedYear} 
          onChange={(e) => setSelectedYear(parseInt(e.target.value))}
          className="bg-card border border-border rounded-xl px-3 py-2 text-sm focus:outline-none"
        >
          {years.map(y => <option key={y} value={y}>{y}</option>)}
        </select>
        <select 
          value={selectedMonth} 
          onChange={(e) => setSelectedMonth(e.target.value)}
          className="bg-card border border-border rounded-xl px-3 py-2 text-sm focus:outline-none"
        >
          {months.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
        </select>
      </div>

      <Tabs defaultValue="mensal" className="w-full">
        <TabsList className="flex flex-row flex-nowrap overflow-x-auto w-full md:grid md:grid-cols-2 bg-muted/50 p-1 h-auto min-h-12 rounded-xl">
           <TabsTrigger value="mensal" className="rounded-lg flex items-center gap-1">Demonstrativo Mensal <HelpTooltip content="Resumo das vendas e custos com notas fiscais no mês selecionado." /></TabsTrigger>
           <TabsTrigger value="anual" className="rounded-lg flex items-center gap-1">Demonstrativo Anual <HelpTooltip content="Visão consolidada do ano para planejamento tributário." /></TabsTrigger>
        </TabsList>

        <TabsContent value="mensal" className="space-y-6 mt-0">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="p-6 border-none shadow-sm flex flex-col justify-center items-center text-center">
              <div className="p-3 bg-primary-soft text-primary rounded-full mb-4">
                <DollarSign className="h-6 w-6" />
              </div>
              <p className="text-sm text-muted-foreground uppercase font-bold tracking-wider mb-1">Faturamento Bruto</p>
              <h2 className="text-3xl font-black">{brl(resumoMensal.faturamentoBruto)}</h2>
              <p className="text-xs text-muted-foreground mt-2">Vendas totalizadas no mês</p>
            </Card>

            <Card className="p-6 border-none shadow-sm flex flex-col justify-center items-center text-center">
              <div className="p-3 bg-red-100 text-red-600 rounded-full mb-4">
                <TrendingDown className="h-6 w-6" />
              </div>
              <p className="text-sm text-muted-foreground uppercase font-bold tracking-wider mb-1">Despesas / NFs</p>
              <h2 className="text-3xl font-black text-red-600">-{brl(resumoMensal.custoNFs)}</h2>
              <p className="text-xs text-muted-foreground mt-2">Insumos/Custos com nota</p>
            </Card>

            <Card className="p-6 border-none shadow-sm flex flex-col justify-center items-center text-center">
              <div className="p-3 bg-green-100 text-green-600 rounded-full mb-4">
                <TrendingUp className="h-6 w-6" />
              </div>
               <p className="text-sm text-muted-foreground uppercase font-bold tracking-wider mb-1 flex items-center gap-1">Lucro Real Tributável <HelpTooltip content="Faturamento Bruto menos o Custo das Notas Fiscais. Base para cálculo de impostos de renda." /></p>
              <h2 className="text-3xl font-black text-green-600">{brl(resumoMensal.lucroLiquidofiscal)}</h2>
              <p className="text-xs text-muted-foreground mt-2">Base de cálculo livre</p>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="anual" className="space-y-6 mt-0">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="p-6 border-none shadow-sm flex flex-col justify-center items-center text-center">
              <div className="p-3 bg-primary-soft text-primary rounded-full mb-4">
                <DollarSign className="h-6 w-6" />
              </div>
              <p className="text-sm text-muted-foreground uppercase font-bold tracking-wider mb-1">Faturamento {selectedYear}</p>
              <h2 className="text-3xl font-black">{brl(resumoAnual.faturamentoBruto)}</h2>
            </Card>
            <Card className="p-6 border-none shadow-sm flex flex-col justify-center items-center text-center">
              <div className="p-3 bg-red-100 text-red-600 rounded-full mb-4">
                <TrendingDown className="h-6 w-6" />
              </div>
              <p className="text-sm text-muted-foreground uppercase font-bold tracking-wider mb-1">Despesas no Ano</p>
              <h2 className="text-3xl font-black text-red-600">-{brl(resumoAnual.custoNFs)}</h2>
            </Card>
            <Card className="p-6 border-none shadow-sm flex flex-col justify-center items-center text-center">
              <div className="p-3 bg-green-100 text-green-600 rounded-full mb-4">
                <TrendingUp className="h-6 w-6" />
              </div>
              <p className="text-sm text-muted-foreground uppercase font-bold tracking-wider mb-1">Lucro Real Anual</p>
              <h2 className="text-3xl font-black text-green-600">{brl(resumoAnual.lucroLiquidofiscal)}</h2>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      <div>
        <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
          <FileText className="h-5 w-5 text-primary" /> Histórico de Notas Fiscais
        </h3>
        {notas && notas.length > 0 ? (
          <div className="space-y-4">
            {notas
              .sort((a, b) => b.dataEmissao - a.dataEmissao)
              .filter(n => new Date(n.dataEmissao).getFullYear() === selectedYear)
              .map(nf => (
              <Card key={nf.id} className="p-5 border-none shadow-sm hover:ring-1 ring-primary/30 transition-all flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-bold">{nf.nomeEmissor || "Emissor não informado"}</span>
                    {nf.numeroNF && <span className="text-xs bg-muted/60 px-2 py-0.5 rounded text-muted-foreground">NF: {nf.numeroNF}</span>}
                  </div>
                  <p className="text-sm text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span>💳 Emitida em: {dateBR(nf.dataEmissao)}</span>
                    {nf.cnpjEmissor && <span>🏢 CNPJ: {nf.cnpjEmissor}</span>}
                  </p>
                  {nf.descricao && (
                    <p className="text-sm text-foreground/80 mt-2 bg-muted/20 p-2 rounded-md">
                      {nf.descricao}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-4 w-full sm:w-auto mt-2 sm:mt-0 pt-3 sm:pt-0 border-t sm:border-0 border-border/50">
                  <span className="font-black text-lg flex-1 sm:flex-none text-right text-red-600">
                    -{brl(nf.valorTotal)}
                  </span>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                    onClick={() => apagarNF(nf.id!)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </Card>
            ))}
            {notas.filter(n => new Date(n.dataEmissao).getFullYear() === selectedYear).length === 0 && (
              <p className="text-center text-muted-foreground py-8">
                Nenhuma nota fiscal registrada neste ano.
              </p>
            )}
          </div>
        ) : (
          <Card className="p-12 border-none shadow-sm flex flex-col items-center justify-center text-center">
            <FileText className="h-12 w-12 text-muted-foreground opacity-30 mb-4" />
            <p className="text-muted-foreground mb-4">Você ainda não registrou nenhuma Nota Fiscal de despesa.</p>
            <Button onClick={() => setOpenNF(true)} variant="outline">Cadastrar Primeira NF</Button>
          </Card>
        )}
      </div>

      <Dialog open={openNF} onOpenChange={setOpenNF}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <div className="flex items-center justify-between">
               <DialogTitle>Lançar Nota de Insumo/Custo</DialogTitle>
               <DropdownMenu>
                 <DropdownMenuTrigger asChild>
                   <Button variant="outline" size="sm" className="bg-primary/5 text-primary border-primary/20 hover:bg-primary/10 transition-all font-bold tracking-tight">
                      <ScanLine className="h-4 w-4 mr-2" />
                      Auto-Preenchimento
                   </Button>
                 </DropdownMenuTrigger>
                 <DropdownMenuContent align="end" className="w-56 p-2 rounded-xl">
                    <div className="relative cursor-pointer transition-colors hover:bg-accent hover:text-accent-foreground rounded-md px-2 py-2 flex items-center text-sm outline-none">
                        <Input 
                            type="file" 
                            accept=".xml" 
                            onChange={handleXmlUpload}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                            title="XML da NF-e"
                        />
                        <FileText className="h-4 w-4 mr-3 text-orange-500" />
                        <span className="font-medium">Importar XML (NF-e)</span>
                    </div>
                    
                    <div className="relative cursor-pointer transition-colors hover:bg-accent hover:text-accent-foreground rounded-md px-2 py-2 flex items-center text-sm outline-none">
                        <Input 
                            type="file" 
                            accept=".pdf" 
                            onChange={handlePdfUpload}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                            title="PDF da NF-e"
                        />
                        <FileArchive className="h-4 w-4 mr-3 text-red-500" />
                        <span className="font-medium">Importar PDF</span>
                    </div>

                    <div className="relative cursor-pointer transition-colors hover:bg-accent hover:text-accent-foreground rounded-md px-2 py-2 flex items-center text-sm outline-none">
                        <Input 
                            type="file" 
                            accept="image/*"
                            capture="environment"
                            onChange={handleImageUpload}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                            title="Tirar foto do Cupom"
                        />
                        <ImageIcon className="h-4 w-4 mr-3 text-indigo-500" />
                        <span className="font-medium">Tirar Foto do Cupom (IA)</span>
                    </div>
                 </DropdownMenuContent>
               </DropdownMenu>
            </div>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Data de Emissão *</Label>
                <Input 
                  type="date" 
                  value={dataEmissao} 
                  onChange={(e) => setDataEmissao(e.target.value)} 
                />
              </div>
              <div className="space-y-2">
                <Label>Valor Total (R$) *</Label>
                <Input 
                  type="text" 
                  inputMode="decimal"
                  placeholder="0,00"
                  value={valorTotal} 
                  onChange={(e) => setValorTotal(e.target.value)} 
                />
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Número da NF</Label>
                <Input 
                  placeholder="Ex: 123456"
                  value={numeroNF} 
                  onChange={(e) => setNumeroNF(e.target.value)} 
                />
              </div>
              <div className="space-y-2">
                <Label>CNPJ do Emissor</Label>
                <Input 
                  placeholder="00.000.000/0001-00"
                  value={cnpjEmissor} 
                  onChange={(e) => setCnpjEmissor(e.target.value)} 
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Nome do Emissor / Fornecedor</Label>
              <Input 
                placeholder="Ex: Assaí Atacadista"
                value={nomeEmissor} 
                onChange={(e) => setNomeEmissor(e.target.value)} 
              />
            </div>

            <div className="space-y-2">
              <Label>Descrição ou Itens principais</Label>
              <Input 
                placeholder="Ex: Farinha de Trigo, Ovos, Leite condensado..."
                value={descricao} 
                onChange={(e) => setDescricao(e.target.value)} 
              />
            </div>
          </div>
          <DialogFooter className="mt-6">
            <Button variant="outline" onClick={() => setOpenNF(false)}>Cancelar</Button>
            <Button onClick={salvarNovaNF}>Salvar Lançamento</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
