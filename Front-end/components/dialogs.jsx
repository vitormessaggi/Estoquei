import { useEffect, useRef, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, X } from "lucide-react";
import { channels } from "../lib/demo";

function Dialog({ title, detail, close, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const element = ref.current;
    element.showModal();
    return () => element.close();
  }, []);
  return <dialog ref={ref} className="form-dialog" aria-labelledby="dialog-title" onCancel={(event) => { event.preventDefault(); close(); }}>
    <div className="dialog-top">
      <div><h2 id="dialog-title">{title}</h2>{detail && <p>{detail}</p>}</div>
      <button type="button" className="icon-button" aria-label="Fechar janela" onClick={close}><X size={19} /></button>
    </div>
    {children}
  </dialog>;
}

function ActionForm({ submit, close, label, children }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function handle(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await submit(form);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return <form className="dialog-form" onSubmit={handle}>
    {children}
    {error && <div className="form-error" role="alert">{error}</div>}
    <div className="dialog-footer">
      <button className="button secondary" type="button" disabled={busy} onClick={close}>Cancelar</button>
      <button className="button primary" type="submit" disabled={busy}>{busy ? "Salvando…" : label}</button>
    </div>
  </form>;
}

export function AccountDialog({ close, authenticate }) {
  return <Dialog title="Entrar no Estoquei" close={close}>
    <ActionForm close={close} label="Entrar"
      submit={(form) => authenticate({ email: form.get("email").trim(), senha: form.get("senha") })}>
      <label>E-mail<input type="email" name="email" maxLength={254} autoComplete="username" required /></label>
      <label>Senha<input type="password" name="senha" maxLength={128} autoComplete="current-password" required /></label>
    </ActionForm>
  </Dialog>;
}

export function StoreDialog({ close, save }) {
  return <Dialog title="Nova loja" detail="O responsável vai usar este e-mail e senha para entrar como dono da loja." close={close}>
    <ActionForm close={close} label="Cadastrar loja" submit={(form) => save({
      nomeLoja: form.get("nomeLoja").trim(), email: form.get("email").trim(), senha: form.get("senha"),
    })}>
      <label>Nome da loja<input name="nomeLoja" maxLength={160} required /></label>
      <label>E-mail do responsável<input type="email" name="email" maxLength={254} required /></label>
      <label>Senha inicial<input type="password" name="senha" minLength={12} maxLength={128} autoComplete="new-password" required /><small>Use pelo menos 12 caracteres.</small></label>
    </ActionForm>
  </Dialog>;
}

export function ProductDialog({ close, product, save }) {
  return <Dialog title={product ? "Editar produto" : "Novo produto"} detail={product ? "Atualize os dados cadastrais do SKU." : "Cadastre um SKU mestre para acompanhar o saldo."} close={close}>
    <ActionForm close={close} label={product ? "Salvar produto" : "Cadastrar produto"} submit={(form) => save(product, {
      nome: form.get("nome").trim(), sku: form.get("sku").trim().toUpperCase(),
      descricao: form.get("descricao").trim() || null, estoqueMinimo: Number(form.get("minimo")),
    })}>
      <label>Nome do produto<input name="nome" defaultValue={product?.nome} maxLength={160} required /></label>
      <div className="form-pair">
        <label>SKU mestre<input name="sku" defaultValue={product?.sku} pattern="[A-Za-z0-9._\-]{1,64}" title="Use letras, números, pontos, hífens ou sublinhados." required /></label>
        <label>Estoque mínimo<input type="number" name="minimo" min="0" max={Number.MAX_SAFE_INTEGER} step="1" defaultValue={product?.estoqueMinimo ?? 0} required /></label>
      </div>
      <label>Descrição <span className="muted">(opcional)</span><textarea name="descricao" defaultValue={product?.descricao ?? ""} maxLength={1000} rows={3} /></label>
    </ActionForm>
  </Dialog>;
}

export function MovementDialog({ close, product, products, type, save, create }) {
  const [kind, setKind] = useState(type ?? "ENTRADA");
  const [selected, setSelected] = useState(product?.id ?? "");
  const last = useRef(null);
  const active = products.filter((item) => item.ativo);
  const current = active.find((item) => item.id === selected);

  return <Dialog title="Nova movimentação" detail="Registre uma entrada ou saída do seu estoque." close={close}>
    {active.length ? <ActionForm close={close} label="Registrar movimentação" submit={(form) => {
      const data = { tipo: kind, quantidade: Number(form.get("quantidade")), motivo: form.get("motivo").trim() };
      const signature = JSON.stringify([selected, data]);
      if (last.current?.signature !== signature) last.current = { signature, id: crypto.randomUUID() };
      return save(selected, { ...data, idOperacao: last.current.id });
    }}>
      <div className="segmented movement-toggle" aria-label="Tipo de movimentação">
        <button type="button" onClick={() => setKind("ENTRADA")} aria-pressed={kind === "ENTRADA"}><ArrowDownLeft size={17} /> Entrada</button>
        <button type="button" onClick={() => setKind("SAIDA")} aria-pressed={kind === "SAIDA"}><ArrowUpRight size={17} /> Saída</button>
      </div>
      <label>Produto<select value={selected} onChange={(event) => setSelected(event.target.value)} required>
        <option value="">Selecione um produto</option>
        {active.map((item) => <option key={item.id} value={item.id}>{item.nome} · {item.sku}</option>)}
      </select>{current && <small>Saldo atual: {current.saldo.toLocaleString("pt-BR")} un.</small>}</label>
      <label>Quantidade<input name="quantidade" type="number" min="1" step="1" max={Number.MAX_SAFE_INTEGER} required /></label>
      <label>Motivo<input name="motivo" maxLength={255} placeholder={kind === "ENTRADA" ? "Ex.: compra de fornecedor" : "Ex.: venda no balcão"} required /></label>
    </ActionForm> : <div className="dialog-form">
      <p className="muted">Cadastre ou reative um produto antes de movimentar o estoque.</p>
      {create && <button className="button primary" onClick={create}>Novo produto</button>}
    </div>}
  </Dialog>;
}

export function ListingDialog({ close, listing, products, save }) {
  const productId = listing?.productId ?? products.find((product) => product.sku === listing?.sku)?.id;
  return <Dialog title={listing ? "Editar vínculo" : "Vincular anúncio"} detail="Configure o SKU físico e quantas unidades cada anúncio consome." close={close}>
    <ActionForm close={close} label="Salvar vínculo" submit={(form) => save(listing, {
      name: form.get("name").trim(), channel: form.get("channel"), productId: form.get("product"),
      units: Number(form.get("units")),
    })}>
      <label>Nome do anúncio<input name="name" defaultValue={listing?.name} maxLength={160} required /></label>
      <label>Canal<select name="channel" defaultValue={listing?.channel ?? ""} required>
        <option value="">Selecione um canal</option>{channels.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
      </select></label>
      <label>SKU mestre<select name="product" defaultValue={productId ?? ""} required>
        <option value="">Selecione o produto</option>{products.map((item) => <option value={item.id} key={item.id}>{item.sku} · {item.nome}</option>)}
      </select></label>
      <label>Unidades por anúncio<input name="units" type="number" step="1" min="1" max={Number.MAX_SAFE_INTEGER} defaultValue={listing?.units ?? 1} required /></label>
    </ActionForm>
  </Dialog>;
}

export function StatusDialog({ product, close, save }) {
  const label = product.ativo ? "Inativar produto" : "Reativar produto";
  return <Dialog title={label} detail={product.ativo ? "Novas movimentações ficam bloqueadas até a reativação." : "O produto voltará a aceitar movimentações de estoque."} close={close}>
    <ActionForm close={close} label={label} submit={() => save(product)}>
      <strong>{product.nome}</strong>
    </ActionForm>
  </Dialog>;
}
