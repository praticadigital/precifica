import { Suspense } from "react";
import { lazyWithRetry as lazy } from "@/lib/lazyWithRetry";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, useLocation, Navigate } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import AppLayout from "@/components/AppLayout";
import { AuthGuard, RoleGuard, GuestGuard } from "@/components/AuthGuard";
import { AnimatePresence, motion } from "framer-motion";
import PageTransition from "./components/PageTransition";
import FloatingWhatsApp from "./components/FloatingWhatsApp";

// Lazy loading pages
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Insumos = lazy(() => import("./pages/Insumos"));
const Producao = lazy(() => import("./pages/Producao"));
const Revenda = lazy(() => import("./pages/Revenda"));
const Produtos = lazy(() => import("./pages/Produtos"));
const Vendas = lazy(() => import("./pages/Vendas"));
const Avarias = lazy(() => import("./pages/Avarias"));
const Auditoria = lazy(() => import("./pages/Auditoria"));
const Despesas = lazy(() => import("./pages/Despesas"));
const Recebimentos = lazy(() => import("./pages/Recebimentos"));
const Clientes = lazy(() => import("./pages/Clientes"));
const Ajustes = lazy(() => import("./pages/Ajustes"));
const Login = lazy(() => import("./pages/Login"));
const Landing = lazy(() => import("./pages/Landing"));
const Cadastro = lazy(() => import("./pages/Cadastro"));
const AdminMaster = lazy(() => import("./pages/AdminMaster"));
const GerenciarUsuarios = lazy(() => import("./pages/GerenciarUsuarios"));
const Solicitacoes = lazy(() => import("./pages/Solicitacoes"));
const Impostos = lazy(() => import("./pages/Impostos"));
const Termos = lazy(() => import("./pages/Termos"));
const Privacidade = lazy(() => import("./pages/Privacidade"));
const NotFound = lazy(() => import("./pages/NotFound"));

const LojaPublica = lazy(() => import("./pages/LojaPublica"));
const AcompanharPedido = lazy(() => import("./pages/AcompanharPedido"));
const Pedidos = lazy(() => import("./pages/Pedidos"));
const Aprendizado = lazy(() => import("./pages/Aprendizado"));

const queryClient = new QueryClient();

const LoadingBar = () => (
  <motion.div
    initial={{ width: "0%", opacity: 1 }}
    animate={{ width: "100%", opacity: 0 }}
    transition={{ duration: 0.5, ease: "easeInOut" }}
    className="fixed top-0 left-0 h-1 bg-primary z-[9999]"
  />
);

const AnimatedRoutes = () => {
  const location = useLocation();
  
  return (
    <Routes location={location}>
      {/* Rotas Públicas */}
      <Route path="/" element={
        localStorage.getItem("precifica_user") || localStorage.getItem("precifica_demo_active") === "true" 
          ? <Navigate to="/dashboard" replace /> 
          : <PageTransition><Landing /></PageTransition>
      } />
      <Route path="/termos" element={<PageTransition><Termos /></PageTransition>} />
      <Route path="/privacidade" element={<PageTransition><Privacidade /></PageTransition>} />
      <Route path="/loja/:slug" element={<PageTransition><LojaPublica /></PageTransition>} />
      <Route path="/pedido/:numero" element={<PageTransition><AcompanharPedido /></PageTransition>} />
      
      <Route element={<GuestGuard />}>
        <Route path="/login" element={<PageTransition><Login /></PageTransition>} />
        <Route path="/cadastrar" element={<PageTransition><Cadastro /></PageTransition>} />
      </Route>

      {/* Rotas Protegidas (Geral) - Captura qualquer caminho para manter a URL oculta */}
      <Route element={<AuthGuard />}>
        <Route element={<AppLayout />}>
          <Route path="*" element={<div />} />
        </Route>
      </Route>

      <Route path="*" element={<PageTransition><NotFound /></PageTransition>} />
    </Routes>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <FloatingWhatsApp />
        <Suspense fallback={<LoadingBar />}>
          <AnimatedRoutes />
        </Suspense>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
