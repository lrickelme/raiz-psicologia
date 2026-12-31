"use client";

import { useEffect } from "react";
import { Botao } from "@/components/ui/botao";

// O endereço continua o da tela pedida, então recarregar leva a ela.
function tentar() {
  if (window.location.pathname === "/offline") window.location.replace("/");
  else window.location.reload();
}

export function TentarDeNovo() {
  useEffect(() => {
    window.addEventListener("online", tentar);
    return () => window.removeEventListener("online", tentar);
  }, []);
  return (
    <Botao className="min-h-11" onClick={tentar}>
      Tentar de novo
    </Botao>
  );
}
