"use client";

import { useEffect } from "react";

/** Só em produção: no desenvolvimento, atrapalharia a recarga dos módulos. */
export function RegistrarSw() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register(`/sw.js?v=${process.env.VERSAO_BUILD}`, { updateViaCache: "none" })
      // Sem ele o aplicativo funciona igual; só não abre sem rede.
      .catch((erro) => console.warn("Service worker não registrado:", erro));
  }, []);
  return null;
}
