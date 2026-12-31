"use client";

export type Consulta = { error: Error | null; isFetching: boolean; refetch: () => unknown };

/** Refaz a leitura que falhou: instalado, o aplicativo não tem o recarregar do navegador. */
export function BotaoRepetir({ consulta }: { consulta: Consulta }) {
  return (
    <button
      type="button"
      disabled={consulta.isFetching}
      onClick={() => void consulta.refetch()}
      className="font-semibold text-raiz-vinho underline hover:text-raiz-vinho-escuro disabled:opacity-60 toque:min-h-11 toque:px-2"
    >
      {consulta.isFetching ? "Tentando…" : "Tentar de novo"}
    </button>
  );
}
