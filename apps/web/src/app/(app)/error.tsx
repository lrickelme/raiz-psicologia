"use client";

import { Botao } from "@/components/ui/botao";

/** Falha do servidor ao montar a tela. Sem rede, quem aparece é `/offline`. */
export default function ErroDaTela({ retry }: { error: Error; retry: () => void }) {
  return (
    <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-4 px-raiz-conteudo-x py-12 text-center">
      <h1 className="font-raiz-display text-raiz-titulo font-semibold text-raiz-marrom">
        O sistema não conseguiu abrir esta tela
      </h1>
      <p className="max-w-[24rem] text-raiz-corpo leading-relaxed text-raiz-texto-secundario">
        A falha foi no servidor, não na sua conexão. Tente de novo em instantes.
      </p>
      <Botao className="min-h-11" onClick={() => retry()}>
        Tentar de novo
      </Botao>
    </div>
  );
}
