import type { CookieSerializeOptions } from "@fastify/cookie";

export { COOKIE_SESSAO } from "@raiz/shared";

/**
 * Prazos da spec auth, "Expiração de sessão". Os 30 minutos de inatividade não
 * estão aqui: só a interface sabe se há interação, e ela chama `bloquear`.
 */
export const SESSAO_VALIDADE_MS = 7 * 24 * 60 * 60 * 1000;
export const SESSAO_SEM_ACESSO_MS = 8 * 60 * 60 * 1000;

export const LOGIN_MAX_FALHAS = 5;
export const LOGIN_JANELA_MS = 5 * 60 * 1000;

/**
 * `secure: true` sempre — Chrome e Firefox aceitam cookie Secure em
 * http://localhost, então o desenvolvimento local não precisa de exceção.
 */
export const OPCOES_COOKIE: CookieSerializeOptions = {
  httpOnly: true,
  secure: true,
  sameSite: "strict",
  path: "/",
};
