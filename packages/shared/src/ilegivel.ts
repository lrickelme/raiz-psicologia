/**
 * Devolvido no lugar de um campo cifrado que não pôde ser decifrado (spec
 * criptografia). A API recusa gravá-lo: escrever o marcador por cima apagaria
 * um dado que ainda pode ser recuperável.
 */
export const CONTEUDO_ILEGIVEL = "[Conteúdo ilegível: não foi possível decifrar este registro]";

export function ehIlegivel(texto: string | null | undefined): boolean {
  return texto?.trim() === CONTEUDO_ILEGIVEL;
}
