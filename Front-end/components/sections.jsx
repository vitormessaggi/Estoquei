import { useState } from "react";
import {
  ArrowDownLeft, ArrowLeftRight, ArrowRight, ArrowUpRight, Cable, ChevronLeft, ChevronRight,
  Link2, Package, Pencil, Plus, Search, ShoppingBag, Tags,
} from "lucide-react";
import { ChannelMark, EmptyState, SalesFilters, SalesRows } from "./dashboard";
import { channels, demoSales } from "../lib/demo";
import { dateTime, number } from "../lib/api";

export function Heading({ title, detail, children }) {
  return <div className="page-heading">
    <div><h1>{title}</h1><p>{detail}</p></div>{children}
  </div>;
}

export function Catalog({ products, pending, filter, setFilter, create, edit, move, history, status }) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const perPage = 12;
  const normalized = query.trim().toLocaleLowerCase("pt-BR");
  const filtered = products.filter((product) => {
    if (filter === "inativos" ? product.ativo : !product.ativo) return false;
    if (filter === "baixo" && !product.estoqueBaixo) return false;
    return `${product.nome} ${product.sku}`.toLocaleLowerCase("pt-BR").includes(normalized);
  });
  const lastPage = Math.max(0, Math.ceil(filtered.length / perPage) - 1);
  const current = Math.min(page, lastPage);
  return <>
    <Heading title="Catálogo" detail="Gerencie seus produtos e o saldo de cada SKU.">
      <button className="button primary" onClick={create}><Plus size={17} /> Novo produto</button>
    </Heading>
    <section className="panel list-panel">
      <div className="panel-heading table-toolbar">
        <div className="segmented" aria-label="Filtro do catálogo">
          {[["ativos", "Ativos"], ["baixo", "Estoque baixo"], ["inativos", "Inativos"]].map(([value, label]) =>
            <button key={value} onClick={() => { setFilter(value); setPage(0); }} aria-pressed={filter === value}>{label}</button>
          )}
        </div>
        <label className="search-field"><Search size={17} /><input placeholder="Buscar produto ou SKU" aria-label="Buscar produto ou SKU" value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} /></label>
      </div>
      {filtered.length ? <div className="table-wrap"><table>
        <thead><tr><th>Produto</th><th>SKU mestre</th><th>Disponível</th><th>Mínimo</th><th>Situação</th><th>Ações</th></tr></thead>
        <tbody>{filtered.slice(current * perPage, (current + 1) * perPage).map((product) =>
          <tr key={product.id}>
            <td><div className="product-name"><span className="product-icon"><Package size={17} /></span><strong>{product.nome}</strong></div></td>
            <td><span className="sku">{product.sku}</span></td>
            <td><strong>{number.format(product.saldo)}</strong> <span className="muted">un.</span></td>
            <td>{number.format(product.estoqueMinimo)}</td>
            <td><span className={`status ${!product.ativo ? "info" : !product.saldo ? "danger" : product.estoqueBaixo ? "warning" : "success"}`}><i />
              {!product.ativo ? "Inativo" : !product.saldo ? "Esgotado" : product.estoqueBaixo ? "Estoque baixo" : "Disponível"}
            </span></td>
            <td><div className="row-actions">
              <button type="button" className="icon-button" title={`Editar ${product.nome}`} aria-label={`Editar ${product.nome}`} onClick={() => edit(product)}><Pencil size={16} /></button>
              <button type="button" className="icon-button" title={`Histórico de ${product.nome}`} aria-label={`Histórico de ${product.nome}`} onClick={() => history(product)}><ArrowLeftRight size={16} /></button>
              {product.ativo && <button type="button" className="icon-button" title={`Movimentar ${product.nome}`} aria-label={`Movimentar ${product.nome}`} onClick={() => move(product)}><Plus size={16} /></button>}
              <button type="button" className="text-button compact" onClick={() => status(product)}>{product.ativo ? "Inativar" : "Reativar"}</button>
            </div></td>
          </tr>
        )}</tbody>
      </table></div> : <EmptyState title={pending ? "Carregando catálogo…" : "Nenhum produto encontrado"} detail={!pending && (query ? "Tente buscar por outro nome ou SKU." : filter === "ativos" ? "Cadastre um produto para começar." : null)} />}
      <div className="table-footer"><span>{number.format(filtered.length)} produto(s)</span>
        {lastPage > 0 && <div className="pagination">
          <button className="icon-button" aria-label="Página anterior" disabled={!current} onClick={() => setPage(current - 1)}><ChevronLeft size={17} /></button>
          <span>{current + 1} / {lastPage + 1}</span>
          <button className="icon-button" aria-label="Próxima página" disabled={current >= lastPage} onClick={() => setPage(current + 1)}><ChevronRight size={17} /></button>
        </div>}
      </div>
    </section>
  </>;
}

export function Movements({ demo, products, productId, select, page, setPage, move, rows, pages, pending, error }) {
  return <>
    <Heading title="Movimentações" detail="Consulte as entradas e saídas registradas por produto.">
      <button className="button primary" onClick={() => move(products.find((product) => product.id === productId && product.ativo))}><Plus size={17} /> Nova movimentação</button>
    </Heading>
    <section className="panel list-panel">
      <div className="panel-heading table-toolbar">
        <label className="form-inline">Produto
          <select aria-label="Produto do histórico" value={productId} onChange={(event) => select(event.target.value)}>
            <option value="">{demo ? "Todos os produtos" : "Selecione um produto"}</option>
            {products.map((product) => <option key={product.id} value={product.id}>{product.nome} · {product.sku}</option>)}
          </select>
        </label>
      </div>
      {error && <div className="form-error section-error" role="alert">{error}</div>}
      {rows.length ? <div className="table-wrap"><table>
        <thead><tr><th>Produto</th><th>Tipo</th><th>Quantidade</th><th>Saldo após</th><th>Motivo</th><th>Responsável</th><th>Data</th></tr></thead>
        <tbody>{rows.map((item) => <tr key={item.id}>
          <td><strong>{products.find((product) => product.id === item.produtoId)?.nome ?? "Produto"}</strong></td>
          <td><span className={`movement-type ${item.tipo === "ENTRADA" ? "in" : "out"}`}>{item.tipo === "ENTRADA" ? <ArrowDownLeft size={15} /> : <ArrowUpRight size={15} />}{item.tipo === "ENTRADA" ? "Entrada" : "Saída"}</span></td>
          <td>{number.format(item.quantidade)} un.</td><td>{number.format(item.saldoApos)} un.</td><td>{item.motivo}</td><td>{item.responsavel || 'Sem registro'}</td><td>{dateTime.format(new Date(item.criadoEm))}</td>
        </tr>)}</tbody>
      </table></div> : <EmptyState icon={ArrowLeftRight} title={pending ? "Carregando histórico…" : !demo && !productId ? "Selecione um produto" : "Nenhuma movimentação encontrada"} />}
      {pages > 1 && <div className="table-footer"><div className="pagination">
        <button className="icon-button" aria-label="Página anterior" disabled={!page} onClick={() => setPage(page - 1)}><ChevronLeft size={17} /></button>
        <span>{page + 1} / {pages}</span>
        <button className="icon-button" aria-label="Próxima página" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}><ChevronRight size={17} /></button>
      </div></div>}
    </section>
  </>;
}

export function Orders({ demo, period, setPeriod, channel, setChannel }) {
  const [visible, setVisible] = useState(12);
  const selected = demo ? demoSales(period, channel).selected : [];
  return <>
    <Heading title="Pedidos" detail="Acompanhe as vendas recebidas dos seus canais.">
      {demo && <SalesFilters {...{ period, setPeriod, channel, setChannel }} />}
    </Heading>
    <section className="panel list-panel">
      <div className="panel-heading"><div><h2>Feed de vendas</h2><p>{demo ? `${number.format(selected.length)} pedidos no período` : "Pedidos sincronizados aparecerão aqui."}</p></div>{demo && <span className="status info"><i />Exemplo</span>}</div>
      {!demo ? <EmptyState icon={ShoppingBag} title="Sincronização de pedidos ainda indisponível" /> : <>
        {selected.length ? <SalesRows orders={selected.slice(0, visible)} full /> : <EmptyState icon={ShoppingBag} title="Nenhum pedido no período" />}
        {selected.length > visible && <button className="text-button feed-link" onClick={() => setVisible(visible + 12)}>Mostrar mais pedidos <ArrowRight size={15} /></button>}
      </>}
    </section>
  </>;
}

const statusClass = {
  Online: "success",
  Sincronizando: "info",
  "Erro de token": "danger",
  Desconectado: "neutral",
};

export function Integrations({ demo, states, toggle, goListings }) {
  return <>
    <Heading title="Integrações" detail="Veja a situação dos seus canais de venda." />
    <div className="integration-grid">
      {channels.map((channel) => {
        const state = demo ? states[channel.id] ?? channel.status : "Desconectado";
        const connected = state === "Online" || state === "Sincronizando";
        return <section className="panel integration-card" key={channel.id}>
          <div className="integration-top"><ChannelMark id={channel.id} /><span className={`status ${statusClass[state]}`}><i />{state}</span></div>
          <h2>{channel.label}</h2>
          <p>{demo && connected ? `Última atualização de exemplo: ${channel.id === "ml" ? "09:02" : channel.id === "sh" ? "08:57" : "08:47"}` : demo ? "Sem sincronização ativa na demonstração" : "Conexão com o canal ainda indisponível."}</p>
          {demo ? <div className="integration-actions">
            <button className="button secondary" onClick={() => toggle(channel.id, state)}>{state === "Online" ? "Simular desconexão" : "Simular conexão"}</button>
            {connected && <button className="text-button compact" onClick={() => goListings(channel.id)}><Link2 size={15} /> Anúncios</button>}
          </div> : <span className="integration-note"><Cable size={15} /> Disponível em uma próxima etapa</span>}
        </section>;
      })}
    </div>
  </>;
}

export function Listings({ demo, listings = [], products, filter = "all", setFilter, edit }) {
  const rows = filter === "all" ? listings : listings.filter((listing) => listing.channel === filter);
  return <>
    <Heading title="Anúncios e kits" detail="Vincule anúncios de diferentes canais ao mesmo SKU mestre.">
      {demo && <button className="button primary" onClick={() => edit()}><Plus size={17} /> Novo vínculo</button>}
    </Heading>
    <section className="panel list-panel">
      <div className="panel-heading table-toolbar">
        <div><h2>Vínculos de anúncios</h2><p>Cada kit consome as unidades indicadas do SKU físico.</p></div>
        {demo && <label className="form-inline"><span className="sr-only">Filtrar anúncios por canal</span>
          <select aria-label="Filtrar anúncios por canal" value={filter} onChange={(event) => setFilter(event.target.value)}>
            <option value="all">Todos os canais</option>
            {channels.map((channel) => <option key={channel.id} value={channel.id}>{channel.name}</option>)}
          </select>
        </label>}
      </div>
      {demo && rows.length ? <div className="table-wrap"><table>
        <thead><tr><th>Anúncio</th><th>Canal</th><th>SKU mestre</th><th>Unidades por anúncio</th><th>Disponibilidade estimada</th><th>Ações</th></tr></thead>
        <tbody>{rows.map((item) => {
          const product = products.find((entry) => entry.id === item.productId || (!item.productId && entry.sku === item.sku));
          return <tr key={item.id}><td><strong>{item.name}</strong></td>
            <td><div className="product-name compact"><ChannelMark id={item.channel} />{channels.find((channel) => channel.id === item.channel).name}</div></td>
            <td><span className="sku">{product?.sku ?? item.sku}</span></td>
            <td>{item.units} un.</td><td>{product?.ativo ? Math.floor(product.saldo / item.units) : 0}</td>
            <td><button className="text-button compact" onClick={() => edit(item)}><Pencil size={15} /> Editar</button></td>
          </tr>;
        })}</tbody>
      </table></div> : <EmptyState icon={Tags} title={demo ? "Nenhum vínculo para este canal" : "Vínculos ainda indisponíveis"} detail={!demo ? "Os anúncios poderão ser vinculados após a integração dos canais." : null} />}
    </section>
  </>;
}
