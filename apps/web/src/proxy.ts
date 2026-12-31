import { COOKIE_BLOQUEIO_PENDENTE, COOKIE_SESSAO, type SessaoCorrente } from "@raiz/shared";
import { NextResponse, type NextRequest } from "next/server";
import { API_INTERNAL_URL } from "@/lib/api-interna";

function paraLogin(request: NextRequest): NextResponse {
  const url = new URL("/login", request.url);
  const { pathname, search } = request.nextUrl;
  if (pathname !== "/") url.searchParams.set("de", `${pathname}${search}`);
  const resposta = NextResponse.redirect(url);
  // Sem sessão não há o que bloquear; o próximo login não deve herdar a pendência.
  resposta.cookies.delete(COOKIE_BLOQUEIO_PENDENTE);
  return resposta;
}

/**
 * Toda rota de página exige sessão. Sem cookie, vai direto para o login; com
 * cookie, a API confirma a sessão. Se ela está bloqueada, a resposta é a tela de
 * bloqueio no mesmo endereço, sem que a rota pedida chegue a buscar dados.
 */
export async function proxy(request: NextRequest): Promise<NextResponse> {
  if (!request.cookies.has(COOKIE_SESSAO)) return paraLogin(request);

  const chamar = (rota: string, method = "GET") =>
    fetch(`${API_INTERNAL_URL}/api/v1/auth/${rota}`, {
      method,
      headers: { cookie: request.headers.get("cookie") ?? "" },
      cache: "no-store",
    });

  // Bloqueio feito sem rede: registrado antes de qualquer tela.
  const pendente = request.cookies.has(COOKIE_BLOQUEIO_PENDENTE);
  if (pendente) {
    const registro = await chamar("bloquear", "POST");
    if (!registro.ok && registro.status !== 401) {
      throw new Error(`API respondeu ${registro.status} ao registrar o bloqueio`);
    }
  }

  const upstream = await chamar("sessao");

  if (upstream.status === 401) {
    const resposta = paraLogin(request);
    resposta.cookies.delete(COOKIE_SESSAO);
    return resposta;
  }
  if (!upstream.ok) {
    throw new Error(`API respondeu ${upstream.status} ao validar a sessão`);
  }

  const { bloqueada }: SessaoCorrente = await upstream.json();
  const resposta = bloqueada ? NextResponse.rewrite(new URL("/bloqueio", request.url)) : NextResponse.next();
  if (pendente) resposta.cookies.delete(COOKIE_BLOQUEIO_PENDENTE);
  return resposta;
}

export const config = {
  matcher: [
    {
      // Fora: o BFF (a API responde 401 por conta própria), o login, a página
      // offline (sem dados, guardada pelo service worker), os
      // assets do Next e arquivos com extensão.
      source: "/((?!api/|login|offline$|_next/|.*\\.).*)",
      // Prefetch não é acesso: links visíveis na tela não devem adiar o
      // bloqueio de 8 horas. O layout `(app)` barra a renderização
      // de prefetch sem sessão.
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
