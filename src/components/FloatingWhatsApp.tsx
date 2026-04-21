import { MessageCircle } from "lucide-react";

export default function FloatingWhatsApp() {
  const phoneNumber = "5511991327253";
  const message = encodeURIComponent("Olá! Estou usando o Precifica e gostaria de tirar uma dúvida.");

  return (
    <button 
      onClick={() => window.open(`https://wa.me/${phoneNumber}?text=${message}`, "_blank")}
      className="fixed bottom-6 right-6 w-16 h-16 bg-[#25D366] text-white rounded-full flex items-center justify-center shadow-2xl hover:scale-110 active:scale-90 transition-transform z-[100] group"
      aria-label="Contato WhatsApp"
    >
      <MessageCircle className="h-8 w-8 fill-current" />
      <div className="absolute right-20 bg-white text-foreground px-4 py-2 rounded-xl text-xs font-bold shadow-xl opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none border border-border">
        Suporte Precifica
      </div>
    </button>
  );
}
