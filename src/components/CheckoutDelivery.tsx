import { useState, useMemo } from "react";
import { LojaConfig, PedidoItem } from "@/lib/db";
import { motion } from "framer-motion";
import {
  ArrowLeft, User, Phone, MapPin, MessageSquare, Clock,
  ChevronRight, Loader2, Truck, Store, CreditCard, Banknote,
  QrCode, CheckCircle2, Search
} from "lucide-react";
import { maskPhone, maskCEP } from "@/lib/format";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { geocodeAddress, calculateDistance, isPointInPolygon } from "@/lib/geoUtils";

interface CheckoutDeliveryProps {
  cart: PedidoItem[];
  cartTotal: number;
  lojaConfig: LojaConfig;
  branding: { brandColor?: string } | null;
  onBack: () => void;
  onSubmit: (data: CheckoutData) => void;
  submitting: boolean;
}

export interface CheckoutData {
  nome: string;
  telefone: string;
  modoRecebimento: "delivery" | "retirada";
  rua?: string;
  numero?: string;
  bairro?: string;
  complemento?: string;
  cep?: string;
  observacoes?: string;
  formaPagamento?: string;
  trocoPara?: number;
  taxaEntrega: number;
}

function formatBRL(v: number) {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function CheckoutDelivery({
  cart, cartTotal, lojaConfig, branding, onBack, onSubmit, submitting
}: CheckoutDeliveryProps) {
  const primaryColor = branding?.brandColor || "#10b981";
  const modoEntrega = lojaConfig.modoEntrega || "ambos";

  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [modo, setModo] = useState<"delivery" | "retirada">(
    modoEntrega === "retirada" ? "retirada" : "delivery"
  );
  const [rua, setRua] = useState("");
  const [numero, setNumero] = useState("");
  const [bairro, setBairro] = useState("");
  const [complemento, setComplemento] = useState("");
  const [cep, setCep] = useState("");
  const [observacoes, setObservacoes] = useState("");
  const [formaPagamento, setFormaPagamento] = useState("");
  const [trocoPara, setTrocoPara] = useState<number | undefined>();
  const [distanciaKm, setDistanciaKm] = useState<number>(0);

  const [geocoding, setGeocoding] = useState(false);
  const [detectedLat, setDetectedLat] = useState<number | null>(null);
  const [detectedLng, setDetectedLng] = useState<number | null>(null);
  const [verifiedNeighborhood, setVerifiedNeighborhood] = useState("");

  const handleVerifyAddress = async () => {
    if (!rua || !numero) return toast.error("Informe rua e número.");
    setGeocoding(true);
    const query = `${rua}, ${numero}, ${bairro}, ${lojaConfig.cidadeLoja || ""}`;
    const res = await geocodeAddress(query);
    if (res) {
      setDetectedLat(res.lat);
      setDetectedLng(res.lng);
      setVerifiedNeighborhood(res.neighborhood || bairro);
      
      if (lojaConfig.latLoja && lojaConfig.lngLoja) {
        const dist = calculateDistance(lojaConfig.latLoja, lojaConfig.lngLoja, res.lat, res.lng);
        setDistanciaKm(dist);
      }
      toast.success("Endereço localizado!");
    } else {
      toast.error("Não encontramos este endereço. Verifique se está correto.");
    }
    setGeocoding(false);
  };

  // Taxa de entrega baseada na configuração
  const taxaEntrega = useMemo(() => {
    if (modo === "retirada") return 0;
    
    // Modo Mapa/Raio
    if (lojaConfig.modoTaxaEntrega === "raio" && detectedLat && detectedLng && lojaConfig.zonasRaio) {
      for (const zona of lojaConfig.zonasRaio) {
        if (zona.tipo === 'raio' && zona.centro) {
          const dist = calculateDistance(zona.centro.lat, zona.centro.lng, detectedLat, detectedLng);
          if (dist <= (zona.raioKm || 0)) return zona.taxa;
        } else if (zona.tipo === 'poligono' && zona.pontos) {
          if (isPointInPolygon(detectedLat, detectedLng, zona.pontos)) return zona.taxa;
        }
      }
    }

    // Modo Bairro
    if (lojaConfig.modoTaxaEntrega === "bairro" && (verifiedNeighborhood || bairro) && lojaConfig.taxasPorBairro) {
      const bNome = (verifiedNeighborhood || bairro).toLowerCase().trim();
      const found = lojaConfig.taxasPorBairro.find(
        t => t.bairro.toLowerCase().trim() === bNome
      );
      if (found) return found.taxa;
    }
    
    // Modo Distância (KM)
    if (lojaConfig.modoTaxaEntrega === "distancia" && distanciaKm > 0) {
      const base = lojaConfig.taxaEntregaBase || 0;
      const adicional = (lojaConfig.taxaPorKm || 0) * distanciaKm;
      return base + adicional;
    }

    return lojaConfig.taxaEntregaBase || 0;
  }, [modo, bairro, verifiedNeighborhood, distanciaKm, detectedLat, detectedLng, lojaConfig]);

  const totalFinal = cartTotal + taxaEntrega;

  const formas = lojaConfig.formasPagamento || ["Dinheiro", "PIX", "Cartão"];
  const modoPagamento = lojaConfig.modoPagamento || "entrega";

  const formaIcons: Record<string, any> = {
    "Dinheiro": Banknote,
    "PIX": QrCode,
    "Cartão": CreditCard,
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (modo === "delivery" && (!detectedLat && lojaConfig.modoTaxaEntrega !== "bairro")) {
       return toast.error("Verifique o endereço para calcular a taxa corretamente.");
    }
    onSubmit({
      nome: nome.trim(),
      telefone: telefone.trim(),
      modoRecebimento: modo,
      rua: rua.trim() || undefined,
      numero: numero.trim() || undefined,
      bairro: bairro.trim() || undefined,
      complemento: complemento.trim() || undefined,
      cep: cep.trim() || undefined,
      observacoes: observacoes.trim() || undefined,
      formaPagamento: formaPagamento || undefined,
      trocoPara,
      taxaEntrega,
    });
  };

  // Tempo estimado
  const tempoEstimado = lojaConfig.tempoMedioPreparoMin || 30;

  return (
    <motion.div
      initial={{ opacity: 0, x: 50 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -50 }}
      className="min-h-screen bg-[#F8FAFC]"
    >
      {/* Header nativo mobile */}
      <header className="sticky top-0 bg-white/90 backdrop-blur-xl border-b border-slate-100 px-4 py-3 flex items-center gap-3 z-20 safe-area-top">
        <button onClick={onBack} className="p-2.5 hover:bg-slate-100 rounded-xl transition-colors active:scale-95">
          <ArrowLeft className="h-5 w-5 text-slate-600" />
        </button>
        <h1 className="font-black text-lg text-slate-900">Finalizar Pedido</h1>
      </header>

      <form onSubmit={handleSubmit} className="max-w-xl mx-auto p-4 pb-32 space-y-5">

        {/* Modo: Delivery ou Retirada */}
        {modoEntrega === "ambos" && (
          <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm">
            <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-3">
              Como deseja receber?
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setModo("delivery")}
                className={`p-4 rounded-xl border-2 text-center transition-all ${
                  modo === "delivery" ? "border-current shadow-md" : "border-slate-100"
                }`}
                style={modo === "delivery" ? { borderColor: primaryColor, backgroundColor: primaryColor + "08" } : {}}
              >
                <Truck className="h-6 w-6 mx-auto mb-2" style={modo === "delivery" ? { color: primaryColor } : { color: "#94a3b8" }} />
                <p className="font-black text-sm">Delivery</p>
                <p className="text-[10px] text-slate-400 mt-0.5">Receba em casa</p>
              </button>
              <button
                type="button"
                onClick={() => setModo("retirada")}
                className={`p-4 rounded-xl border-2 text-center transition-all ${
                  modo === "retirada" ? "border-current shadow-md" : "border-slate-100"
                }`}
                style={modo === "retirada" ? { borderColor: primaryColor, backgroundColor: primaryColor + "08" } : {}}
              >
                <Store className="h-6 w-6 mx-auto mb-2" style={modo === "retirada" ? { color: primaryColor } : { color: "#94a3b8" }} />
                <p className="font-black text-sm">Retirada</p>
                <p className="text-[10px] text-slate-400 mt-0.5">Retire na loja</p>
              </button>
            </div>
          </div>
        )}

        {/* Dados pessoais */}
        <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm space-y-4">
          <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
            <User className="h-3 w-3" /> Seus Dados
          </h3>
          <div className="relative">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input required value={nome} onChange={e => setNome(e.target.value)}
              className="w-full pl-10 pr-4 h-12 bg-slate-50 border-none rounded-xl text-sm focus:ring-2 transition-all outline-none"
              style={{ "--tw-ring-color": primaryColor } as any}
              placeholder="Seu nome" />
          </div>
          <div className="relative">
            <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input required value={telefone} onChange={e => setTelefone(maskPhone(e.target.value))}
              className="w-full pl-10 pr-4 h-12 bg-slate-50 border-none rounded-xl text-sm focus:ring-2 transition-all outline-none"
              style={{ "--tw-ring-color": primaryColor } as any}
              placeholder="(00) 00000-0000" type="tel" />
          </div>
        </div>

        {/* Endereço (só delivery) */}
        {modo === "delivery" && (
          <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm space-y-4">
            <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
              <MapPin className="h-3 w-3" /> Endereço de Entrega
            </h3>
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2 relative">
                <input required value={rua} onChange={e => { setRua(e.target.value); setDetectedLat(null); }}
                  className="w-full px-3 h-12 bg-slate-50 border-none rounded-xl text-sm focus:ring-2 transition-all outline-none"
                  style={{ "--tw-ring-color": primaryColor } as any}
                  placeholder="Rua / Avenida" />
              </div>
              <input required value={numero} onChange={e => { setNumero(e.target.value); setDetectedLat(null); }}
                className="w-full px-3 h-12 bg-slate-50 border-none rounded-xl text-sm focus:ring-2 transition-all outline-none"
                style={{ "--tw-ring-color": primaryColor } as any}
                placeholder="Nº" />
            </div>

            <div className="relative">
              <input required value={bairro} onChange={e => { setBairro(e.target.value); setDetectedLat(null); }}
                className="w-full px-3 h-12 bg-slate-50 border-none rounded-xl text-sm focus:ring-2 transition-all outline-none"
                style={{ "--tw-ring-color": primaryColor } as any}
                placeholder="Bairro" />
            </div>

            <div className="flex gap-2">
              <input value={cep} onChange={e => setCep(maskCEP(e.target.value))}
                className="flex-1 px-3 h-12 bg-slate-50 border-none rounded-xl text-sm focus:ring-2 transition-all outline-none"
                style={{ "--tw-ring-color": primaryColor } as any}
                placeholder="CEP (opcional)" />
                
              <Button 
                type="button" 
                onClick={handleVerifyAddress}
                disabled={geocoding || !rua || !numero}
                className="h-12 rounded-xl px-4 font-black text-xs uppercase"
                style={{ backgroundColor: primaryColor }}
              >
                {geocoding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4 mr-2" />}
                Verificar
              </Button>
            </div>

            <input value={complemento} onChange={e => setComplemento(e.target.value)}
              className="w-full px-3 h-12 bg-slate-50 border-none rounded-xl text-sm focus:ring-2 transition-all outline-none"
              style={{ "--tw-ring-color": primaryColor } as any}
              placeholder="Complemento (apt, bloco...)" />

            {detectedLat && (
              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-100 animate-in fade-in zoom-in duration-300">
                 <div className="flex items-center gap-2 text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" />
                    <span className="text-xs font-bold uppercase">Endereço Validado</span>
                 </div>
                 {distanciaKm > 0 && (
                   <p className="text-[10px] text-emerald-600 font-bold mt-1 uppercase italic">
                     Distância estimada: {distanciaKm.toFixed(1)} KM
                   </p>
                 )}
              </div>
            )}
          </div>
        )}

        {/* Forma de pagamento */}
        {modoPagamento !== "online" && (
          <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm space-y-3">
            <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
              <CreditCard className="h-3 w-3" /> Pagamento na Entrega
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {formas.map(forma => {
                const Icon = formaIcons[forma] || CreditCard;
                const active = formaPagamento === forma;
                return (
                  <button
                    key={forma}
                    type="button"
                    onClick={() => setFormaPagamento(forma)}
                    className={`p-3 rounded-xl border-2 text-center transition-all ${
                      active ? "border-current" : "border-slate-100"
                    }`}
                    style={active ? { borderColor: primaryColor, backgroundColor: primaryColor + "08" } : {}}
                  >
                    <Icon className="h-5 w-5 mx-auto mb-1" style={active ? { color: primaryColor } : { color: "#94a3b8" }} />
                    <p className="text-[10px] font-black">{forma}</p>
                  </button>
                );
              })}
            </div>
            {formaPagamento === "Dinheiro" && (
              <div className="relative">
                <Banknote className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="number"
                  value={trocoPara || ""}
                  onChange={e => setTrocoPara(e.target.value ? Number(e.target.value) : undefined)}
                  className="w-full pl-10 pr-4 h-12 bg-slate-50 border-none rounded-xl text-sm focus:ring-2 transition-all outline-none"
                  style={{ "--tw-ring-color": primaryColor } as any}
                  placeholder="Troco para quanto? (R$)"
                />
              </div>
            )}
          </div>
        )}

        {/* Observações */}
        <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm">
          <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 flex items-center gap-1.5">
            <MessageSquare className="h-3 w-3" /> Observações
          </h3>
          <textarea
            value={observacoes}
            onChange={e => setObservacoes(e.target.value)}
            placeholder="Alguma instrução especial para a entrega?"
            className="w-full h-16 p-3 bg-slate-50 border-none rounded-xl text-sm resize-none outline-none focus:ring-2"
            style={{ "--tw-ring-color": primaryColor } as any}
          />
        </div>

        {/* Resumo */}
        <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm">
          <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-3">Resumo</h3>
          <div className="space-y-2">
            {cart.map(item => (
              <div key={item.produtoId} className="flex justify-between text-sm">
                <span className="text-slate-600">{item.quantidade}× {item.nomeProduto}</span>
                <span className="font-bold text-slate-900">{formatBRL(item.subtotal)}</span>
              </div>
            ))}
          </div>
          <div className="border-t border-slate-100 mt-3 pt-3 space-y-1">
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Subtotal</span>
              <span className="font-bold">{formatBRL(cartTotal)}</span>
            </div>
            {modo === "delivery" && (
              <div className="flex justify-between text-sm">
                <span className="text-slate-500">Taxa de entrega</span>
                <span className="font-bold" style={{ color: taxaEntrega > 0 ? primaryColor : "#22c55e" }}>
                  {taxaEntrega > 0 ? formatBRL(taxaEntrega) : "Grátis"}
                </span>
              </div>
            )}
            <div className="flex justify-between text-lg font-black pt-2 border-t border-slate-100">
              <span>Total</span>
              <span style={{ color: primaryColor }}>{formatBRL(totalFinal)}</span>
            </div>
          </div>

          {/* Tempo estimado */}
          <div className="flex items-center gap-2 mt-4 p-3 rounded-xl" style={{ backgroundColor: primaryColor + "08" }}>
            <Clock className="h-4 w-4" style={{ color: primaryColor }} />
            <p className="text-xs font-bold" style={{ color: primaryColor }}>
              {modo === "delivery"
                ? `Entrega estimada em ~${tempoEstimado + 15} minutos`
                : `Pronto para retirada em ~${tempoEstimado} minutos`}
            </p>
          </div>
        </div>
      </form>

      {/* Botão fixo no rodapé */}
      <div className="fixed bottom-0 inset-x-0 p-4 bg-white/90 backdrop-blur-xl border-t border-slate-100 safe-area-bottom z-30">
        <button
          onClick={handleSubmit as any}
          disabled={submitting || !nome.trim() || !telefone.trim() || (modo === "delivery" && (!rua.trim() || !bairro.trim()))}
          className="w-full h-14 text-white rounded-2xl font-black text-base transition-all shadow-xl active:scale-95 disabled:opacity-40 flex items-center justify-center gap-2"
          style={{ backgroundColor: primaryColor, boxShadow: `0 10px 30px ${primaryColor}40` }}
        >
          {submitting ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <>
              Confirmar Pedido · {formatBRL(totalFinal)}
              <ChevronRight className="h-5 w-5" />
            </>
          )}
        </button>
      </div>
    </motion.div>
  );
}
