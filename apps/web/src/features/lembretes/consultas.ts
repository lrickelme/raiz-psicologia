"use client";

import type { Lembrete } from "@raiz/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { chamarApi } from "@/lib/api-cliente";

const chaveLembretes = ["lembretes"] as const;

/** Com o painel recolhido, os textos nem são pedidos ao servidor. */
export function useLembretes(visivel: boolean) {
  return useQuery({
    queryKey: chaveLembretes,
    queryFn: () => chamarApi<Lembrete[]>("/lembretes"),
    enabled: visivel,
  });
}

/** Toda escrita relê a lista: a ordem do painel é regra do servidor. */
function useEscrita<Entrada, Saida>(
  escrever: (entrada: Entrada) => Promise<Saida>,
  onSuccess?: () => void,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: escrever,
    onSuccess,
    onSettled: () => queryClient.invalidateQueries({ queryKey: chaveLembretes }),
  });
}

export const useCriar = () =>
  useEscrita((texto: string) => chamarApi<Lembrete>("/lembretes", { method: "POST", corpo: { texto } }));

export const useAlterar = () =>
  useEscrita(({ id, texto }: { id: string; texto: string }) =>
    chamarApi<Lembrete>(`/lembretes/${id}`, { method: "PATCH", corpo: { texto } }),
  );

export const useFixar = () =>
  useEscrita(({ id, fixar }: { id: string; fixar: boolean }) =>
    chamarApi<Lembrete>(`/lembretes/${id}/${fixar ? "fixar" : "desafixar"}`, { method: "POST" }),
  );

/** `aoExcluir` roda antes de a lista ser relida, com o cartão ainda montado. */
export const useExcluir = (aoExcluir: () => void) =>
  useEscrita((id: string) => chamarApi<void>(`/lembretes/${id}`, { method: "DELETE" }), aoExcluir);
