export async function request(path, method = "GET", data) {
  const options = { method, cache: "no-store" };
  if (data) {
    options.headers = { "Content-Type": "application/json" };
    options.body = JSON.stringify(data);
  }
  let response;
  try {
    response = await fetch(`/api/${path}`, options);
  } catch {
    throw new Error("Sem conexão com o Estoquei. Tente novamente.");
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result.detail || "Não foi possível concluir a operação.");
    error.status = response.status;
    if ((error.status === 401 || error.status === 423) && path !== "sessao") {
      window.dispatchEvent(new CustomEvent("estoquei:session-expired", { detail: error.message }));
    }
    throw error;
  }
  return result;
}

export async function allProducts(active = true, employee = false) {
  const query = employee ? "produtos/operacao?size=100" : `produtos?ativo=${active}&size=100`;
  const first = await request(query);
  const products = [...first.items];
  for (let page = 1; page < first.totalPages; page++) {
    const result = await request(`${query}&page=${page}`);
    products.push(...result.items);
  }
  return products;
}

export const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const number = new Intl.NumberFormat("pt-BR");
export const time = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
export const dateTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });
