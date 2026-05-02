import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Vendas from "./Vendas";
import Pedidos from "./Pedidos";
import Recebimentos from "./Recebimentos";
import Despesas from "./Despesas";
import Impostos from "./Impostos";
import { ShoppingCart, HandCoins, WalletCards, FileText, ShoppingBag } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export default function FinanceiroHub() {
  const [activeTab, setActiveTab] = useState("vendas");

  const tabs = [
    { id: "vendas", label: "Vendas", icon: ShoppingCart, component: Vendas },
    { id: "entradas", label: "Entradas", icon: HandCoins, component: Recebimentos },
    { id: "saidas", label: "Saídas", icon: WalletCards, component: Despesas },
    { id: "impostos", label: "Impostos", icon: FileText, component: Impostos },
  ];

  return (
    <div className="space-y-6">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid grid-cols-2 md:grid-cols-5 bg-muted/50 p-1 h-auto rounded-xl mb-6 shadow-sm border border-border/40">
          {tabs.map((tab) => (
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
            {tabs.map((tab) => tab.id === activeTab && <tab.component key={tab.id} />)}
          </motion.div>
        </AnimatePresence>
      </Tabs>
    </div>
  );
}
