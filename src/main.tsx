import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

// O Vite PWA gerencia o registro do Service Worker automaticamente via vite.config.ts


createRoot(document.getElementById("root")!).render(<App />);
