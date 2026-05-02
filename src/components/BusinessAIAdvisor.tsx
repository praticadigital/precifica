import React from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/card"; // Usando Drawer ou Sheet da Shadcn futuramente, por ora um modal/panel
import { Button } from "@/components/ui/button";
import { Sparkles, TrendingDown, TrendingUp, AlertTriangle, Lightbulb, CheckCircle2 } from "lucide-react";
import { Card } from "@/components/ui/card";

interface BusinessData {
  ticketMedio: number;
  margemLucro: number;
  markupMedio: number;
  totalVendas: number;
  totalDespesas: number;
}

interface BusinessAIAdvisorProps {
  data: BusinessData;
}

export default function BusinessAIAdvisor({ data }: BusinessAIAdvisorProps) {
  // Lógica Cognitiva de Diagnóstico
  const getDiagnostico = () => {
    const insights = [];

    // Análise de Margem
    if (data.margemLucro > 70) {
      insights.push({
        tipo: "success",
        titulo: "Margem de Excelência",
        texto: `Sua margem de ${data.margemLucro.toFixed(1)}% está excepcional. Isso indica um alto valor agregado. Você tem espaço para investir mais em marketing ou novos canais de venda sem comprometer o lucro.`,
        icon: <TrendingUp className="h-5 w-5 text-green-500" />
      });
    } else if (data.margemLucro < 30) {
      insights.push({
        tipo: "warning",
        titulo: "Alerta de Margem Baixa",
        texto: "Sua margem está abaixo de 30%. Você pode estar correndo o risco de pagar para trabalhar. Revise seus custos de insumos ou aumente o markup gradualmente.",
        icon: <TrendingDown className="h-5 w-5 text-destructive" />
      });
    }

    // Análise de Ticket Médio
    if (data.ticketMedio < 50 && data.totalVendas > 0) {
      insights.push({
        tipo: "info",
        titulo: "Oportunidade de Ticket Médio",
        texto: `Seu ticket médio é de R$ ${data.ticketMedio.toFixed(2)}. Considere criar combos ou pacotes para incentivar o cliente a gastar mais em uma única compra.`,
        icon: <Lightbulb className="h-5 w-5 text-amber-500" />
      });
    }

    // Análise de Despesas vs Vendas
    const percentualDespesas = (data.totalDespesas / data.totalVendas) * 100;
    if (percentualDespesas > 40) {
      insights.push({
        tipo: "danger",
        titulo: "Despesas Elevadas",
        texto: `Suas despesas consomem ${percentualDespesas.toFixed(1)}% da sua receita bruta. Tente reduzir custos operacionais para não estrangular seu fluxo de caixa.`,
        icon: <AlertTriangle className="h-5 w-5 text-orange-500" />
      });
    }

    // Diagnóstico Geral (Health Score)
    let score = "B";
    if (data.margemLucro > 50 && percentualDespesas < 20) score = "A+";
    else if (data.margemLucro > 40) score = "A";
    else if (data.margemLucro < 20) score = "C";

    return { insights, score };
  };

  const { insights, score } = getDiagnostico();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between bg-primary/10 p-4 rounded-2xl border border-primary/20">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 bg-primary rounded-xl flex items-center justify-center">
            <Sparkles className="h-6 w-6 text-white animate-pulse" />
          </div>
          <div>
            <h3 className="font-bold text-primary">Análise da IA Precifica</h3>
            <p className="text-[10px] uppercase font-black text-primary/60">Diagnóstico Instantâneo</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[10px] font-bold text-muted-foreground uppercase">Saúde do Negócio</p>
          <p className="text-3xl font-black text-primary">{score}</p>
        </div>
      </div>

      <div className="grid gap-4">
        {insights.length > 0 ? (
          insights.map((ins, i) => (
            <Card key={i} className="p-4 border-none shadow-md bg-card/50 backdrop-blur hover:translate-x-1 transition-all">
              <div className="flex items-start gap-3">
                <div className="mt-1">{ins.icon}</div>
                <div className="space-y-1">
                  <h4 className="font-bold text-sm">{ins.titulo}</h4>
                  <p className="text-xs text-muted-foreground leading-relaxed">{ins.texto}</p>
                </div>
              </div>
            </Card>
          ))
        ) : (
          <div className="text-center p-8 border-2 border-dashed rounded-2xl text-muted-foreground">
            <CheckCircle2 className="h-8 w-8 mx-auto mb-2 opacity-20" />
            <p className="text-sm italic">Nenhum alerta crítico encontrado. Continue com o bom trabalho!</p>
          </div>
        )}
      </div>

      <div className="p-4 bg-muted/50 rounded-2xl border border-border italic text-[11px] text-muted-foreground">
        *Este diagnóstico é gerado automaticamente baseado nos filtros de data selecionados no topo da página.
      </div>
    </div>
  );
}
