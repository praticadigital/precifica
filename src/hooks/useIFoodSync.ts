import { useEffect, useRef } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, Pedido, PedidoItem } from "@/lib/db";
import { IFoodClient, IFoodOrder } from "@/lib/ifood";
import { toast } from "sonner";

export function useIFoodSync() {
  const configSistema = useLiveQuery(() => db.configSistema.get("config"), []);
  const pollingInterval = useRef<NodeJS.Timeout | null>(null);
  const isPolling = useRef(false);

  const syncIFood = async () => {
    if (!configSistema?.ifoodEnabled || !configSistema?.ifoodClientId || !configSistema?.ifoodClientSecret) {
      return;
    }

    if (isPolling.current) return;
    isPolling.current = true;

    try {
      const client = new IFoodClient(configSistema);
      const events = await client.pollEvents();

      if (events.length > 0) {
        const eventsToAck: { id: string }[] = [];
        
        for (const event of events) {
          eventsToAck.push({ id: event.id });

          // Só processamos novos pedidos aqui (PLACED)
          // Outros eventos (CANCELLED, CONFIRMED fora do sistema) poderiam ser tratados depois
          if (event.code === "PLACED") {
            const existing = await db.pedidos.where("ifoodOrderId").equals(event.orderId).first();
            if (!existing) {
              const ifoodOrder = await client.getOrderDetails(event.orderId);
              await saveIFoodOrder(ifoodOrder);
              
              // Notificação sonora (opcional: usar a do Pedidos.tsx)
              const settings = await db.config.get("settings");
              if (settings?.notificacaoSomAtivada) {
                const audioUrl = settings.notificacaoSomArquivo || "https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3";
                new Audio(audioUrl).play().catch(() => {});
              }
              
              toast.info(`Novo pedido iFood: #${ifoodOrder.displayId}`, {
                description: `Cliente: ${ifoodOrder.customer.name}`,
                action: {
                  label: "Ver Pedidos",
                  onClick: () => window.location.hash = "#/pedidos"
                }
              });
            }
          }
          
          // Tratamento de cancelamento externo
          if (event.code === "CANCELLED") {
             const p = await db.pedidos.where("ifoodOrderId").equals(event.orderId).first();
             if (p && p.status !== "cancelado") {
                await db.pedidos.update(p.id!, { status: "cancelado", synced: 0 });
                toast.error(`Pedido iFood #${p.ifoodDisplayId} foi CANCELADO pelo cliente/plataforma.`);
             }
          }
        }

        if (eventsToAck.length > 0) {
          await client.acknowledgeEvents(eventsToAck);
        }
      }
    } catch (error) {
      console.error("Erro no polling do iFood:", error);
    } finally {
      isPolling.current = false;
    }
  };

  const saveIFoodOrder = async (order: IFoodOrder) => {
    // Mapear itens do iFood para itens do Precifica
    const items: PedidoItem[] = await Promise.all(order.items.map(async (item) => {
      // Tenta achar o produto pelo nome ou SKU (se tivermos um campo SKU futuramente mais usado)
      const localProd = await db.produtos.where("nome").equals(item.name).first();
      
      return {
        produtoId: localProd?.id || 0, // 0 se não encontrar
        nomeProduto: item.name,
        precoUnitario: item.unitPrice,
        quantidade: item.quantity,
        subtotal: item.totalPrice,
        personalizacao: {
          observacao: item.options?.map(o => `${o.quantity}x ${o.name}`).join(", ")
        }
      };
    }));

    const novoPedido: Pedido = {
      numero: `IFD-${order.displayId}`,
      origem: "ifood",
      ifoodOrderId: order.id,
      ifoodDisplayId: order.displayId,
      status: "novo",
      nomeCliente: order.customer.name,
      telefoneCliente: order.customer.phone.number,
      enderecoEntrega: `${order.delivery.deliveryAddress.streetName}, ${order.delivery.deliveryAddress.streetNumber}`,
      ruaEntrega: order.delivery.deliveryAddress.streetName,
      numeroEntrega: order.delivery.deliveryAddress.streetNumber,
      bairroEntrega: order.delivery.deliveryAddress.neighborhood,
      cidadeEntrega: order.delivery.deliveryAddress.city,
      estadoEntrega: order.delivery.deliveryAddress.state,
      cepEntrega: order.delivery.deliveryAddress.postalCode,
      pontoReferenciaEntrega: order.delivery.deliveryAddress.reference,
      itens: items,
      total: order.total.orderAmount,
      dataPedido: new Date(order.createdAt).getTime(),
      dataEntregaSolicitada: order.delivery.preparationStartDateTime 
        ? new Date(order.delivery.preparationStartDateTime).getTime() 
        : undefined,
      modoRecebimento: order.orderType === "DELIVERY" ? "delivery" : "retirada",
      taxaEntrega: order.total.deliveryFee,
      formaPagamento: order.payments.methods[0]?.method || "Online (iFood)",
      latitudeEntrega: order.delivery.deliveryAddress.coordinates?.latitude,
      longitudeEntrega: order.delivery.deliveryAddress.coordinates?.longitude,
      synced: 0
    };

    await db.pedidos.add(novoPedido);
  };

  useEffect(() => {
    if (configSistema?.ifoodEnabled) {
      // Poll a cada 30 segundos
      pollingInterval.current = setInterval(syncIFood, 30000);
      syncIFood(); // Executa imediato ao ativar
    }

    return () => {
      if (pollingInterval.current) {
        clearInterval(pollingInterval.current);
      }
    };
  }, [configSistema?.ifoodEnabled, configSistema?.ifoodClientId, configSistema?.ifoodClientSecret]);

  return { syncNow: syncIFood };
}
