import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import AppLayout from "@/components/AppLayout";
import { AuthGuard, RoleGuard, GuestGuard } from "@/components/AuthGuard";

import Dashboard from "./pages/Dashboard";
import Insumos from "./pages/Insumos";
import Producao from "./pages/Producao";
import FloatingWhatsApp from "./components/FloatingWhatsApp";

import Produtos from "./pages/Produtos";
import Vendas from "./pages/Vendas";
import Avarias from "./pages/Avarias";
import Auditoria from "./pages/Auditoria";
import Despesas from "./pages/Despesas";
import Recebimentos from "./pages/Recebimentos";
import Clientes from "./pages/Clientes";
import Ajustes from "./pages/Ajustes";
import Login from "./pages/Login";
import Landing from "./pages/Landing";
import Cadastro from "./pages/Cadastro";
import AdminMaster from "./pages/AdminMaster";
import GerenciarUsuarios from "./pages/GerenciarUsuarios";
import Impostos from "./pages/Impostos";
import Termos from "./pages/Termos";
import Privacidade from "./pages/Privacidade";
import NotFound from "./pages/NotFound.tsx";



const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <FloatingWhatsApp />
        <Routes>

          {/* Rotas Públicas */}
          <Route path="/" element={<Landing />} />
          <Route path="/termos" element={<Termos />} />
          <Route path="/privacidade" element={<Privacidade />} />
          
          <Route element={<GuestGuard />}>

            <Route path="/login" element={<Login />} />
            <Route path="/cadastrar" element={<Cadastro />} />
          </Route>


          {/* Rotas Protegidas (Geral) */}
          <Route element={<AuthGuard />}>
            <Route element={<AppLayout />}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/vendas" element={<Vendas />} />
              <Route path="/producao" element={<Producao />} />
              
              {/* Rotas apenas para ADMIN e MASTER */}
              <Route element={<RoleGuard allowedRoles={["admin", "master"]} />}>
                <Route path="/insumos" element={<Insumos />} />
                <Route path="/produtos" element={<Produtos />} />
                <Route path="/avarias" element={<Avarias />} />
                <Route path="/auditoria" element={<Auditoria />} />
                <Route path="/despesas" element={<Despesas />} />
                <Route path="/recebimentos" element={<Recebimentos />} />
                <Route path="/clientes" element={<Clientes />} />
                <Route path="/impostos" element={<Impostos />} />
                <Route path="/ajustes" element={<Ajustes />} />
                <Route path="/usuarios" element={<GerenciarUsuarios />} />
              </Route>

              {/* Rota exclusiva MASTER */}
              <Route element={<RoleGuard allowedRoles={["master"]} />}>
                <Route path="/master" element={<AdminMaster />} />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>

      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
