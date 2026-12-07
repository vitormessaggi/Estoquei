"use client";

import { useEffect, useState } from "react";
import {
  ArrowLeftRight, Bell, Boxes, Cable, ChevronRight, LayoutDashboard, LogIn, LogOut,
  Menu, Plus, ShoppingBag, Store, Tags, X,
} from "lucide-react";
import Dashboard from "./dashboard";
import { EmployeeStock, Stores } from "./access";
import { Catalog, Integrations, Listings, Movements, Orders } from "./sections";
import { AccountDialog, ListingDialog, MovementDialog, ProductDialog, StatusDialog, StoreDialog } from "./dialogs";
import { allProducts, request } from "../lib/api";
import { demoListings, demoMovements, demoProducts } from "../lib/demo";

const navigation = [
  { id: "visao-geral", title: "Visão geral", icon: LayoutDashboard },
  { id: "catalogo", title: "Catálogo", icon: Boxes },
  { id: "movimentacoes", title: "Movimentações", icon: ArrowLeftRight },
  { id: "pedidos", title: "Pedidos", icon: ShoppingBag },
  { id: "integracoes", title: "Integrações", icon: Cable },
  { id: "anuncios", title: "Anúncios e kits", icon: Tags },
];

const storeSection = { id: "lojas", title: "Lojas", icon: Store };
const profileNames = { ADMIN: "Administrador", DONO: "Dono da loja", FUNCIONARIO: "Funcionário" };

function firstSection(profile) {
  if (profile?.perfil === "ADMIN") return "lojas";
  if (profile?.perfil === "FUNCIONARIO") return "movimentacoes";
  return "visao-geral";
}

export default function Workspace() {
  const [requestedView, setView] = useState("visao-geral");
  const [mobile, setMobile] = useState(false);
  const [account, setAccount] = useState(null);
  const [sampleProducts, setSampleProducts] = useState(demoProducts);
  const [realProducts, setRealProducts] = useState([]);
  const [sampleMoves, setSampleMoves] = useState(demoMovements);
  const [realMoves, setRealMoves] = useState([]);
  const [catalogPending, setCatalogPending] = useState(false);
  const [catalogError, setCatalogError] = useState("");
  const [revision, setRevision] = useState(0);
  const [filter, setFilter] = useState("ativos");
  const [period, setPeriod] = useState(7);
  const [channel, setChannel] = useState("all");
  const [productId, setProductId] = useState("");
  const [historyPage, setHistoryPage] = useState(0);
  const [history, setHistory] = useState({ items: [], totalPages: 0, pending: false, error: "" });
  const [listings, setListings] = useState(() => demoListings.map((listing) => ({
    ...listing, productId: demoProducts.find((product) => product.sku === listing.sku)?.id,
  })));
  const [listingFilter, setListingFilter] = useState("all");
  const [channelStates, setChannelStates] = useState({});
  const [modal, setModal] = useState(null);
  const [notice, setNotice] = useState("");

  const demo = !account;
  const admin = account?.perfil === "ADMIN";
  const employee = account?.perfil === "FUNCIONARIO";
  const canManageProducts = demo || account?.perfil === "DONO";
  const available = admin ? [storeSection] : employee ? navigation.slice(2, 3) : navigation;
  const view = available.some((item) => item.id === requestedView) ? requestedView : firstSection(account);
  const products = demo ? sampleProducts : realProducts;
  const lowStock = products.filter((item) => item.ativo && item.estoqueBaixo).length;
  const section = available.find((item) => item.id === view);
  const accountName = account?.nomeLoja ?? "Loja de exemplo";
  const initials = accountName.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]).join("").toUpperCase();

  useEffect(() => {
    const readHash = () => {
      const target = window.location.hash.slice(1);
      setView(target || "visao-geral");
    };
    readHash();
    window.addEventListener("hashchange", readHash);
    let stale = false;
    request("sessao").then((profile) => {
      if (!stale) {
        setCatalogPending(profile.perfil !== "ADMIN");
        setAccount(profile);
      }
    }).catch(() => {});
    return () => {
      stale = true;
      window.removeEventListener("hashchange", readHash);
    };
  }, []);

  useEffect(() => {
    if (!account || admin) return;
    let stale = false;
    let loading = false;
    async function refresh() {
      if (document.hidden || loading) return;
      loading = true;
      try {
        const items = employee
          ? (await allProducts(true, true)).map((item) => ({ ...item, ativo: true }))
          : (await Promise.all([allProducts(), allProducts(false)])).flat();
        if (!stale) {
          setRealProducts(items);
          setCatalogError("");
        }
      } catch (error) {
        if (!stale) {
          if (error.status === 401) {
            setAccount(null);
            setRealProducts([]);
            setRealMoves([]);
            setProductId("");
            setNotice("Sua sessão expirou. Entre novamente para acessar sua loja.");
          } else {
            setCatalogError(error.message);
          }
        }
      } finally {
        loading = false;
        if (!stale) setCatalogPending(false);
      }
    }
    refresh();
    const timer = window.setInterval(refresh, 20000);
    window.addEventListener("focus", refresh);
    return () => {
      stale = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [account, admin, employee, revision]);

  useEffect(() => {
    if (!account || !canManageProducts || view !== "movimentacoes" || !productId) return;
    let stale = false;
    setHistory({ items: [], totalPages: 0, pending: true, error: "" });
    request(`produtos/${productId}/movimentacoes?page=${historyPage}&size=20`)
      .then((result) => { if (!stale) setHistory({ ...result, pending: false, error: "" }); })
      .catch((error) => { if (!stale) setHistory({ items: [], totalPages: 0, pending: false, error: error.message }); });
    return () => { stale = true; };
  }, [account, canManageProducts, productId, historyPage, revision, view]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 5500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  function navigate(target, nextFilter) {
    if (target === "catalogo") setFilter(nextFilter ?? "ativos");
    if (window.location.hash !== `#${target}`) window.location.hash = target;
    setView(target);
    setMobile(false);
    window.scrollTo({ top: 0 });
  }

  function selectProduct(id) {
    setProductId(id);
    setHistoryPage(0);
  }

  function openHistory(product) {
    selectProduct(product.id);
    navigate("movimentacoes");
  }

  function openProduct(product) {
    setModal({ kind: "product", product });
  }

  function openMovement(product, type) {
    setModal({ kind: "movement", product, type });
  }

  function done(message) {
    setModal(null);
    setNotice(message);
  }

  async function authenticate(data) {
    const profile = await request("sessao", "POST", data);
    setRealProducts([]);
    setRealMoves([]);
    setCatalogError("");
    setCatalogPending(profile.perfil !== "ADMIN");
    setProductId("");
    setAccount(profile);
    navigate(firstSection(profile));
    done(`Sessão iniciada como ${profileNames[profile.perfil]}.`);
  }

  async function saveStore(data) {
    await request("lojas", "POST", data);
    setRevision((version) => version + 1);
    done("Loja cadastrada.");
  }

  async function logout() {
    try {
      await request("sessao", "DELETE");
      setAccount(null);
      setRealProducts([]);
      setRealMoves([]);
      setCatalogError("");
      setProductId("");
      navigate("visao-geral");
      setNotice("Você saiu da sua loja.");
    } catch (error) {
      setNotice(error.message);
    }
  }

  async function saveProduct(product, data) {
    if (!data.nome) throw new Error("Informe o nome do produto.");
    if (demo) {
      if (products.some((entry) => entry.sku === data.sku && entry.id !== product?.id)) throw new Error("Este SKU já existe.");
      const updated = { id: crypto.randomUUID(), ativo: true, saldo: 0, ...product, ...data };
      updated.estoqueBaixo = updated.saldo <= updated.estoqueMinimo;
      setSampleProducts((current) => product ? current.map((entry) => entry.id === product.id ? updated : entry) : [...current, updated]);
    } else {
      const updated = await request(product ? `produtos/${product.id}` : "produtos", product ? "PUT" : "POST", data);
      setRealProducts((current) => product ? current.map((entry) => entry.id === product.id ? updated : entry) : [...current, updated]);
      setRevision((version) => version + 1);
    }
    done(product ? "Produto atualizado." : "Produto cadastrado.");
  }

  async function saveMovement(id, data) {
    if (!data.motivo) throw new Error("Informe o motivo da movimentação.");
    const product = products.find((item) => item.id === id && item.ativo);
    if (!product) throw new Error("Selecione um produto ativo.");

    if (demo) {
      const balance = product.saldo + (data.tipo === "SAIDA" ? -data.quantidade : data.quantidade);
      if (balance < 0) throw new Error("Saldo insuficiente para esta saída.");
      if (!Number.isSafeInteger(balance)) throw new Error("A quantidade ultrapassa o limite suportado.");
      setSampleProducts((current) => current.map((entry) => entry.id === id ? {
        ...entry, saldo: balance, estoqueBaixo: balance <= entry.estoqueMinimo,
      } : entry));
      setSampleMoves((current) => [{
        ...data, id: crypto.randomUUID(), produtoId: id, saldoApos: balance, criadoEm: new Date().toISOString(),
      }, ...current]);
    } else {
      const movement = await request(`produtos/${id}/movimentacoes`, "POST", data);
      setRealMoves((current) => [movement, ...current.filter((entry) => entry.id !== movement.id)]);
      setRevision((version) => version + 1);
    }
    done("Movimentação registrada.");
  }

  async function changeStatus(product) {
    if (demo) {
      setSampleProducts((current) => current.map((entry) => entry.id === product.id ? { ...entry, ativo: !entry.ativo } : entry));
    } else {
      const updated = await request(`produtos/${product.id}/status`, "PUT", { ativo: !product.ativo });
      setRealProducts((current) => current.map((entry) => entry.id === product.id ? updated : entry));
      setRevision((version) => version + 1);
    }
    done(product.ativo ? "Produto inativado." : "Produto reativado.");
  }

  function saveListing(listing, data) {
    if (!data.name) throw new Error("Informe o nome do anúncio.");
    const item = { ...listing, ...data, id: listing?.id ?? crypto.randomUUID() };
    setListings((current) => listing ? current.map((entry) => entry.id === item.id ? item : entry) : [...current, item]);
    done("Vínculo salvo na demonstração.");
  }

  function goListings(id) {
    setListingFilter(id);
    navigate("anuncios");
  }

  const sharedFilters = { period, setPeriod, channel, setChannel };
  const sampleHistory = sampleMoves.filter((item) => !productId || item.produtoId === productId);
  const displayedHistory = demo ? sampleHistory : productId ? history.items : [];
  const close = () => setModal(null);

  return <div className="shell">
    {mobile && <button className="mobile-scrim" aria-label="Fechar navegação" onClick={() => setMobile(false)} />}
    <aside className={`sidebar ${mobile ? "is-open" : ""}`}>
      <button className="brand" onClick={() => navigate(firstSection(account))} aria-label="Página inicial do Estoquei">
        <img src="/estoquei-logo.jpg" alt="" />
      </button>
      <div className="store-switch">
        <span className="store-icon"><Store size={17} /></span>
        <div><strong>{accountName}</strong><small>{demo ? "Ambiente de demonstração" : profileNames[account.perfil]}</small></div>
      </div>

      <nav aria-label="Navegação principal">
        <p>{admin ? "ADMINISTRAÇÃO" : "OPERAÇÃO"}</p>
        {available.slice(0, 4).map(({ id, title, icon: Icon }) => <button key={id} className="nav-item"
          aria-current={view === id ? "page" : undefined} onClick={() => navigate(id)}>
          <Icon size={18} strokeWidth={1.8} /><span>{title}</span>
        </button>)}
        {canManageProducts && <p>CANAIS</p>}
        {available.slice(4).map(({ id, title, icon: Icon }) => <button key={id} className="nav-item"
          aria-current={view === id ? "page" : undefined} onClick={() => { if (id === "anuncios") setListingFilter("all"); navigate(id); }}>
          <Icon size={18} strokeWidth={1.8} /><span>{title}</span>
        </button>)}
      </nav>

      <div className="sidebar-bottom">
        {demo ?
          <button onClick={() => setModal({ kind: "account" })} className="workspace-account"><LogIn size={18} /><span>Entrar na minha loja</span><ChevronRight size={15} /></button> :
          <button onClick={logout} className="workspace-account"><LogOut size={18} /><span>Sair da conta</span></button>}
      </div>
    </aside>

    <div className="main">
      <header className="topbar">
        <div className="topbar-left">
          <button className="icon-button mobile-menu" aria-label="Abrir navegação" onClick={() => setMobile(true)}><Menu size={21} /></button>
          <div className="breadcrumb"><span>{admin ? "Administração" : "Operação"}</span><ChevronRight size={13} /><strong>{section.title}</strong></div>
        </div>
        <div className="topbar-actions">
          {demo && <span className="demo-label"><i /> Demonstração</span>}
          {canManageProducts && <button className="icon-button notification" aria-label="Ver alertas de estoque" title="Ver alertas de estoque" onClick={() => navigate("catalogo", "baixo")}>
            <Bell size={19} />{lowStock > 0 && <i />}
          </button>}
          {!admin && !employee && <button className="button primary top-cta" aria-label="Nova movimentação" onClick={() => openMovement()}><Plus size={18} /><span>Nova movimentação</span></button>}
          {demo ? <button className="avatar" aria-label="Entrar na minha loja" title="Entrar na minha loja" onClick={() => setModal({ kind: "account" })}>{initials}</button> :
            <span className="avatar" title={accountName}>{initials}</span>}
        </div>
      </header>

      <main className="content" id="conteudo">
        {catalogError && !demo && <div className="form-error page-error" role="alert">{catalogError}<button className="text-button" onClick={() => setRevision((version) => version + 1)}>Tentar novamente</button></div>}
        {admin && <Stores create={() => setModal({ kind: "store" })} revision={revision} />}
        {employee && <EmployeeStock products={products} pending={catalogPending} entries={realMoves} move={openMovement} />}
        {view === "visao-geral" && <Dashboard demo={demo} products={products} pending={catalogPending} movements={realMoves}
          navigate={navigate} move={openMovement} {...sharedFilters} />}
        {view === "catalogo" && <Catalog products={products} pending={catalogPending} filter={filter} setFilter={setFilter}
          create={() => openProduct()} edit={openProduct} move={openMovement} history={openHistory} status={(product) => setModal({ kind: "status", product })} />}
        {view === "movimentacoes" && canManageProducts && <Movements demo={demo} products={products} productId={productId} select={selectProduct}
          page={historyPage} setPage={setHistoryPage} move={openMovement} rows={displayedHistory} pages={demo || !productId ? 0 : history.totalPages}
          pending={!demo && history.pending} error={!demo && productId ? history.error : ""} />}
        {view === "pedidos" && <Orders demo={demo} {...sharedFilters} />}
        {view === "integracoes" && <Integrations demo={demo} states={channelStates} goListings={goListings}
          toggle={(id, state) => {
            const next = state === "Online" ? "Desconectado" : "Online";
            setChannelStates((current) => ({ ...current, [id]: next }));
            setNotice(next === "Online" ? "Conexão simulada." : "Desconexão simulada.");
          }} />}
        {view === "anuncios" && <Listings demo={demo} listings={listings} products={products} filter={listingFilter} setFilter={setListingFilter}
          edit={(listing) => setModal({ kind: "listing", listing })} />}
      </main>
    </div>

    {notice && <div className="toast" role="status">{notice}<button className="icon-button" aria-label="Dispensar mensagem" onClick={() => setNotice("")}><X size={17} /></button></div>}
    {modal?.kind === "account" && <AccountDialog close={close} authenticate={authenticate} />}
    {modal?.kind === "store" && admin && <StoreDialog close={close} save={saveStore} />}
    {modal?.kind === "product" && canManageProducts && <ProductDialog close={close} product={modal.product} save={saveProduct} />}
    {modal?.kind === "movement" && !admin && <MovementDialog close={close} product={modal.product} products={products} type={modal.type}
      save={saveMovement} create={canManageProducts ? () => openProduct() : null} />}
    {modal?.kind === "listing" && demo && <ListingDialog close={close} listing={modal.listing} products={products} save={saveListing} />}
    {modal?.kind === "status" && canManageProducts && <StatusDialog close={close} product={modal.product} save={changeStatus} />}
  </div>;
}
