import type { Evolucao } from "@raiz/shared";

/**
 * Texto de editor aberto quando a tela foi bloqueada. Só em memória da página:
 * armazenamento do navegador é proibido para texto clínico (spec prontuario,
 * "Rascunho sem perda").
 */
export type Retido =
  | { tipo: "nova"; texto: string }
  | { tipo: "retificacao"; texto: string; evolucao: Evolucao };

const retidos = new Map<string, Retido>();

const chave = (pacienteId: string, atendimentoId: string | null) => `${pacienteId}/${atendimentoId ?? ""}`;

export function reter(pacienteId: string, atendimentoId: string | null, retido: Retido): void {
  retidos.set(chave(pacienteId, atendimentoId), retido);
}

export function textoRetido(pacienteId: string, atendimentoId: string | null): Retido | undefined {
  return retidos.get(chave(pacienteId, atendimentoId));
}

export function esquecer(pacienteId: string, atendimentoId: string | null): void {
  retidos.delete(chave(pacienteId, atendimentoId));
}
