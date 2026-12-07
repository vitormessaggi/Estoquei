"use client";

import { useEffect, useState } from "react";
import { request } from "../lib/api";
import Workspace from "./workspace";

export default function Session() {
  const [account, setAccount] = useState(null);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let stale = false;
    request("sessao")
      .then((profile) => { if (!stale) setAccount(profile); })
      .catch((failure) => {
        if (!stale && failure.status !== 401) setError(failure.message);
      })
      .finally(() => { if (!stale) setChecking(false); });

    function expire() {
      setAccount(null);
      setError("Sua sessão expirou. Entre novamente.");
    }
    window.addEventListener("estoquei:session-expired", expire);
    return () => {
      stale = true;
      window.removeEventListener("estoquei:session-expired", expire);
    };
  }, []);

  function clearSection() {
    const { pathname, search } = window.location;
    window.history.replaceState(null, "", pathname + search);
  }

  async function signIn(event) {
    event.preventDefault();
    if (checking || busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const profile = await request("sessao", "POST", {
        email: form.get("email").trim(),
        senha: form.get("senha"),
      });
      clearSection();
      setAccount(profile);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    await request("sessao", "DELETE");
    clearSection();
    setError("");
    setAccount(null);
  }

  if (account) return <Workspace account={account} signOut={signOut} />;

  return <main className="login-screen">
    <section className="login-card" aria-labelledby="login-title">
      <div className="login-logo"><img src="/estoquei-logo.jpg" alt="Estoquei" /></div>
      <h1 id="login-title">Entrar no Estoquei</h1>
      <form className="login-form" method="post" onSubmit={signIn} aria-busy={checking || busy}>
        <label htmlFor="login-email">E-mail</label>
        <input id="login-email" type="email" name="email" autoComplete="username"
          placeholder="voce@exemplo.com" maxLength={254} required />
        <label htmlFor="login-password">Senha</label>
        <input id="login-password" type="password" name="senha"
          autoComplete="current-password" maxLength={128} required />
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="button primary" type="submit" disabled={checking || busy}>
          {checking ? "Verificando sessão…" : busy ? "Entrando…" : "Entrar"}
        </button>
      </form>
    </section>
  </main>;
}
