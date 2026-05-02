export const brl = (n: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(n || 0);

export const num = (n: number, d = 2) =>
  new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: d }).format(n || 0);

export const dateBR = (ts: number) =>
  new Date(ts).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });

export const maskPhone = (v: string) => {
  if (!v) return "";
  let r = v.replace(/\D/g, "");
  
  // Se começar com 0, remove
  if (r.startsWith("0")) r = r.substring(1);

  // Se não começar com 55 e tiver algo, adiciona 55
  if (r.length > 0 && !r.startsWith("55")) {
    r = "55" + r;
  }

  // Limita a 13 dígitos (55 + 11)
  r = r.substring(0, 13);

  let parts = [];
  if (r.length > 0) parts.push("+" + r.substring(0, 2));
  if (r.length > 2) parts.push("(" + r.substring(2, 4) + ")");
  
  if (r.length > 4) {
    const rest = r.substring(4);
    if (rest.length > 5) {
      // Formato celular: XXXXX-XXXX
      parts.push(rest.substring(0, 5) + "-" + rest.substring(5));
    } else if (rest.length > 0) {
      // Formato fixo ou parcial: XXXX-XXXX
      if (rest.length > 4) {
        parts.push(rest.substring(0, 4) + "-" + rest.substring(4));
      } else {
        parts.push(rest);
      }
    }
  }
  
  return parts.join(" ");
};

export const unmaskPhone = (v: string) => v.replace(/\D/g, "");

export const maskCPF = (v: string) => {
  let r = v.replace(/\D/g, "").substring(0, 11);
  if (r.length > 9) return r.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  if (r.length > 6) return r.replace(/(\d{3})(\d{3})(\d{3})/, "$1.$2.$3");
  if (r.length > 3) return r.replace(/(\d{3})(\d{3})/, "$1.$2");
  return r;
};

export const maskCNPJ = (v: string) => {
  let r = v.replace(/\D/g, "").substring(0, 14);
  if (r.length > 12) return r.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
  if (r.length > 8) return r.replace(/(\d{2})(\d{3})(\d{3})(\d{4})/, "$1.$2.$3/$4");
  if (r.length > 5) return r.replace(/(\d{2})(\d{3})(\d{3})/, "$1.$2.$3");
  if (r.length > 2) return r.replace(/(\d{2})(\d{3})/, "$1.$2");
  return r;
};

export const maskCEP = (v: string) => {
  let r = v.replace(/\D/g, "").substring(0, 8);
  if (r.length > 5) return r.replace(/(\d{5})(\d{3})/, "$1-$2");
  return r;
};
