const demoDate = Date.UTC(2026, 11, 7, 12);

export const channels = [
  { id: "ml", name: "Mercado Livre", label: "Mercado Livre", color: "#e6b623", background: "#fff3b5", mark: "ML", status: "Online" },
  { id: "sh", name: "Shopee", label: "Shopee", color: "#ef6a4b", background: "#ffede7", mark: "S", status: "Online" },
  { id: "direct", name: "Venda direta", label: "Loja própria", color: "#5e73cf", background: "#edf0ff", mark: "VD", status: "Sincronizando" },
  { id: "am", name: "Amazon", label: "Amazon", color: "#b27523", background: "#fff2db", mark: "a", status: "Erro de token" },
  { id: "tt", name: "TikTok Shop", label: "TikTok Shop", color: "#283044", background: "#ecedf0", mark: "TT", status: "Desconectado" },
  { id: "shein", name: "Shein", label: "Shein", color: "#171c25", background: "#ededef", mark: "SH", status: "Desconectado" },
  { id: "nuvem", name: "Nuvemshop", label: "Nuvemshop", color: "#2357cb", background: "#e9f0ff", mark: "N", status: "Desconectado" },
];

const catalog = [
  ["Fone Bluetooth Pulse", "FON-PLS-01", 4, 10, 51.8, 6],
  ["Garrafa Térmica 500 ml", "GAR-TRM-500", 7, 12, 24, 3],
  ["Mochila Urbana", "MOC-URB-24", 0, 8, 74.5, 2],
  ["Suporte de Mesa Articulado", "SUP-MES-02", 5, 10, 26.9, 1],
  ["Hub USB-C 6 em 1", "HUB-USC-06", 38, 10, 52, 3],
  ["Carregador Fast Charge", "CAR-FTC-20", 56, 15, 21, 4],
  ["Mouse Sem Fio Nova", "MOU-NOV-01", 62, 15, 36, 6],
  ["Teclado Compacto Atlas", "TEC-ATL-01", 28, 8, 68.9, 2],
];

export const demoProducts = catalog.map(([nome, sku, saldo, estoqueMinimo, custo, giro], index) => ({
  id: `demo-${index}`, nome, sku, saldo, estoqueMinimo, custo, giro,
  ativo: true, estoqueBaixo: saldo <= estoqueMinimo,
}));

export const demoListings = [
  { id: "listing-1", channel: "ml", name: "Kit 2 × Fone Bluetooth Pulse", sku: "FON-PLS-01", units: 2 },
  { id: "listing-2", channel: "sh", name: "Garrafa Térmica 500 ml", sku: "GAR-TRM-500", units: 1 },
  { id: "listing-3", channel: "direct", name: "Kit 3 × Carregador Fast Charge", sku: "CAR-FTC-20", units: 3 },
];

export const demoMovements = [
  { id: "movement-1", produtoId: "demo-0", tipo: "SAIDA", quantidade: 2, saldoApos: 4, motivo: "Venda no balcão", criadoEm: new Date(demoDate - 3600000).toISOString() },
  { id: "movement-2", produtoId: "demo-4", tipo: "ENTRADA", quantidade: 12, saldoApos: 38, motivo: "Reposição do fornecedor", criadoEm: new Date(demoDate - 7200000).toISOString() },
];

const trend = [0.57, 0.77, 0.68, 0.93, 0.77, 1.06, 1.17];
const salesChannels = ["ml", "sh", "direct", "am"];
export const orders = Array.from({ length: 30 }, (_, day) =>
  salesChannels.flatMap((channel, channelIndex) => {
    const count = Math.round([12, 8, 5, 3][channelIndex] * trend[day % 7] + (day % 4));
    return Array.from({ length: count }, (_, index) => {
      const product = catalog[(index + channelIndex * 2 + day) % catalog.length];
      const quantity = index % 8 === 0 ? 2 : 1;
      const revenue = (product[4] * 1.7 + 8.9) * quantity;
      return {
        id: 8750 - day * 100 - index * 4 - channelIndex,
        channel, product: product[0], day, revenue, quantity,
        cost: product[4] * quantity,
        margin: revenue * (1 - [0.16, 0.18, 0.05, 0.15][channelIndex]) - product[4] * quantity,
        time: demoDate - day * 86400000 - index * 480000 - channelIndex * 90000,
      };
    });
  })
).flat().sort((a, b) => b.time - a.time);

export function demoSales(period, channel) {
  const selected = orders.filter((order) => order.day < period && (channel === "all" || order.channel === channel));
  const bucketSize = period === 7 ? 1 : period === 14 ? 2 : 3;
  const groupCount = Math.ceil(period / bucketSize);
  const days = Array.from({ length: groupCount }, (_, index) => {
    const start = (groupCount - 1 - index) * bucketSize;
    const label = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", timeZone: "UTC" })
      .format(demoDate - start * 86400000).replace(" de ", " ").replace(".", "");
    const bucket = selected.filter((order) => order.day >= start && order.day < start + bucketSize);
    const bars = salesChannels.map((id) => {
      const items = bucket.filter((order) => order.channel === id);
      return { id, revenue: items.reduce((sum, order) => sum + order.revenue, 0), count: items.length };
    });
    return { label, bars };
  });
  return {
    selected,
    days,
    revenue: selected.reduce((sum, order) => sum + order.revenue, 0),
    cost: selected.reduce((sum, order) => sum + order.cost, 0),
    margin: selected.reduce((sum, order) => sum + order.margin, 0),
  };
}
