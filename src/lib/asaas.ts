import { db } from "./db";

const PAYER_DATA = {
  name: "Renato Ivesson Lima da Silva",
  cpfCnpj: "106.714.824-83",
  email: "ti.praticadigital@gmail.com",
  phone: "84986678298",
  mobilePhone: "84986678298"
};

async function getAsaasConfig() {
  const config = await db.configSistema.get("config");
  if (!config?.asaasApiKey) return null;

  const baseUrl = config.sandboxMode !== false 
    ? "https://sandbox.asaas.com/api/v3" 
    : "https://www.asaas.com/api/v3";

  return { baseUrl, apiKey: config.asaasApiKey };
}

export async function criarPagamentoPix(valor: number) {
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
      customer: null, // Verificaremos se precisamos criar um customer ou se podemos passar dados diretos
      name: PAYER_DATA.name,
      cpfCnpj: PAYER_DATA.cpfCnpj,
      email: PAYER_DATA.email,
      phone: PAYER_DATA.phone,
      value: valor,
      dueDate: new Date(Date.now() + 86400000).toISOString().split('T')[0], // 1 dia de validade
      description: "Renovação Precifica - Sistema de Gestão"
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
  // Status possíveis: RECEIVED, CONFIRMED, OVERDUE, etc.
  return data.status;
}

export async function testarConexaoAsaas(apiKey: string, isSandbox: boolean) {
  const baseUrl = isSandbox
    ? "https://sandbox.asaas.com/api/v3"
    : "https://www.asaas.com/api/v3";

  try {
    const response = await fetch(`${baseUrl}/accounts`, {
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
