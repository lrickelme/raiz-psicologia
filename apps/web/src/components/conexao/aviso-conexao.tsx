"use client";

import { useSyncExternalStore } from "react";

function assinar(aoMudar: () => void) {
  window.addEventListener("online", aoMudar);
  window.addEventListener("offline", aoMudar);
  return () => {
    window.removeEventListener("online", aoMudar);
    window.removeEventListener("offline", aoMudar);
  };
}

/** Faixa fixa enquanto o aparelho está sem rede; some quando ela volta. */
export function AvisoConexao() {
  const online = useSyncExternalStore(assinar, () => navigator.onLine, () => true);
  return (
    <div role="status" className="sticky top-[env(safe-area-inset-top)] z-20">
      {!online && (
        <p className="bg-raiz-ambar-suave px-raiz-conteudo-x py-2.5 text-raiz-corpo-sm font-semibold text-raiz-ambar-escuro">
          Sem conexão. O que está na tela pode estar desatualizado, e nada será gravado até a
          conexão voltar.
        </p>
      )}
    </div>
  );
}
