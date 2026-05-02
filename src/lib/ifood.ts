import { AppConfigSistema } from "./db";

const IFOOD_BASE_URL = "https://merchant-api.ifood.com.br";

export interface IFoodToken {
  accessToken: string;
  expiresIn: number;
}

export interface IFoodEvent {
  id: string;
  code: string;
  fullCode: string;
  orderId: string;
  merchantId: string;
  createdAt: string;
}

export interface IFoodOrder {
  id: string;
  displayId: string;
  createdAt: string;
  orderType: "DELIVERY" | "TAKEOUT";
  orderStatus: string;
  customer: {
    id: string;
    name: string;
    phone: { number: string };
  };
  items: Array<{
    id: string;
    name: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
    options?: Array<{ name: string; quantity: number; price: number }>;
  }>;
  total: {
    subTotal: number;
    deliveryFee: number;
    orderAmount: number;
  };
  delivery: {
    deliveryAddress: {
      streetName: string;
      streetNumber: string;
      neighborhood: string;
      city: string;
      state: string;
      postalCode: string;
      reference?: string;
      coordinates?: { latitude: number; longitude: number };
    };
    preparationStartDateTime?: string; // Para pedidos agendados
  };
  payments: {
    methods: Array<{
      method: string;
      value: number;
      type: "ONLINE" | "OFFLINE";
    }>;
  };
}

export class IFoodClient {
  private config: AppConfigSistema;
  private token: string | null = null;
  private tokenExpiry: number | null = null;

  constructor(config: AppConfigSistema) {
    this.config = config;
  }

  private async getAccessToken(): Promise<string> {
    if (this.token && this.tokenExpiry && Date.now() < this.tokenExpiry) {
      return this.token;
    }

    const response = await fetch(`${IFOOD_BASE_URL}/authentication/v1.0/oauth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grantType: "client_credentials",
        clientId: this.config.ifoodClientId || "",
        clientSecret: this.config.ifoodClientSecret || "",
      }),
    });

    if (!response.ok) {
      throw new Error("Falha na autenticação com iFood");
    }

    const data: IFoodToken = await response.json();
    this.token = data.accessToken;
    this.tokenExpiry = Date.now() + (data.expiresIn * 1000) - 60000; // 1 min buffer
    return this.token;
  }

  async pollEvents(): Promise<IFoodEvent[]> {
    const token = await this.getAccessToken();
    const response = await fetch(`${IFOOD_BASE_URL}/order/v1.0/events:polling`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (response.status === 204) return [];
    if (!response.ok) throw new Error("Erro ao consultar eventos iFood");

    return response.json();
  }

  async acknowledgeEvents(events: { id: string }[]): Promise<void> {
    const token = await this.getAccessToken();
    await fetch(`${IFOOD_BASE_URL}/order/v1.0/events/acknowledgment`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(events),
    });
  }

  async getOrderDetails(orderId: string): Promise<IFoodOrder> {
    const token = await this.getAccessToken();
    const response = await fetch(`${IFOOD_BASE_URL}/order/v1.0/orders/${orderId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) throw new Error(`Erro ao buscar detalhes do pedido ${orderId}`);
    return response.json();
  }

  async confirmOrder(orderId: string): Promise<void> {
    await this.updateStatus(orderId, "confirm");
  }

  async startPreparation(orderId: string): Promise<void> {
    await this.updateStatus(orderId, "startPreparation");
  }

  async readyToPickUp(orderId: string): Promise<void> {
    await this.updateStatus(orderId, "readyToPickUp");
  }

  async dispatch(orderId: string): Promise<void> {
    await this.updateStatus(orderId, "dispatch");
  }

  private async updateStatus(orderId: string, action: string): Promise<void> {
    const token = await this.getAccessToken();
    const response = await fetch(`${IFOOD_BASE_URL}/order/v1.0/orders/${orderId}/${action}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(`Erro ao atualizar status do pedido para ${action}: ${errorData.message || response.statusText}`);
    }
  }
}
