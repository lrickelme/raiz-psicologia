"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

export function Providers({ children }: { children: ReactNode }) {
  // Um cliente por montagem do layout: no servidor, nunca compartilhado entre
  // requisições; no navegador, estável entre renderizações.
  const [cliente] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          // Leitura sem rede espera e se refaz sozinha quando a conexão volta, sem
          // apagar o que já está na tela.
          queries: { staleTime: 30_000, retry: false },
          // Escrita falha na hora: enviá-la sozinha depois, fora da vista de quem
          // escreveu, seria sincronização offline.
          mutations: { networkMode: "always" },
        },
      }),
  );
  return <QueryClientProvider client={cliente}>{children}</QueryClientProvider>;
}
