"use client";

import { useEffect } from "react";
import { TelaBloqueio } from "@/features/auth/tela-bloqueio";
import { avisarAbas, ouvirAbas } from "@/lib/bloqueio";

// O endereço ainda é o da tela pedida: recarregar leva a ela.
const abrir = () => window.location.reload();

export function BloqueioDaPagina({ email }: { email: string }) {
  useEffect(() => ouvirAbas((aviso) => aviso === "desbloqueada" && abrir()), []);
  return (
    <TelaBloqueio
      email={email}
      aoEntrar={() => {
        avisarAbas("desbloqueada");
        abrir();
      }}
    />
  );
}
