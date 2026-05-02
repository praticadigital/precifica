import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Producao from "./Producao";
import Insumos from "./Insumos";
import Produtos from "./Produtos";
import Avarias from "./Avarias";
import { Factory, Package, BookOpen, AlertTriangle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export default function ProducaoHub() {
  const userStr = localStorage.getItem("precifica_user");
  const user = userStr ? JSON.parse(userStr) : null;
  const perms = user?.modulos_acesso || [];
  const isPrivileged = ["admin", "master"].includes(user?.role || "");

  const allTabs = [
    { id: "producao", label: "Produção", icon: Factory, component: Producao },
    { id: "materiais", label: "Insumos", icon: Package, component: Insumos },
    { id: "catalogo", label: "Catálogo", icon: BookOpen, component: Produtos },
    { id: "perdas", label: "Perdas", icon: AlertTriangle, component: Avarias },
  ];

  const allowedTabs = allTabs.filter(t => isPrivileged || perms.includes(t.id));
  const [activeTab, setActiveTab] = useState(allowedTabs[0]?.id || "producao");

  if (allowedTabs.length === 0) {
    return <div className="p-12 text-center text-muted-foreground">Você não tem acesso a nenhum módulo deste hub.</div>;
  }

  return (
    <div className="space-y-6">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className={`grid grid-cols-2 md:grid-cols-${allowedTabs.length} bg-muted/50 p-1 h-auto rounded-xl mb-6 shadow-sm border border-border/40`}>
          {allowedTabs.map((tab) => (
            <TabsTrigger 
              key={tab.id} 
              value={tab.id}
              className="flex items-center gap-2 py-3 rounded-lg data-[state=active]:bg-card data-[state=active]:shadow-sm transition-all"
            >
              <tab.icon className="h-4 w-4" />
              <span className="font-semibold">{tab.label}</span>
            </TabsTrigger>
          ))}
        </TabsList>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="outline-none"
          >
            {allowedTabs.map((tab) => tab.id === activeTab && <tab.component key={tab.id} />)}
          </motion.div>
        </AnimatePresence>
      </Tabs>
    </div>
  );
}
