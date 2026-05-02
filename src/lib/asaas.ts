import { db } from "./db";

const BASE_URL = "https://www.asaas.com/api/v3";

async function getAsaasConfig() {
  const config = await db.configSistema.get("config");
  if (!config?.asaasApiKey) return null;
  return { baseUrl: BASE_URL, apiKey: config.asaasApiKey };
}

export interface PayerData {
  name: string;
  cpfCnpj: string;
  email: string;
  phone: string;
}

export async function criarPagamentoPix(valor: number, payer: PayerData, description = "Venda Precifica") {
  const config = await getAsaasConfig();
  if (!config) throw new Error("Chave de API do Asaas não configurada.");

  // 1. Criar o pagamento
  const response = await fetch(`${config.baseUrl}/payments`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "access_token": config.apiKey
    },
    body: JSON.stringify({
      billingType: "PIX",
      customer: null,
      name: payer.name,
      cpfCnpj: payer.cpfCnpj,
      email: payer.email,
      phone: payer.phone,
      value: valor,
      dueDate: new Date(Date.now() + 86400000).toISOString().split('T')[0], // 1 dia de validade
      description: description
    })
  });

  const data = await response.json();
  if (!response.ok) throw new Error(data.errors?.[0]?.description || "Erro ao criar pagamento no Asaas");

  // 2. Obter QR Code
  const qrResponse = await fetch(`${config.baseUrl}/payments/${data.id}/pixQrCode`, {
    headers: { "access_token": config.apiKey }
  });
  
  const qrData = await qrResponse.json();
  
  return {
    paymentId: data.id,
    encodedImage: qrData.encodedImage, // Base64
    payload: qrData.payload, // Copia e cola
    expirationDate: qrData.expirationDate
  };
}

export async function verificarStatusPagamento(paymentId: string) {
  const config = await getAsaasConfig();
  if (!config) return null;

  const response = await fetch(`${config.baseUrl}/payments/${paymentId}`, {
    headers: { "access_token": config.apiKey }
  });

  const data = await response.json();
  return data.status;
}

export async function testarConexaoAsaas(apiKey: string, _isSandbox: boolean) {
  // Ignora o parâmetro _isSandbox e usa sempre produção
  try {
    const response = await fetch(`${BASE_URL}/accounts`, {
      headers: {
        "access_token": apiKey,
      },
    });

    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.errors?.[0]?.description || "Chave de API inválida ou sem permissão.");
    }

    return true;
  } catch (e: any) {
    throw new Error(e.message || "Erro de rede ao tentar conectar com Asaas");
  }
}
