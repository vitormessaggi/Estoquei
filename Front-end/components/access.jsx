import { useEffect, useState } from "react";
import { ArrowLeftRight, ChevronLeft, ChevronRight, Package, Plus, Store } from "lucide-react";
import { EmptyState } from "./dashboard";
import { Heading } from "./sections";
import { dateTime, number, request } from "../lib/api";

export function Stores({ create, revision }) {
  const [version, setVersion] = useState(0);
  const [active, setActive] = useState(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  async function change(item, action, label) {
    if (busy || !window.confirm(label + " — " + item.nomeLoja + "?")) return;
    setBusy(true);
    try {
      await request("lojas/" + item.id + "/" + action, "POST");
      setFeedback("Loja atualizada.");
      setVersion(v => v + 1);
      if (action === "excluir") setPage(0);
    } catch (error) { setFeedback(error.message); }
    finally { setBusy(false); }
  }
  const [page, setPage] = useState(0);
  const [result, setResult] = useState({ items: [], totalPages: 0, pending: true, error: "" });

  useEffect(() => {
    let stale = false;
    setResult((current) => ({ ...current, pending: true, error: "" }));
    Promise.all([request(`lojas?page=${page}&size=20`), request("lojas/ativas")]).then(([data, count]) => {
      if (!stale) setActive(count);
      if (!stale) setResult({ ...data, pending: false, error: "" });
    }).catch((error) => {
      if (!stale) setResult({ items: [], totalPages: 0, pending: false, error: error.message });
    });
    return () => { stale = true; };
  }, [page, revision, version]);

  return <>
    <Heading title="Lojas" detail="Cadastre lojas e defina as credenciais dos responsáveis.">
      <button className="button primary" onClick={create}><Plus size={17} /> Nova loja</button>
    </Heading>
    <section className="panel list-panel">
      <div className="panel-heading"><h2>Lojas cadastradas</h2><span className="status success">{active ?? "…"} ativas</span></div>
      {feedback && <p role="status" className="section-error">{feedback}</p>}
      {result.error ? <div className="form-error section-error" role="alert">{result.error}</div> :
        result.items.length ? <div className="table-wrap"><table>
          <thead><tr><th>Loja</th><th>E-mail do dono</th><th>Situação</th><th>Vencimento</th><th>Ações</th></tr></thead>
          <tbody>{result.items.map((item) => <tr key={item.id}>
            <td><div className="product-name"><span className="product-icon"><Store size={17} /></span><strong>{item.nomeLoja}</strong></div></td>
            <td>{item.email}</td><td>{item.status}</td><td>{item.vencimento.split("-").reverse().join("/")} · {item.diasRestantes} dias</td>
            <td><div className="store-actions">{[
              ["renovar", "Renovar +30 dias"],
              item.status === "PAUSADA" || item.status === "DESATIVADA" ? ["ativar", "Reativar"] : ["pausar", "Pausar"],
              ...(item.status === "DESATIVADA" ? [] : [["desativar", "Desativar"]]),
              ["excluir", "Excluir"],
            ].map(([action, label]) => <button key={action} className="text-button" disabled={busy} onClick={() => change(item, action, label)}>{label}</button>)}</div></td>
          </tr>)}</tbody>
        </table></div> : <EmptyState icon={Store} title={result.pending ? "Carregando lojas…" : "Nenhuma loja cadastrada"} />}
      {result.totalPages > 1 && <div className="table-footer"><div className="pagination">
        <button className="icon-button" aria-label="Página anterior" disabled={!page || result.pending} onClick={() => setPage(page - 1)}><ChevronLeft size={17} /></button>
        <span>{page + 1} / {result.totalPages}</span>
        <button className="icon-button" aria-label="Próxima página" disabled={page >= result.totalPages - 1 || result.pending} onClick={() => setPage(page + 1)}><ChevronRight size={17} /></button>
      </div></div>}
    </section>
  </>;
}

export function EmployeeStock({ products, pending, entries, move }) {
  const [query, setQuery] = useState("");
  const search = query.trim().toLocaleLowerCase("pt-BR");
  const matches = products.filter((item) => `${item.nome} ${item.sku}`.toLocaleLowerCase("pt-BR").includes(search));

  return <>
    <Heading title="Movimentações" detail="Consulte produtos ativos e registre entradas ou saídas.">
      <button className="button primary" disabled={!products.length} onClick={() => move()}><Plus size={17} /> Nova movimentação</button>
    </Heading>
    <section className="panel list-panel">
      <div className="panel-heading">
        <h2>Produtos para movimentação</h2>
        <label className="search-field"><input aria-label="Buscar produto ou SKU" placeholder="Buscar produto ou SKU" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      </div>
      {matches.length ? <div className="table-wrap"><table>
        <thead><tr><th>Produto</th><th>SKU</th><th>Disponível</th><th>Ação</th></tr></thead>
        <tbody>{matches.map((item) => <tr key={item.id}>
          <td><div className="product-name"><span className="product-icon"><Package size={17} /></span><strong>{item.nome}</strong></div></td>
          <td><span className="sku">{item.sku}</span></td>
          <td>{number.format(item.saldo)} un.</td>
          <td><button className="text-button" onClick={() => move(item)}><Plus size={15} /> Movimentar</button></td>
        </tr>)}</tbody>
      </table></div> : <EmptyState title={pending ? "Carregando produtos…" : "Nenhum produto disponível para movimentação"} />}
    </section>
    <section className="panel list-panel">
      <div className="panel-heading"><h2>Minhas movimentações nesta visita</h2></div>
      {entries.length ? <div className="feed">{entries.map((entry) => <div className="feed-row" key={entry.id}>
        <ArrowLeftRight size={17} /><div className="row-main">
          <strong>{entry.tipo === "ENTRADA" ? "Entrada" : "Saída"} de {number.format(entry.quantidade)} un.</strong>
          <small>{products.find((item) => item.id === entry.produtoId)?.nome ?? "Produto"} · {dateTime.format(new Date(entry.criadoEm))}</small>
        </div>
        <strong className="feed-value">{number.format(entry.saldoApos)} un. restantes</strong>
      </div>)}</div> : <EmptyState icon={ArrowLeftRight} title="Nenhuma movimentação registrada nesta visita" />}
    </section>
  </>;
}
