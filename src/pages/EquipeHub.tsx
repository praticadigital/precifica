import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import GerenciarUsuarios from "./GerenciarUsuarios";
import Clientes from "./Clientes";
import Solicitacoes from "./Solicitacoes";
import Auditoria from "./Auditoria";
import { UserCheck, Users, BellDot, ScanSearch } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export default function EquipeHub() {
  const [activeTab, setActiveTab] = useState("equipe");

  const tabs = [
    { id: "equipe", label: "Colaboradores", icon: UserCheck, component: GerenciarUsuarios },
    { id: "clientes", label: "Clientes", icon: Users, component: Clientes },
    { id: "solicitacoes", label: "Solicitações", icon: BellDot, component: Solicitacoes },
    { id: "historico", label: "Auditoria", icon: ScanSearch, component: Auditoria },
  ];

  return (
    <div className="space-y-6">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid grid-cols-2 md:grid-cols-4 bg-muted/50 p-1 h-auto rounded-xl mb-6 shadow-sm border border-border/40">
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
