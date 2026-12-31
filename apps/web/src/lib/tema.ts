/**
 * Valores de `globals.css` que o TypeScript também precisa saber. O CSS é a
 * fonte; `tema.test.ts` falha se os dois divergirem.
 */

/** Ponto de corte entre apresentação estreita e ampla: 768px (`--breakpoint-ampla`). */
export const CORTE_AMPLA = "48rem";
export const MIDIA_AMPLA = `(min-width: ${CORTE_AMPLA})`;

/** `--color-raiz-marrom`: barra de status e tela de abertura do aplicativo instalado. */
export const COR_TEMA = "#46342a";
/** `--color-raiz-areia`. */
export const COR_FUNDO = "#f3e9dc";
