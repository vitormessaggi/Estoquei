import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const backend = (process.env.ESTOQUEI_API_URL || "http://127.0.0.1:8080/api/v1").replace(/\/$/, "");
const cookieName = "estoquei_session";
const duration = 60 * 60 * 8;
const key = process.env.ESTOQUEI_SESSION_SECRET
  ? createHash("sha256").update(process.env.ESTOQUEI_SESSION_SECRET).digest()
  : randomBytes(32);
const uuid = "[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}";
const inventory = new RegExp(`^produtos(?:/${uuid}(?:/(?:status|movimentacoes))?)?$`, "i");

function problem(detail, status) {
  return NextResponse.json({ detail }, { status, headers: { "Cache-Control": "no-store" } });
}

function seal(authorization) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const data = JSON.stringify({ authorization, expires: Date.now() + duration * 1000 });
  const encrypted = Buffer.concat([cipher.update(data, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64url");
}

function unseal(cookie) {
  if (!cookie) return null;
  try {
    const data = Buffer.from(cookie, "base64url");
    const decipher = createDecipheriv("aes-256-gcm", key, data.subarray(0, 12));
    decipher.setAuthTag(data.subarray(12, 28));
    const session = JSON.parse(Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]).toString());
    return session.expires > Date.now() ? session.authorization : null;
  } catch {
    return null;
  }
}

function sameOrigin(request) {
  try {
    const origin = new URL(request.headers.get("origin"));
    return origin.host === request.headers.get("host") && ["http:", "https:"].includes(origin.protocol);
  } catch {
    return false;
  }
}

function cookieOptions(request, maxAge) {
  return {
    httpOnly: true,
    sameSite: "strict",
    secure: request.nextUrl.protocol === "https:" || request.headers.get("x-forwarded-proto") === "https",
    maxAge,
    path: "/api",
  };
}

async function forward(path, method, authorization, body, query = "") {
  const headers = { Accept: "application/json" };
  if (authorization) headers.Authorization = authorization;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  return fetch(`${backend}/${path}${query}`, {
    method, headers, body, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000),
  });
}

async function proxyResponse(response) {
  const headers = { "Cache-Control": "no-store", "Content-Type": "application/json" };
  return new NextResponse(await response.text(), { status: response.status, headers });
}

async function handle(request, { params }) {
  const path = (await params).path?.join("/") ?? "";
  const method = request.method;
  if (method !== "GET" && !sameOrigin(request)) return problem("Origem da requisição inválida.", 403);
  const authorization = unseal(request.cookies.get(cookieName)?.value);

  try {
    if (path === "sessao") {
      if (method === "DELETE") {
        const response = NextResponse.json({ ok: true });
        response.cookies.set(cookieName, "", cookieOptions(request, 0));
        return response;
      }
      if (method === "GET") {
        if (!authorization) return problem("Entre na sua conta para continuar.", 401);
        return proxyResponse(await forward("contas/me", method, authorization));
      }
      if (method !== "POST") return problem("Método indisponível.", 405);
      const { email, senha } = await request.json().catch(() => ({})) ?? {};
      if (typeof email !== "string" || typeof senha !== "string" || !email.trim() || !senha ||
          email.length > 254 || email.includes(":") || senha.length > 128) {
        return problem("Informe um e-mail e uma senha válidos.", 400);
      }
      const basic = `Basic ${Buffer.from(`${email.trim()}:${senha}`).toString("base64")}`;
      const profile = await forward("contas/me", "GET", basic);
      if (profile.status === 401) return problem("E-mail ou senha incorretos.", 401);
      const response = await proxyResponse(profile);
      if (profile.ok) response.cookies.set(cookieName, seal(basic), cookieOptions(request, duration));
      return response;
    }

    const allowed = (inventory.test(path) && method !== "DELETE") ||
      (path === "produtos/operacao" && method === "GET") ||
      (path === "lojas" && ["GET", "POST"].includes(method)) ||
      (path === "lojas/ativas" && method === "GET") ||
      (path === "vendas/indicadores" && method === "GET") ||
      (["equipe", "compras", "vendas", "sugestoes"].includes(path) && ["GET", "POST"].includes(method)) ||
      (new RegExp(`^lojas/${uuid}/(renovar|ativar|pausar|desativar|excluir)$`, "i").test(path) && method === "POST") ||
      (new RegExp(`^compras/${uuid}/nf$`, "i").test(path) && method === "PUT") ||
      (new RegExp(`^(vendas/${uuid}/embalar|sugestoes/${uuid}/(aprovar|recusar))$`, "i").test(path) && method === "POST");
    if (!allowed) return problem("Rota indisponível.", 404);
    if (!authorization) return problem("Sua sessão expirou. Entre novamente.", 401);
    const body = method === "GET" ? undefined : await request.text();
    const response = await forward(path, method, authorization, body, request.nextUrl.search);
    if (response.status === 401) return problem("Sua sessão expirou. Entre novamente.", 401);
    if (response.status === 403) return problem("Seu perfil não tem acesso a esta operação.", 403);
    return proxyResponse(response);
  } catch (error) {
    console.error("Falha na comunicação com a API do Estoquei:", error.cause?.code ?? error.name);
    return problem("Não foi possível acessar a API do Estoquei. Tente novamente.", 502);
  }
}

export { handle as GET, handle as POST, handle as PUT, handle as DELETE };
