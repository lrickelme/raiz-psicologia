import { useSyncExternalStore } from "react";
import { MIDIA_AMPLA } from "./tema";

function assinar(aoMudar: () => void) {
  const midia = window.matchMedia(MIDIA_AMPLA);
  midia.addEventListener("change", aoMudar);
  return () => midia.removeEventListener("change", aoMudar);
}

/**
 * Largura para a tela cuja estrutura muda, e não só o estilo. `null` no HTML do
 * servidor e na hidratação, quando ainda não se sabe: nesse momento renderize
 * as duas formas, com `ampla:hidden` e `hidden ampla:contents`, e o CSS mostra a
 * certa desde o primeiro quadro.
 */
export function useAmpla(): boolean | null {
  return useSyncExternalStore<boolean | null>(assinar, () => window.matchMedia(MIDIA_AMPLA).matches, () => null);
}
