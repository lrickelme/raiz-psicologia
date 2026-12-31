"use client";

import { useEffect } from "react";
import { Botao } from "@/components/ui/botao";

// O endereço continua o da tela pedida, então recarregar leva a ela.
function tentar() {
  if (window.location.pathname === "/offline") window.location.replace("/");
  else window.location.reload();
}

const TENTATIVA_MS = 5000;

/** Só recarrega com o servidor respondendo: antes disso, voltaria para esta mesma página. */
async function voltarSePuder() {
  try {
    await fetch("/manifest.webmanifest", { method: "HEAD", cache: "no-store", signal: AbortSignal.timeout(TENTATIVA_MS) });
    tentar();
  } catch {
    // ainda sem rede
  }
}

export function TentarDeNovo() {
  useEffect(() => {
    window.addEventListener("online", voltarSePuder);
    // `online` pode vir antes de a rede funcionar, ou não vir. Em `/offline`
    // aberta pelo endereço não há tela pedida para onde voltar.
    const insistir =
      window.location.pathname === "/offline" ? undefined : window.setInterval(voltarSePuder, TENTATIVA_MS);
    return () => {
      window.removeEventListener("online", voltarSePuder);
      window.clearInterval(insistir);
    };
  }, []);
  return (
    <Botao className="min-h-11" onClick={tentar}>
      Tentar de novo
    </Botao>
  );
}
