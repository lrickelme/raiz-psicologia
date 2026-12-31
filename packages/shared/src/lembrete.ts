import { z } from "zod";

/** O que cabe num post-it (spec lembretes, "Criação em um campo"). */
export const TAMANHO_MAXIMO_LEMBRETE = 500;

/**
 * `POST /api/v1/lembretes` e `PATCH /api/v1/lembretes/:id`. Só o texto: um
 * `fixadoEm` no corpo é descartado, porque a data é do servidor e só muda por
 * `/fixar` e `/desafixar`.
 */
export const lembreteEntradaSchema = z.object({
  texto: z
    .string({ required_error: "Escreva o lembrete", invalid_type_error: "Escreva o lembrete" })
    .trim()
    .min(1, "Escreva o lembrete")
    .max(TAMANHO_MAXIMO_LEMBRETE, `O lembrete vai até ${TAMANHO_MAXIMO_LEMBRETE} caracteres`),
});
export type LembreteDados = z.output<typeof lembreteEntradaSchema>;

export type Lembrete = {
  id: string;
  texto: string;
  /** Instante em que foi fixado; `null` se não está fixado. */
  fixadoEm: string | null;
  criadoEm: string;
  atualizadoEm: string;
};
