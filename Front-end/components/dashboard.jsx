import { useState } from "react";
import {
  Activity, ArrowDownLeft, ArrowRight, ArrowUpRight, BarChart3, CalendarDays, Check,
  ChevronDown, CircleDollarSign, Layers, Package, ShoppingBag, TriangleAlert,
} from "lucide-react";
import { channels, demoSales } from "../lib/demo";
import { currency, dateTime, number, time } from "../lib/api";

export function ChannelMark({ id }) {
  const channel = channels.find((item) => item.id === id);
  if (!channel) return null;
  return <span className="channel-mark" style={{ background: channel.background, color: channel.color }} aria-hidden="true">{channel.mark}</span>;
}

export function EmptyState({ icon: Icon = Package, title, detail, action }) {
  return <div className="empty">
    <span className="empty-icon"><Icon size={22} /></span>
    <strong>{title}</strong>
    {detail && <p>{detail}</p>}
    {action}
  </div>;
}

export function SalesRows({ orders, full = false }) {
  return <div className="feed">
    {orders.map((order) => <div className="feed-row" key={order.id}>
      <ChannelMark id={order.channel} />
      <div className="row-main"><strong>{full ? order.product : `Pedido #${order.id}`}</strong>
        <small>{channels.find((channel) => channel.id === order.channel).name} <span>·</span> {full ? dateTime.format(order.time) : time.format(order.time)}</small>
      </div>
      {full && <span className="sale-count">{number.format(order.quantity)} un.</span>}
      <strong className="feed-value">{currency.format(order.revenue)}</strong>
    </div>)}
  </div>;
}

function Metric({ title, value, note, icon: Icon, theme }) {
  return <article className="metric panel">
    <span className={`metric-icon ${theme}`}><Icon size={19} strokeWidth={1.8} /></span>
    <span className="metric-label">{title}</span>
    <strong className="metric-value">{value}</strong>
    <span className="metric-note">{note}</span>
  </article>;
}

function formatAxis(value, mode) {
  return mode === "count" ? number.format(value) : `R$ ${value >= 1000 ? `${number.format(value / 1000)} mil` : value}`;
}

function PerformanceChart({ days, mode, setMode, channel }) {
  const visibleChannels = channels.filter((item) => ["ml", "sh", "direct", "am"].includes(item.id) && (channel === "all" || item.id === channel));
  const largest = Math.max(1, ...days.map((day) => day.bars.reduce((sum, bar) => sum + bar[mode], 0)));
  const step = mode === "count" ? (largest > 50 ? 25 : 10) : (largest > 5000 ? 2500 : 1000);
  const ceiling = Math.ceil(largest / (4 * step)) * 4 * step;
  const chartColors = { ml: "#13a395", sh: "#84cebf", direct: "#1a678b", am: "#9daddb" };
  return <section className="panel performance">
    <div className="panel-heading">
      <div><h2>Desempenho de vendas</h2><p>Compare os resultados por canal.</p></div>
      <div className="segmented" aria-label="Métrica do gráfico">
        <button type="button" aria-pressed={mode === "revenue"} onClick={() => setMode("revenue")}>Faturamento</button>
        <button type="button" aria-pressed={mode === "count"} onClick={() => setMode("count")}>Pedidos</button>
      </div>
    </div>
    <div className="chart-legend">
      {visibleChannels.map((item) => <span key={item.id}><i style={{ background: chartColors[item.id] }} />{item.name}</span>)}
    </div>
    <div className="chart" role="img" aria-label={`Gráfico de ${mode === "count" ? "pedidos" : "faturamento"} por dia e por canal`}>
      <div className="chart-axis">{[4, 3, 2, 1, 0].map((tick) => <span key={tick}>{formatAxis(ceiling * tick / 4, mode)}</span>)}</div>
      <div className="chart-content">
        <div className="chart-lines" aria-hidden="true"><i /><i /><i /><i /><i /></div>
        <div className="chart-bars" style={{ "--columns": days.length }}>
          {days.map((day) => {
            const total = day.bars.reduce((sum, item) => sum + item[mode], 0);
            const accessible = mode === "count" ? number.format(total) + " pedidos" : currency.format(total);
            return <div className="chart-day" key={day.label} title={`${day.label} · ${accessible}`}>
              <div className="bar-stack">{day.bars.filter((item) => item[mode] > 0).map((bar) =>
                <div key={bar.id} style={{ height: `${bar[mode] / ceiling * 100}%`, background: chartColors[bar.id] }} />
              )}</div>
              <span className="chart-label">{day.label}</span>
            </div>;
          })}
        </div>
      </div>
    </div>
  </section>;
}

export function SalesFilters({ period, setPeriod, channel, setChannel }) {
  return <div className="sales-filters">
    <label className="select-control">
      <Layers size={16} /><span className="sr-only">Canal</span>
      <select value={channel} onChange={(event) => setChannel(event.target.value)}>
        <option value="all">Todos os canais</option>
        {channels.filter((item) => ["ml", "sh", "direct", "am"].includes(item.id)).map((item) =>
          <option key={item.id} value={item.id}>{item.name}</option>
        )}
      </select><ChevronDown size={14} />
    </label>
    <label className="select-control">
      <CalendarDays size={16} /><span className="sr-only">Período</span>
      <select value={period} onChange={(event) => setPeriod(Number(event.target.value))}>
        <option value="7">Últimos 7 dias</option><option value="14">Últimos 14 dias</option><option value="30">Últimos 30 dias</option>
      </select><ChevronDown size={14} />
    </label>
  </div>;
}

export function StockAlerts({ products, goCatalog, move, demo, pending }) {
  return <section className="panel alerts">
    <div className="panel-heading">
      <div className="heading-icon"><span className="metric-icon amber"><TriangleAlert size={18} /></span>
        <div><h2>Alertas de estoque</h2><p>Produtos que chegaram ao estoque mínimo.</p></div></div>
      <button className="text-button" onClick={goCatalog}>Ver catálogo <ArrowRight size={15} /></button>
    </div>
    {!products.length ? <EmptyState icon={Check} title={pending ? "Carregando alertas…" : "Sem alertas de estoque"} /> :
      <div className="table-wrap"><table className="alert-table">
        <thead><tr><th>Produto</th><th>SKU mestre</th><th>Disponível</th>{demo && <th>Cobertura estimada</th>}<th>Situação</th><th><span className="sr-only">Ação</span></th></tr></thead>
        <tbody>{products.slice(0, 5).map((product) => <tr key={product.id}>
          <td><div className="product-name"><span className="product-icon"><Package size={17} /></span><strong>{product.nome}</strong></div></td>
          <td><span className="sku">{product.sku}</span></td>
          <td><strong>{number.format(product.saldo)}</strong> <span className="muted">un.</span></td>
          {demo && <td>{product.giro ? `${number.format(Math.ceil(product.saldo / product.giro))} dia(s)` : "—"}</td>}
          <td><span className={`status ${product.saldo ? "warning" : "danger"}`}><i />{product.saldo ? "Estoque baixo" : "Esgotado"}</span></td>
          <td><button type="button" className="text-button compact" onClick={() => move(product)}>Repor <ArrowUpRight size={14} /></button></td>
        </tr>)}</tbody>
      </table></div>}
  </section>;
}

export default function Dashboard({ demo, products, pending, movements, period, setPeriod, channel, setChannel, navigate, move }) {
  const [mode, setMode] = useState("revenue");
  const active = products.filter((product) => product.ativo);
  const lowStock = active.filter((product) => product.estoqueBaixo).sort((a, b) => a.saldo - b.saldo);
  const sales = demo ? demoSales(period, channel) : null;
  const capital = active.reduce((sum, product) => sum + product.saldo * (product.custo ?? 0), 0);
  const wholePeriod = `Últimos ${period} dias`;
  const value = (item) => pending ? "—" : number.format(item);
  return <>
    <div className="page-heading dashboard-heading">
      <div><h1>Visão geral</h1><p>Acompanhe seu estoque e suas vendas em um só lugar.</p></div>
      {demo && <SalesFilters period={period} setPeriod={setPeriod} channel={channel} setChannel={setChannel} />}
    </div>
    <div className="metrics">
      {demo ? <>
        <Metric title="Faturamento bruto" value={currency.format(sales.revenue)} note={wholePeriod} icon={CircleDollarSign} theme="teal" />
        <Metric title="Pedidos" value={number.format(sales.selected.length)} note={wholePeriod} icon={ShoppingBag} theme="indigo" />
        <Metric title="Margem líquida" value={currency.format(sales.margin)} note={sales.revenue ? `${(100 * sales.margin / sales.revenue).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% do faturamento` : wholePeriod} icon={Activity} theme="teal" />
      </> : <>
        <Metric title="SKUs ativos" value={value(active.length)} note="Produtos no catálogo" icon={Layers} theme="indigo" />
        <Metric title="Unidades disponíveis" value={value(active.reduce((sum, product) => sum + product.saldo, 0))} note="Saldo dos produtos ativos" icon={Package} theme="teal" />
        <Metric title="Produtos esgotados" value={value(active.filter((product) => !product.saldo).length)} note="Produtos sem saldo" icon={BarChart3} theme="indigo" />
      </>}
      <Metric title="Estoque crítico" value={value(lowStock.length)} note="SKUs no mínimo ou abaixo" icon={TriangleAlert} theme="amber" />
    </div>

    {demo ? <div className="dashboard-grid">
      <div className="performance-group">
        <PerformanceChart days={sales.days} mode={mode} setMode={setMode} channel={channel} />
        <div className="finance-strip">
          <div><span>Custo dos produtos vendidos</span><strong>{currency.format(sales.cost)}</strong></div>
          <div><span>Capital em estoque</span><strong>{currency.format(capital)}</strong></div>
        </div>
      </div>
      <section className="panel recent-sales">
        <div className="panel-heading"><div><h2>Vendas recentes</h2><p>Pedidos dos canais selecionados.</p></div><span className="status info"><i />Exemplo</span></div>
        {sales.selected.length ? <SalesRows orders={sales.selected.slice(0, 5)} /> : <EmptyState title="Sem pedidos no período" />}
        <button className="text-button feed-link" onClick={() => navigate("pedidos")}>Ver todos os pedidos <ArrowRight size={15} /></button>
      </section>
    </div> : <section className="panel live-movements">
      <div className="panel-heading"><div><h2>Movimentações desta sessão</h2><p>Entradas e saídas feitas desde o último acesso.</p></div>
        <button className="text-button" onClick={() => navigate("movimentacoes")}>Abrir histórico <ArrowRight size={15} /></button></div>
      {movements.length ? <div className="feed">{movements.slice(0, 5).map((item) =>
        <div key={item.id} className="feed-row">
          <span className={`metric-icon ${item.tipo === "ENTRADA" ? "teal" : "indigo"}`}>{item.tipo === "ENTRADA" ? <ArrowDownLeft size={17} /> : <ArrowUpRight size={17} />}</span>
          <div className="row-main"><strong>{products.find((product) => product.id === item.produtoId)?.nome ?? item.motivo}</strong><small>{item.motivo} · {dateTime.format(new Date(item.criadoEm))}</small></div>
          <strong className="feed-value">{item.tipo === "ENTRADA" ? "+" : "−"}{number.format(item.quantidade)} un.</strong>
        </div>)}</div> : <EmptyState icon={Activity} title={pending ? "Carregando movimentações…" : "Nenhuma movimentação registrada"} />}
    </section>}

    <StockAlerts products={lowStock} goCatalog={() => navigate("catalogo", "baixo")} move={(product) => move(product, "ENTRADA")} demo={demo} pending={pending} />
  </>;
}
