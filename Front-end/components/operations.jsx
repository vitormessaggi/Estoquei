import { useEffect, useState } from "react";
import { Heading } from "./sections";
import { request, dateTime } from "../lib/api";

const channels = { MELI: "Mercado Livre", SHOPEE: "Shopee", TIKTOK: "TikTok Shop" };

function useRecords(path, refreshMs = 0) {
  const [rows, setRows] = useState(null);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let current = true;
    async function load() {
      try {
        const items = await request(path);
        if (current) { setRows(items); setError(""); }
      } catch (e) { if (current) setError(e.message); }
    }
    load();
    const timer = refreshMs ? window.setInterval(() => { if (!document.hidden) load(); }, refreshMs) : null;
    window.addEventListener("focus", load);
    return () => { current = false; window.clearInterval(timer); window.removeEventListener("focus", load); };
  }, [path, version, refreshMs]);
  async function save(endpoint, method, data, after) {
    setBusy(true);
    setError("");
    try {
      await request(endpoint, method, data);
      setVersion(v => v + 1);
      after?.();
      return true;
    } catch (e) { setError(e.message); return false; }
    finally { setBusy(false); }
  }
  return { rows, busy, save, error };
}

function Panel({ title, children, records }) {
  return <section className="panel ops-panel"><div className="panel-heading"><h2>{title}</h2></div>
    {records?.error && <p className="form-error" role="alert">{records.error}</p>}{children}</section>;
}

function Table({ heads, children, empty, loading }) {
  return children?.length ? <div className="table-wrap"><table><thead><tr>
    {heads.map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>
    : <p className="ops-empty">{loading ? "Carregando…" : empty}</p>;
}

function Field({ label, name, ...props }) {
  return <label>{label}<input name={name} required {...props} /></label>;
}

function Form({ children, label, submit, busy }) {
  async function send(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (await submit(Object.fromEntries(new FormData(form)))) form.reset();
  }
  return <form className="dialog-form ops-form" onSubmit={send}>{children}
    <button className="button primary" disabled={busy}>{label}</button></form>;
}

export function PurchaseIndicator({ open }) {
  const purchases = useRecords("compras");
  return <section className="panel panel-heading">
    <div><h2>Compras aguardando faturamento</h2>
      <p>{purchases.error || (purchases.rows ? purchases.rows.filter(p => !p.nf).length + " pedido(s) sem NF" : "Carregando…")}</p></div>
    <button className="text-button" onClick={open}>Ver compras</button>
  </section>;
}

export function PackedIndicator() {
  const stats = useRecords("vendas/indicadores", 20000);
  const counts = new Map(stats.rows?.map(row => [row.plataforma, row.unidades]));
  const total = stats.rows?.reduce((sum, row) => sum + row.unidades, 0);
  return <Panel title="Unidades vendidas e embaladas" records={stats}>
    {!stats.error && <div className="table-wrap"><table><thead><tr>
      <th>Total acumulado</th>{Object.values(channels).map(name => <th key={name}>{name}</th>)}
    </tr></thead><tbody><tr><td><strong>{total ?? "…"}</strong></td>
      {Object.keys(channels).map(key => <td key={key}>{stats.rows ? counts.get(key) ?? 0 : "…"}</td>)}
    </tr></tbody></table></div>}
  </Panel>;
}

export function Team() {
  const team = useRecords("equipe");
  return <><Heading title="Funcionários" detail="Gerencie os acessos de movimentação e embalagem da sua loja." />
    <Panel title="Novo funcionário" records={team}>
      <Form label="Cadastrar funcionário" busy={team.busy} submit={d => team.save("equipe", "POST", d)}>
        <Field label="E-mail" name="email" type="email" maxLength={254} />
        <Field label="Senha inicial (mínimo de 12 caracteres)" name="senha" type="password" autoComplete="new-password" minLength={12} maxLength={128} />
      </Form></Panel>
    <Panel title="Funcionários ativos"><Table heads={["E-mail", "Situação"]} empty="Nenhum funcionário cadastrado." loading={!team.rows}>
      {team.rows?.map(p => <tr key={p.email}><td>{p.email}</td><td>Ativo</td></tr>)}</Table></Panel></>;
}

export function Proposals({ employee, changed }) {
  const list = useRecords("sugestoes");
  return <><Heading title="Cadastros de produtos" detail={employee ? "Envie produtos para aprovação pelo dono da loja." : "Revise os produtos enviados pela equipe antes de incluí-los no estoque."} />
    <Panel title={employee ? "Solicitar cadastro" : "Cadastros enviados"} records={list}>
      {employee && <Form label="Enviar para aprovação" busy={list.busy} submit={d => list.save("sugestoes", "POST", d)}>
        <Field label="SKU" name="sku" pattern="[A-Za-z0-9._\-]{1,64}" maxLength={64} />
        <Field label="Nome do produto" name="nome" maxLength={160} />
      </Form>}
      <Table heads={["SKU", "Produto", "Solicitante", "Situação"]} loading={!list.rows} empty="Nenhum cadastro enviado.">
        {list.rows?.map(p => <tr key={p.id}><td>{p.sku}</td><td>{p.nome}</td><td>{p.autor}</td><td>{p.status}
          {!employee && p.status === "PENDENTE" && <div className="store-actions">{[["aprovar","Aprovar"],["recusar","Recusar"]].map(([action,label]) =>
            <button className="text-button" key={action} disabled={list.busy} onClick={() => list.save("sugestoes/" + p.id + "/" + action, "POST", null, changed)}>{label}</button>)}</div>}</td></tr>)}
      </Table></Panel></>;
}

function Purchases() {
  const purchases = useRecords("compras");
  const pending = purchases.rows?.filter(p => !p.nf).length;
  return <><Panel title="Pedido de compra" records={purchases}>
    <Form label="Registrar compra" busy={purchases.busy} submit={d => purchases.save("compras", "POST", d)}>
      <Field label="Fornecedor" name="fornecedor" maxLength={160} />
      <Field label="Número do pedido do fornecedor" name="pedido" maxLength={80} />
      <Field label="Número da NF (opcional)" name="nf" required={false} maxLength={80} />
    </Form></Panel>
    <Panel title={`Compras aguardando faturamento · ${pending ?? "…"}`}>
      <Table heads={["Data","Fornecedor","Pedido","Nota fiscal"]} loading={!purchases.rows} empty="Nenhum pedido de compra registrado.">
        {purchases.rows?.map(p => <tr key={p.id}><td>{dateTime.format(new Date(p.criadoEm))}</td><td>{p.fornecedor}</td><td>{p.pedido}</td>
          <td>{p.nf || <Form label="Registrar NF" busy={purchases.busy} submit={d => purchases.save("compras/" + p.id + "/nf", "PUT", d)}>
            <Field label="Número da NF" name="nf" maxLength={80} /></Form>}</td></tr>)}</Table></Panel></>;
}

export function OrdersBoard({employee, products, changed, initialTab}) {
  const [tab, setTab] = useState(initialTab || "vendas");
  const [channel, setChannel] = useState("");
  const [packing, setPacking] = useState(employee ? "pendente" : "");
  const sales = useRecords("vendas");
  const visible = sales.rows?.filter(s => (!channel || s.plataforma === channel) &&
    (!packing || (packing === "embalado") === s.embalado));
  return <><Heading title="Pedidos" detail={employee ? "Separe os produtos e confirme a embalagem por canal." : "Registre vendas por canal e acompanhe o faturamento das compras."} />
    {!employee && <div className="segmented ops-tabs">{[["vendas","Vendas"],["compras","Compras"]].map(([key,label]) =>
      <button key={key} aria-pressed={tab === key} onClick={() => setTab(key)}>{label}</button>)}</div>}
    {tab === "compras" ? <Purchases /> : <>
      {!employee && <Panel title="Registrar venda"><Form label="Registrar para embalagem" busy={sales.busy}
        submit={d => sales.save("vendas", "POST", {...d, quantidade: Number(d.quantidade)}, changed)}>
        <label>Plataforma<select name="plataforma" required>{Object.entries(channels).map(([k,v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <Field label="Número do pedido" name="pedido" maxLength={80} />
        <label>Produto<select name="produtoId" required defaultValue=""><option value="">Selecione o produto</option>
          {products.filter(p => p.ativo && p.saldo > 0).map(p => <option key={p.id} value={p.id}>{p.nome} · {p.sku} ({p.saldo} un.)</option>)}</select></label>
        <Field label="Quantidade" name="quantidade" type="number" min="1" step="1" defaultValue="1" />
      </Form></Panel>}
      <Panel title="Vendas e embalagem" records={sales}>
        <div className="ops-filters"><label>Plataforma <select value={channel} onChange={e => setChannel(e.target.value)}>
          <option value="">Todas</option>{Object.entries(channels).map(([k,v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label>Embalagem <select value={packing} onChange={e => setPacking(e.target.value)}><option value="">Todas</option><option value="pendente">A embalar</option><option value="embalado">Embalados</option></select></label></div>
        <Table heads={["Canal","Pedido","Produto","SKU","Quantidade","Embalagem"]} loading={!sales.rows} empty="Nenhuma venda para estes filtros.">
          {visible?.map(s => <tr key={s.id}><td>{channels[s.plataforma]}</td><td>{s.pedido}</td><td>{s.produto}</td><td>{s.sku}</td><td>{s.quantidade}</td>
            <td>{s.embalado ? "Embalado" : <button className="text-button" disabled={sales.busy} onClick={() => sales.save("vendas/" + s.id + "/embalar", "POST", null, changed)}>Confirmar embalagem</button>}</td></tr>)}
        </Table></Panel></>}</>;
}
