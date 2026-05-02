import { useEffect, useState, useRef } from "react";
import { useParams, Link } from "react-router-dom";
import { getSupabaseClient } from "@/lib/supabase";
import { db, Pedido } from "@/lib/db";
import { Loader2, Package, CheckCircle2, Clock, ChefHat, Truck, Star, MessageCircle, ArrowLeft, Download, X, Store } from "lucide-react";

const STATUS_STEPS = [
  { key: "novo",        label: "Pedido Recebido",  icon: CheckCircle2, color: "bg-blue-500",   light: "bg-blue-50 text-blue-600 border-blue-200" },
  { key: "confirmado",  label: "Confirmado",        icon: Star,         color: "bg-violet-500", light: "bg-violet-50 text-violet-600 border-violet-200" },
  { key: "em_preparo",  label: "Em Preparo",        icon: ChefHat,      color: "bg-amber-500",  light: "bg-amber-50 text-amber-600 border-amber-200" },
  { key: "pronto",      label: "Pronto",            icon: Clock,        color: "bg-orange-500", light: "bg-orange-50 text-orange-600 border-orange-200" },
  { key: "em_rota",     label: "Saiu para Entrega", icon: Truck,        color: "bg-cyan-500",   light: "bg-cyan-50 text-cyan-600 border-cyan-200" },
  { key: "entregue",    label: "Entregue",          icon: CheckCircle2, color: "bg-emerald-500",light: "bg-emerald-50 text-emerald-600 border-emerald-200" },
] as const;

function formatBRL(v: number) {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
function formatDate(ts?: number) {
  if (!ts) return null;
  return new Date(ts).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" });
}

export default function AcompanharPedido() {
  const { numero } = useParams<{ numero: string }>();
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [whatsapp, setWhatsapp] = useState<string | null>(null);
  const previousStatus = useRef<string | null>(null);
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [showInstallBanner, setShowInstallBanner] = useState(false);

  useEffect(() => {
    loadPedido();
    // Poll for updates every 15s
    const interval = setInterval(loadPedido, 15000);
    // PWA install
    const handler = (e: any) => { e.preventDefault(); setInstallPrompt(e); setShowInstallBanner(true); };
    window.addEventListener("beforeinstallprompt", handler);
    return () => { clearInterval(interval); window.removeEventListener("beforeinstallprompt", handler); };
  }, [numero]);

  // Vibrar quando status mudar
  useEffect(() => {
    if (pedido && previousStatus.current && previousStatus.current !== pedido.status) {
      if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    }
    if (pedido) previousStatus.current = pedido.status;
  }, [pedido?.status]);

  async function loadPedido() {
    try {
      // Try Supabase first
      const supabase = await getSupabaseClient();
      if (supabase) {
        const { data } = await supabase
          .from("pedidos")
          .select("*")
          .eq("numero", numero)
          .single();

        if (data) {
          setPedido(data as Pedido);
          // Try to get store WhatsApp
          if (data.lojaAdminId) {
            const { data: cfg } = await supabase
              .from("loja_config")
              .select("whatsappContato")
              .eq("user_id", data.lojaAdminId)
              .single();
            if (cfg?.whatsappContato) setWhatsapp(cfg.whatsappContato);
          }
          setLoading(false);
          return;
        }
      }

      // Fallback: local IndexedDB
      const localPedido = await db.pedidos.where("numero").equals(numero!).first();
      if (localPedido) {
        setPedido(localPedido);
        const cfg = await db.lojaConfig.get("loja");
        if (cfg?.whatsappContato) setWhatsapp(cfg.whatsappContato);
      } else {
        setNotFound(true);
      }
    } catch {
      setNotFound(true);
    } finally {
      setLoading(false);
    }
  }

  if (loading) return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center">
      <Loader2 className="h-10 w-10 animate-spin text-emerald-600" />
    </div>
  );

  if (notFound || !pedido) return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-4 p-6 text-center">
      <Package className="h-16 w-16 text-slate-300" />
      <h1 className="text-2xl font-bold text-slate-700">Pedido não encontrado</h1>
      <p className="text-slate-500">Verifique o número do pedido ou entre em contato com o vendedor.</p>
    </div>
  );

  const currentStepIndex = STATUS_STEPS.findIndex(s => s.key === pedido.status);
  const isCancelled = pedido.status === "cancelado";

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-emerald-50 pb-12">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-4 py-4 sticky top-0 z-10">
        <div className="max-w-lg mx-auto flex items-center gap-3">
          <Package className="h-6 w-6 text-emerald-600" />
          <div>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Acompanhar Pedido</p>
            <h1 className="text-xl font-black text-slate-900 leading-none">{pedido.numero}</h1>
          </div>
        </div>
      </header>

      <div className="max-w-lg mx-auto p-4 space-y-5 mt-2">

        {/* Status Badge */}
        {isCancelled ? (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-5 text-center">
            <p className="text-red-600 font-black text-lg">Pedido Cancelado</p>
            <p className="text-red-400 text-sm mt-1">Entre em contato com o vendedor para mais informações.</p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-5">Status do Pedido</h2>
            <div className="space-y-0">
              {STATUS_STEPS.map((step, idx) => {
                const isDone = idx < currentStepIndex;
                const isCurrent = idx === currentStepIndex;
                const isPending = idx > currentStepIndex;
                const Icon = step.icon;
                return (
                  <div key={step.key} className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <div className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 border-2 transition-all ${
                        isDone ? step.color + " border-transparent" :
                        isCurrent ? "border-2 " + step.color.replace("bg-", "border-") + " bg-white" :
                        "border-slate-200 bg-white"
                      }`}>
                        <Icon className={`h-4 w-4 ${isDone ? "text-white" : isCurrent ? step.color.replace("bg-", "text-") : "text-slate-300"}`} />
                      </div>
                      {idx < STATUS_STEPS.length - 1 && (
                        <div className={`w-0.5 h-8 mt-1 rounded-full ${idx < currentStepIndex ? step.color : "bg-slate-200"}`} />
                      )}
                    </div>
                    <div className="pb-6 flex-1">
                      <p className={`font-bold text-sm leading-none ${isCurrent ? "text-slate-900" : isPending ? "text-slate-300" : "text-slate-600"}`}>
                        {step.label}
                      </p>
                      {isCurrent && (
                        <span className={`mt-1.5 inline-block text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full border ${step.light}`}>
                          Status Atual
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Data de Entrega Proposta */}
        {pedido.dataEntregaProposta && pedido.status !== "entregue" && !isCancelled && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 flex gap-3 items-start">
            <Truck className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-emerald-800 text-sm">Entrega prevista</p>
              <p className="text-emerald-700 font-black text-base capitalize">{formatDate(pedido.dataEntregaProposta)}</p>
            </div>
          </div>
        )}

        {/* Resumo do Pedido */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4">Resumo</h2>
          <div className="space-y-3">
            {(pedido.itens || []).map((item, i) => (
              <div key={i} className="flex justify-between text-sm">
                <span className="text-slate-600">{item.quantidade}× {item.nomeProduto}</span>
                <span className="font-bold text-slate-900">{formatBRL(item.subtotal)}</span>
              </div>
            ))}
          </div>
          <div className="border-t border-slate-100 mt-4 pt-4 flex justify-between font-black">
            <span className="text-slate-700">Total</span>
            <span className="text-emerald-600 text-lg">{formatBRL(pedido.total)}</span>
          </div>
          {pedido.enderecoEntrega && (
            <div className="mt-4 pt-4 border-t border-slate-100 text-sm text-slate-500">
              <span className="font-bold">Endereço: </span>{pedido.enderecoEntrega}
            </div>
          )}
          {pedido.observacoes && (
            <div className="mt-2 text-sm text-slate-500">
              <span className="font-bold">Obs: </span>{pedido.observacoes}
            </div>
          )}
        </div>

        {/* Nota do operador */}
        {pedido.notaOperador && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-sm text-amber-800">
            <span className="font-bold">Mensagem do vendedor: </span>{pedido.notaOperador}
          </div>
        )}

        {/* WhatsApp */}
        {whatsapp && (
          <a
            href={`https://wa.me/${whatsapp.replace(/\D/g, "")}?text=Olá! Tenho uma dúvida sobre o pedido ${pedido.numero}`}
            target="_blank" rel="noopener noreferrer"
            className="flex items-center justify-center gap-3 w-full bg-green-500 hover:bg-green-600 text-white py-4 rounded-2xl font-bold transition-colors"
          >
            <MessageCircle className="h-5 w-5" />
            Falar com o vendedor no WhatsApp
          </a>
        )}

        <p className="text-center text-xs text-slate-400 pb-2">
          Pedido feito em {new Date(pedido.dataPedido).toLocaleString("pt-BR")}
        </p>
      </div>
    </div>
  );
}
