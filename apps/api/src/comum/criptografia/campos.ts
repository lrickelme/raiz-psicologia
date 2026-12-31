import type { Prisma } from "@prisma/client";

export type CamposCriptografados = Partial<Record<Prisma.ModelName, readonly string[]>>;

/**
 * Colunas cifradas em repouso: dado clínico (project.md, restrições
 * regulatórias) e texto livre que cita paciente por uso normal, o do lembrete.
 */
export const CAMPOS_CRIPTOGRAFADOS: CamposCriptografados = {
  Atendimento: ["motivo", "motivoDispensa"],
  Evolucao: ["texto"],
  Lembrete: ["texto"],
  RascunhoEvolucao: ["texto"],
};
