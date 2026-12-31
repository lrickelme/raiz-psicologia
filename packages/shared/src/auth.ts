import { z } from "zod";

/** Cookie `HttpOnly` com o token da sessão. */
export const COOKIE_SESSAO = "raiz_sessao";

/**
 * Bloqueio feito sem rede e ainda não registrado no servidor. Só um marcador,
 * escrito pela interface e lido pelo proxy do Next.
 */
export const COOKIE_BLOQUEIO_PENDENTE = "raiz_bloqueio_pendente";

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("E-mail inválido"),
  senha: z.string().min(1, "Informe a senha"),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const desbloqueioSchema = loginSchema.pick({ senha: true });

export type DesbloqueioInput = z.infer<typeof desbloqueioSchema>;

/** Corpo de `GET /api/v1/auth/sessao`. */
export type SessaoCorrente = {
  usuario: { id: string; nome: string; email: string };
  /** ISO-8601: 7 dias após o login, com ou sem uso. */
  expiraEm: string;
  bloqueada: boolean;
};
