import type { StatusTopico } from "@raiz/shared";

/** Agrupamento à vista em tela estreita. Lido no servidor, por isso fora dos componentes de cliente. */
export const COOKIE_GRUPO = "raiz_estudos_grupo";

export function ehGrupo(valor: unknown): valor is StatusTopico {
  return valor === "A_ESTUDAR" || valor === "EM_ESTUDO" || valor === "CONCLUIDO";
}
