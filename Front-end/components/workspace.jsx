"use client";

import { useEffect, useState } from "react";
import {
  ArrowLeftRight, Bell, Boxes, Cable, ChevronRight, LayoutDashboard, LogOut,
  Menu, Plus, ShoppingBag, Store, Tags, X,
} from "lucide-react";
import { OrdersBoard, PackedIndicator, Proposals, PurchaseIndicator, Team } from "./operations";
import Dashboard from "./dashboard";
import { EmployeeStock, Stores } from "./access";
import { Catalog, Integrations, Listings, Movements } from "./sections";
import { MovementDialog, ProductDialog, StatusDialog, StoreDialog } from "./dialogs";
import { allProducts, request } from "../lib/api";

const navigation = [
  { id: "visao-geral", title: "Visão geral", icon: LayoutDashboard },
  { id: "catalogo", title: "Catálogo", icon: Boxes },
  { id: "movimentacoes", title: "Movimentações", icon: ArrowLeftRight },
  { id: "pedidos", title: "Pedidos", icon: ShoppingBag },
  { id: "integracoes", title: "Integrações", icon: Cable },
  { id: "anuncios", title: "Anúncios e kits", icon: Tags },
];

const proposalsSection = { id: "aprovacoes", title: "Cadastros de produtos", icon: Boxes };
const teamSection = { id: "equipe", title: "Funcionários", icon: Store };
const storeSection = { id: "lojas", title: "Lojas", icon: Store };
const profileNames = { ADMIN: "Administrador", DONO: "Dono da loja", FUNCIONARIO: "Funcionário" };

function firstSection(profile) {
  if (profile.perfil === "ADMIN") return "lojas";
  if (profile.perfil === "FUNCIONARIO") return "movimentacoes";
  return "visao-geral";
}

export default function Workspace({ account, signOut }) {
  const [requestedView, setView] = useState("");
  const [ordersTab, setOrdersTab] = useState("vendas");
  const [mobile, setMobile] = useState(false);
  const [products, setProducts] = useState([]);
  const [movements, setMovements] = useState([]);
  const [catalogPending, setCatalogPending] = useState(account.perfil !== "ADMIN");
  const [catalogError, setCatalogError] = useState("");
  const [revision, setRevision] = useState(0);
  const [filter, setFilter] = useState("ativos");
  const [productId, setProductId] = useState("");
  const [historyPage, setHistoryPage] = useState(0);
  const [history, setHistory] = useState({ items: [], totalPages: 0, pending: false, error: "" });
  const [modal, setModal] = useState(null);
  const [notice, setNotice] = useState("");

  const admin = account.perfil === "ADMIN";
  const employee = account.perfil === "FUNCIONARIO";
  const canManageProducts = account.perfil === "DONO";
  const available = admin ? [storeSection] : employee ? [navigation[2], navigation[3], proposalsSection] : [...navigation.slice(0, 4), proposalsSection, teamSection, ...navigation.slice(4)];
  const view = available.some((item) => item.id === requestedView) ? requestedView : firstSection(account);
  const lowStock = products.filter((item) => item.ativo && item.estoqueBaixo).length;
  const section = available.find((item) => item.id === view);
  const accountName = account.nomeLoja;
  const initials = accountName.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]).join("").toUpperCase();

  useEffect(() => {
    const readHash = () => setView(window.location.hash.slice(1));
    readHash();
    window.addEventListener("hashchange", readHash);
    return () => window.removeEventListener("hashchange", readHash);
  }, []);

  useEffect(() => {
    if (admin) return;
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
          setProducts(items);
          setCatalogError("");
        }
      } catch (error) {
        if (!stale && error.status !== 401) setCatalogError(error.message);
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
  }, [admin, employee, revision]);

  useEffect(() => {
    if (!canManageProducts || view !== "movimentacoes" || !productId) return;
    let stale = false;
    setHistory({ items: [], totalPages: 0, pending: true, error: "" });
    request(`produtos/${productId}/movimentacoes?page=${historyPage}&size=20`)
      .then((result) => { if (!stale) setHistory({ ...result, pending: false, error: "" }); })
      .catch((error) => { if (!stale) setHistory({ items: [], totalPages: 0, pending: false, error: error.message }); });
    return () => { stale = true; };
  }, [canManageProducts, productId, historyPage, revision, view]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 5500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  function navigate(target, nextFilter) {
    if (target === "pedidos") setOrdersTab(nextFilter || "vendas");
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

  async function saveStore(data) {
    await request("lojas", "POST", data);
    setRevision((version) => version + 1);
    done("Loja cadastrada.");
  }

  async function logout() {
    try {
      await signOut();
    } catch (error) {
      setNotice(error.message);
    }
  }

  async function saveProduct(product, data) {
    if (!data.nome) throw new Error("Informe o nome do produto.");
    const updated = await request(product ? `produtos/${product.id}` : "produtos", product ? "PUT" : "POST", data);
    setProducts((current) => product ? current.map((entry) => entry.id === product.id ? updated : entry) : [...current, updated]);
    setRevision((version) => version + 1);
    done(product ? "Produto atualizado." : "Produto cadastrado.");
  }

  async function saveMovement(id, data) {
    if (!data.motivo) throw new Error("Informe o motivo da movimentação.");
    const product = products.find((item) => item.id === id && item.ativo);
    if (!product) throw new Error("Selecione um produto ativo.");

    const movement = await request(`produtos/${id}/movimentacoes`, "POST", data);
    setMovements((current) => [movement, ...current.filter((entry) => entry.id !== movement.id)]);
    setRevision((version) => version + 1);
    done("Movimentação registrada.");
  }

  async function changeStatus(product) {
    const updated = await request(`produtos/${product.id}/status`, "PUT", { ativo: !product.ativo });
    setProducts((current) => current.map((entry) => entry.id === product.id ? updated : entry));
    setRevision((version) => version + 1);
    done(product.ativo ? "Produto inativado." : "Produto reativado.");
  }

  const close = () => setModal(null);

  return <div className="shell">
    {mobile && <button className="mobile-scrim" aria-label="Fechar navegação" onClick={() => setMobile(false)} />}
    <aside className={`sidebar ${mobile ? "is-open" : ""}`}>
      <button className="brand" onClick={() => navigate(firstSection(account))} aria-label="Página inicial do Estoquei">
        <img src="/estoquei-logo.jpg" alt="" />
      </button>
      <div className="store-switch">
        <span className="store-icon"><Store size={17} /></span>
        <div><strong>{accountName}</strong><small>{profileNames[account.perfil]}</small></div>
      </div>

      <nav aria-label="Navegação principal">
        <p>{admin ? "ADMINISTRAÇÃO" : "OPERAÇÃO"}</p>
        {available.slice(0, 4).map(({ id, title, icon: Icon }) => <button key={id} className="nav-item"
          aria-current={view === id ? "page" : undefined} onClick={() => navigate(id)}>
          <Icon size={18} strokeWidth={1.8} /><span>{title}</span>
        </button>)}
        {available.slice(4).map(({ id, title, icon: Icon }) => <button key={id} className="nav-item"
          aria-current={view === id ? "page" : undefined} onClick={() => navigate(id)}>
          <Icon size={18} strokeWidth={1.8} /><span>{title}</span>
        </button>)}
      </nav>

      <div className="sidebar-bottom">
        <button onClick={logout} className="workspace-account"><LogOut size={18} /><span>Sair da conta</span></button>
      </div>
    </aside>

    <div className="main">
      <header className="topbar">
        <div className="topbar-left">
          <button className="icon-button mobile-menu" aria-label="Abrir navegação" onClick={() => setMobile(true)}><Menu size={21} /></button>
          <div className="breadcrumb"><span>{admin ? "Administração" : "Operação"}</span><ChevronRight size={13} /><strong>{section.title}</strong></div>
        </div>
        <div className="topbar-actions">
          {canManageProducts && <button className="icon-button notification" aria-label="Ver alertas de estoque" title="Ver alertas de estoque" onClick={() => navigate("catalogo", "baixo")}>
            <Bell size={19} />{lowStock > 0 && <i />}
          </button>}
          {!admin && !employee && <button className="button primary top-cta" aria-label="Nova movimentação" onClick={() => openMovement()}><Plus size={18} /><span>Nova movimentação</span></button>}
          <span className="avatar" title={accountName}>{initials}</span>
        </div>
      </header>

      <main className="content" id="conteudo">
        {catalogError && <div className="form-error page-error" role="alert">{catalogError}<button className="text-button" onClick={() => setRevision((version) => version + 1)}>Tentar novamente</button></div>}
        {admin && <Stores create={() => setModal({ kind: "store" })} revision={revision} />}
        {employee && view === "movimentacoes" && <EmployeeStock products={products} pending={catalogPending} entries={movements} move={openMovement} />}
        {view === "visao-geral" && <Dashboard products={products} pending={catalogPending} movements={movements}
          navigate={navigate} move={openMovement} />}
        {view === "visao-geral" && <><PackedIndicator /><PurchaseIndicator open={() => navigate("pedidos", "compras")} /></>}
        {view === "catalogo" && <Catalog products={products} pending={catalogPending} filter={filter} setFilter={setFilter}
          create={() => openProduct()} edit={openProduct} move={openMovement} history={openHistory} status={(product) => setModal({ kind: "status", product })} />}
        {view === "movimentacoes" && canManageProducts && <Movements products={products} productId={productId} select={selectProduct}
          page={historyPage} setPage={setHistoryPage} move={openMovement} rows={productId ? history.items : []} pages={productId ? history.totalPages : 0}
          pending={history.pending} error={productId ? history.error : ""} />}
        {view === "pedidos" && <OrdersBoard initialTab={ordersTab} employee={employee} products={products} changed={() => setRevision(v => v + 1)} />}
        {view === "aprovacoes" && <Proposals employee={employee} changed={() => setRevision(v => v + 1)} />}
        {view === "equipe" && <Team />}
        {view === "integracoes" && <Integrations />}
        {view === "anuncios" && <Listings />}
      </main>
    </div>

    {notice && <div className="toast" role="status">{notice}<button className="icon-button" aria-label="Dispensar mensagem" onClick={() => setNotice("")}><X size={17} /></button></div>}
    {modal?.kind === "store" && admin && <StoreDialog close={close} save={saveStore} />}
    {modal?.kind === "product" && canManageProducts && <ProductDialog close={close} product={modal.product} save={saveProduct} />}
    {modal?.kind === "movement" && !admin && <MovementDialog close={close} product={modal.product} products={products} type={modal.type}
      save={saveMovement} create={canManageProducts ? () => openProduct() : null} />}
    {modal?.kind === "status" && canManageProducts && <StatusDialog close={close} product={modal.product} save={changeStatus} />}
  </div>;
}
