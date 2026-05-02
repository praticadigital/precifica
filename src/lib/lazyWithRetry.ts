import { lazy, ComponentType } from "react";

/**
 * Envolve o lazy() do React com uma lógica de retry.
 * Se o carregamento do módulo falhar (comum em novos deploys onde o chunk antigo sumiu),
 * ele tenta recarregar a página uma vez para buscar a versão mais recente.
 */
export const lazyWithRetry = (
  componentImport: () => Promise<{ default: ComponentType<any> }>
) =>
  lazy(async () => {
    const pageHasAlreadyBeenForceRefreshed = JSON.parse(
      window.sessionStorage.getItem("page-has-been-force-refreshed") || "false"
    );

    try {
      const component = await componentImport();
      window.sessionStorage.setItem("page-has-been-force-refreshed", "false");
      return component;
    } catch (error) {
      if (!pageHasAlreadyBeenForceRefreshed) {
        // Assume que o erro pode ser um chunk corrompido ou inexistente após deploy
        window.sessionStorage.setItem("page-has-been-force-refreshed", "true");
        window.location.reload();
        return { default: () => null }; // Placeholder enquanto recarrega
      }

      // Se já recarregamos e continua dando erro, lança o erro original
      throw error;
    }
  });
