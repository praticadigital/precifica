import React, { useState } from "react";
import PageHeader from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  BookOpen, Target, TrendingUp, DollarSign, CheckCircle2,
  Award, ChevronRight, Lightbulb, ChevronLeft, ArrowLeft, CircleDollarSign
} from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { CONTEUDO_AULAS, LessonBlock } from "@/data/cursosContent";

const CURSOS = [
  {
    id: 1,
    titulo: "Fundamentos da Precificação",
    descricao: "Aprenda a diferença entre preço e valor, e por que cobrar o valor correto é vital para não quebrar.",
    icon: <Target className="h-6 w-6 text-orange-500" />,
    duracao: "10 min",
    aulas: [
      "O que é preço de venda?",
      "Custos Fixos vs Variáveis",
      "A armadilha do preço do vizinho"
    ]
  },
  {
    id: 2,
    titulo: "Margem vs Markup",
    descricao: "Pare de confundir os dois! Aprenda a calcular o lucro real de cada item vendido.",
    icon: <TrendingUp className="h-6 w-6 text-green-500" />,
    duracao: "15 min",
    aulas: [
      "Entendendo a Margem de Lucro",
      "Markup: O multiplicador do sucesso",
      "Exercício prático de cálculo"
    ]
  },
  {
    id: 3,
    titulo: "Gestão de Gastos Ocultos",
    descricao: "Aprenda a identificar onde o dinheiro está fugindo e como estancar as perdas na produção.",
    icon: <DollarSign className="h-6 w-6 text-blue-500" />,
    duracao: "12 min",
    aulas: [
      "O que são desperdícios invisíveis?",
      "Como precificar perdas e avarias",
      "Otimizando sua ficha técnica"
    ]
  },
  {
    id: 4,
    titulo: "Planejamento Financeiro",
    descricao: "Domine o fluxo de caixa e crie uma reserva para proteger seu negócio contra imprevistos.",
    icon: <CircleDollarSign className="h-6 w-6 text-indigo-500" />,
    duracao: "12 min",
    aulas: [
      "Gestão do Fluxo de Caixa",
      "Reserva de Emergência"
    ]
  },
  {
    id: 5,
    titulo: "Estratégias de Crescimento",
    descricao: "Aprenda a faturar mais com os mesmos clientes e descubra os segredos da fidelização.",
    icon: <TrendingUp className="h-6 w-6 text-emerald-500" />,
    duracao: "10 min",
    aulas: [
      "Aumentando as Vendas (Upsell e Cross-sell)",
      "Fidelização e Recompra"
    ]
  }
];

/* ── Renderizador de blocos visuais ────────────────────────────────── */
function BlockRenderer({ bloco }: { bloco: LessonBlock }) {
  switch (bloco.type) {
    case "text":
      return (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            {bloco.icon}
            <h4 className="font-bold text-base">{bloco.title}</h4>
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed pl-7">{bloco.content}</p>
        </div>
      );

    case "formula":
      return (
        <div className="rounded-xl bg-gradient-to-r from-indigo-500/10 to-purple-500/10 border border-indigo-200 dark:border-indigo-800 p-5 space-y-2">
          <h4 className="font-bold text-sm text-indigo-600 dark:text-indigo-400 uppercase tracking-wider flex items-center gap-2">
            📐 {bloco.title}
          </h4>
          <p className="font-mono text-sm font-semibold text-center py-3 bg-white/60 dark:bg-black/30 rounded-lg whitespace-pre-line">
            {bloco.content}
          </p>
        </div>
      );

    case "example":
      return (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-5 space-y-2">
          <h4 className="font-bold text-sm text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
            🧪 {bloco.title}
          </h4>
          <p className="text-sm text-emerald-800/80 dark:text-emerald-300/80 leading-relaxed whitespace-pre-line">
            {bloco.content}
          </p>
        </div>
      );

    case "tip":
      return (
        <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-5 space-y-2">
          <h4 className="font-bold text-sm text-amber-700 dark:text-amber-400 flex items-center gap-2">
            <Lightbulb className="h-4 w-4" /> {bloco.title}
          </h4>
          <p className="text-sm text-amber-800/80 dark:text-amber-300/80 leading-relaxed">{bloco.content}</p>
        </div>
      );

    case "warning":
      return (
        <div className="rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 p-5 space-y-2">
          <h4 className="font-bold text-sm text-red-700 dark:text-red-400 flex items-center gap-2">
            ⚠️ {bloco.title}
          </h4>
          <p className="text-sm text-red-800/80 dark:text-red-300/80 leading-relaxed">{bloco.content}</p>
        </div>
      );

    case "highlight":
      return (
        <div className="rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 p-5 space-y-3">
          <h4 className="font-bold text-sm text-blue-700 dark:text-blue-400">{bloco.title}</h4>
          {bloco.items && (
            <ul className="space-y-2">
              {bloco.items.map((item, i) => (
                <li key={i} className="text-sm text-blue-800/80 dark:text-blue-300/80 flex items-start gap-2">
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      );

    case "comparison":
      return (
        <div className="space-y-2">
          <h4 className="font-bold text-sm text-muted-foreground uppercase tracking-wider">{bloco.title}</h4>
          <div className="grid grid-cols-2 gap-3">
            {bloco.left && (
              <div className="rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 p-4 space-y-3">
                <p className="font-bold text-sm text-sky-700 dark:text-sky-400">{bloco.left.label}</p>
                <ul className="space-y-1.5">
                  {bloco.left.items.map((item, i) => (
                    <li key={i} className="text-xs text-sky-800/70 dark:text-sky-300/70 flex items-start gap-1.5">
                      <span className="mt-1 h-1 w-1 rounded-full bg-sky-400 shrink-0" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {bloco.right && (
              <div className="rounded-xl bg-violet-50 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-800 p-4 space-y-3">
                <p className="font-bold text-sm text-violet-700 dark:text-violet-400">{bloco.right.label}</p>
                <ul className="space-y-1.5">
                  {bloco.right.items.map((item, i) => (
                    <li key={i} className="text-xs text-violet-800/70 dark:text-violet-300/70 flex items-start gap-1.5">
                      <span className="mt-1 h-1 w-1 rounded-full bg-violet-400 shrink-0" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      );

    case "checklist":
      return (
        <div className="rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 p-5 space-y-3">
          <h4 className="font-bold text-sm">{bloco.title}</h4>
          {bloco.items && (
            <ul className="space-y-2">
              {bloco.items.map((item, i) => (
                <li key={i} className="text-sm flex items-start gap-2.5 text-muted-foreground">
                  <CheckCircle2 className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  {item}
                </li>
              ))}
            </ul>
          )}
        </div>
      );

    default:
      return null;
  }
}

/* ── Componente principal ──────────────────────────────────────────── */
export default function Aprendizado() {
  const [selectedCurso, setSelectedCurso] = useState<typeof CURSOS[0] | null>(null);
  const [selectedAulaIndex, setSelectedAulaIndex] = useState<number | null>(null);
  const [completedLessons, setCompletedLessons] = useState<Record<string, boolean>>(() => {
    const saved = localStorage.getItem("precifica_aulas_concluidas");
    return saved ? JSON.parse(saved) : {};
  });

  const saveProgress = (progress: Record<string, boolean>) => {
    setCompletedLessons(progress);
    localStorage.setItem("precifica_aulas_concluidas", JSON.stringify(progress));
  };

  const totalLessons = CURSOS.reduce((s, c) => s + c.aulas.length, 0);
  const completedCount = Object.keys(completedLessons).length;
  const progressPercent = Math.round((completedCount / totalLessons) * 100);

  const handleOpenCurso = (curso: typeof CURSOS[0]) => {
    setSelectedCurso(curso);
    setSelectedAulaIndex(null);
  };

  const handleOpenAula = (aulaIndex: number) => {
    setSelectedAulaIndex(aulaIndex);
  };

  const handleCompleteAula = () => {
    if (selectedCurso && selectedAulaIndex !== null) {
      const key = `${selectedCurso.id}-${selectedAulaIndex}`;
      saveProgress({ ...completedLessons, [key]: true });
      // avança para a próxima aula
      if (selectedAulaIndex < selectedCurso.aulas.length - 1) {
        setSelectedAulaIndex(selectedAulaIndex + 1);
      }
    }
  };

  const handleContinuarEstudos = () => {
    const cursoParaContinuar = CURSOS.find(c =>
      c.aulas.some((_, i) => !completedLessons[`${c.id}-${i}`])
    ) || CURSOS[0];
    handleOpenCurso(cursoParaContinuar);
  };

  /* ── Visualização da AULA (conteúdo escrito/visual) ──────────── */
  if (selectedCurso && selectedAulaIndex !== null) {
    const conteudo = CONTEUDO_AULAS[selectedCurso.id]?.[selectedAulaIndex];
    if (!conteudo) return null;

    const isCompleted = completedLessons[`${selectedCurso.id}-${selectedAulaIndex}`];
    const isLast = selectedAulaIndex === selectedCurso.aulas.length - 1;
    const isFirst = selectedAulaIndex === 0;

    return (
      <div className="space-y-6 pb-12 animate-in fade-in duration-300 max-w-3xl mx-auto">
        {/* Navegação superior */}
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => setSelectedAulaIndex(null)} className="gap-1.5">
            <ArrowLeft className="h-4 w-4" /> Voltar ao módulo
          </Button>
          <span className="text-xs text-muted-foreground">
            Aula {selectedAulaIndex + 1} de {selectedCurso.aulas.length}
          </span>
        </div>

        {/* Header da aula */}
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-widest text-primary">{selectedCurso.titulo}</p>
          <h2 className="text-2xl font-black">{conteudo.titulo}</h2>
          <Progress value={((selectedAulaIndex + 1) / selectedCurso.aulas.length) * 100} className="h-1.5 mt-3" />
        </div>

        {/* Blocos de conteúdo */}
        <div className="space-y-5">
          {conteudo.blocos.map((bloco, i) => (
            <BlockRenderer key={i} bloco={bloco} />
          ))}
        </div>

        {/* Navegação inferior */}
        <div className="flex items-center justify-between pt-6 border-t">
          <Button
            variant="outline"
            disabled={isFirst}
            onClick={() => setSelectedAulaIndex(selectedAulaIndex - 1)}
            className="gap-1.5"
          >
            <ChevronLeft className="h-4 w-4" /> Aula anterior
          </Button>

          <div className="flex gap-2">
            {!isCompleted && (
              <Button onClick={handleCompleteAula} className="gap-1.5">
                <CheckCircle2 className="h-4 w-4" /> Marcar como concluída
              </Button>
            )}
            {!isLast && (
              <Button
                variant={isCompleted ? "default" : "outline"}
                onClick={() => setSelectedAulaIndex(selectedAulaIndex + 1)}
                className="gap-1.5"
              >
                Próxima aula <ChevronRight className="h-4 w-4" />
              </Button>
            )}
            {isLast && (
              <Button
                variant="default"
                onClick={() => {
                  handleCompleteAula();
                  setSelectedCurso(null);
                  setSelectedAulaIndex(null);
                }}
                className="gap-1.5"
              >
                <Award className="h-4 w-4" /> Finalizar módulo
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  /* ── Visualização do MÓDULO (lista de aulas) ─────────────────── */
  if (selectedCurso) {
    const moduleLessonsCompleted = selectedCurso.aulas.filter(
      (_, i) => completedLessons[`${selectedCurso.id}-${i}`]
    ).length;
    const moduleProgress = Math.round((moduleLessonsCompleted / selectedCurso.aulas.length) * 100);

    return (
      <div className="space-y-6 pb-12 animate-in fade-in duration-300 max-w-3xl mx-auto">
        <Button variant="ghost" size="sm" onClick={() => setSelectedCurso(null)} className="gap-1.5">
          <ArrowLeft className="h-4 w-4" /> Voltar aos cursos
        </Button>

        <Card className="p-6 border-none shadow-xl bg-card/50 backdrop-blur">
          <div className="flex items-start gap-4 mb-6">
            <div className="p-3 bg-white dark:bg-zinc-900 rounded-2xl shadow-sm">
              {selectedCurso.icon}
            </div>
            <div className="flex-1 space-y-1">
              <h2 className="text-2xl font-black">{selectedCurso.titulo}</h2>
              <p className="text-sm text-muted-foreground">{selectedCurso.descricao}</p>
              <div className="flex items-center gap-3 pt-2">
                <Progress value={moduleProgress} className="h-2 flex-1" />
                <span className="text-xs font-bold text-muted-foreground">{moduleProgress}%</span>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            {selectedCurso.aulas.map((aula, index) => {
              const isComplete = completedLessons[`${selectedCurso.id}-${index}`];
              return (
                <div
                  key={index}
                  onClick={() => handleOpenAula(index)}
                  className="flex items-center justify-between p-4 rounded-xl border hover:bg-muted/50 transition-all cursor-pointer group"
                >
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      "h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors",
                      isComplete
                        ? "bg-green-500 text-white"
                        : "bg-primary/10 text-primary group-hover:bg-primary/20"
                    )}>
                      {isComplete ? <CheckCircle2 className="h-4 w-4" /> : index + 1}
                    </div>
                    <div>
                      <span className={cn(
                        "text-sm font-semibold",
                        isComplete && "text-green-700 dark:text-green-400"
                      )}>{aula}</span>
                      {isComplete && (
                        <p className="text-[10px] text-green-600 dark:text-green-500 font-medium">Concluída ✓</p>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 text-muted-foreground group-hover:translate-x-1 transition-transform" />
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    );
  }

  /* ── Visualização PRINCIPAL (lista de cursos) ────────────────── */
  return (
    <div className="space-y-8 pb-12 animate-in fade-in duration-500">
      <PageHeader
        title="Academia Precifica"
        description="Domine a gestão financeira do seu negócio com pílulas de conhecimento."
        tutorialId="aprendizado"
      />

      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <h3 className="text-xl font-bold flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-primary" />
            Trilha de Conhecimento
          </h3>

          <div className="grid gap-4">
            {CURSOS.map((curso) => {
              const done = curso.aulas.filter((_, i) => completedLessons[`${curso.id}-${i}`]).length;
              const total = curso.aulas.length;
              return (
                <Card
                  key={curso.id}
                  onClick={() => handleOpenCurso(curso)}
                  className="p-6 border-none shadow-lg bg-card/50 backdrop-blur hover:bg-card/80 transition-all group cursor-pointer border-l-4 border-l-transparent hover:border-l-primary"
                >
                  <div className="flex items-start gap-4">
                    <div className="p-3 bg-white dark:bg-zinc-900 rounded-2xl shadow-sm">
                      {curso.icon}
                    </div>
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center justify-between">
                        <h4 className="font-bold text-lg group-hover:text-primary transition-colors">{curso.titulo}</h4>
                        <span className="text-[10px] font-black uppercase tracking-widest bg-muted px-2 py-1 rounded-full text-muted-foreground">{curso.duracao}</span>
                      </div>
                      <p className="text-sm text-muted-foreground line-clamp-2">{curso.descricao}</p>

                      <div className="pt-3 flex items-center gap-3">
                        <Progress value={(done / total) * 100} className="h-1.5 flex-1" />
                        <span className="text-[10px] font-bold text-muted-foreground">{done}/{total} aulas</span>
                      </div>
                    </div>
                    <div className="self-center">
                      <ChevronRight className="h-5 w-5 text-muted-foreground group-hover:translate-x-1 transition-transform" />
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>

        <div className="space-y-6">
          <Card className="p-6 border-none shadow-xl bg-primary text-primary-foreground overflow-hidden relative">
            <Award className="absolute -right-4 -bottom-4 h-32 w-32 opacity-10 rotate-12" />
            <div className="relative z-10 space-y-4">
              <h3 className="text-xl font-black uppercase tracking-tighter">Seu Progresso</h3>
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-bold">
                  <span>Nível: {progressPercent < 30 ? "Iniciante" : progressPercent < 70 ? "Intermediário" : "Avançado"}</span>
                  <span>{progressPercent}% concluído</span>
                </div>
                <Progress value={progressPercent} className="h-2 bg-white/20" />
              </div>
              <p className="text-xs opacity-80 italic">
                {completedCount < totalLessons
                  ? `Complete mais ${totalLessons - completedCount} aula(s) para desbloquear o selo de "Gestor Consciente".`
                  : '🏆 Parabéns! Você completou toda a trilha!'}
              </p>
              <Button
                variant="secondary"
                className="w-full font-bold"
                onClick={handleContinuarEstudos}
              >
                CONTINUAR ESTUDOS
              </Button>
            </div>
          </Card>

          <Card className="p-6 border-none shadow-xl space-y-4 bg-amber-50 dark:bg-amber-950/20 border border-amber-100">
            <div className="flex items-center gap-2 text-amber-600">
              <Lightbulb className="h-5 w-5" />
              <h4 className="font-bold">Dica do Especialista</h4>
            </div>
            <p className="text-sm text-amber-800/80 leading-relaxed italic">
              "O lucro não é o que sobra no final do mês, é o que você planeja no momento de precificar. Se sua margem estiver abaixo de 30% em produção artesanal, você pode estar trocando moedas."
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
