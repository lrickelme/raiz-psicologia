"use client";

import { dataLocal, ehIlegivel, hojeLocal, type Lembrete } from "@raiz/shared";
import { useRef, useState, type ComponentProps } from "react";
import { flushSync } from "react-dom";
import { formatarData } from "@/lib/formatar";
import { papelDoLembrete } from "./aparencia";
import { CampoLembrete } from "./campo-lembrete";
import { useAlterar, useExcluir, useFixar } from "./consultas";

/** Início do texto, para dar nome aos controles sem ler 500 caracteres. */
const resumir = (texto: string) => (texto.length > 40 ? `${texto.slice(0, 40).trimEnd()}…` : texto);

function Acao(props: ComponentProps<"button">) {
  return (
    <button
      type="button"
      className="rounded-full px-2 py-1 max-ampla:min-h-11 max-ampla:min-w-11 text-raiz-legenda font-semibold hover:bg-raiz-marrom/10 focus-visible:outline-2 focus-visible:outline-current"
      {...props}
    />
  );
}

type CartaoLembreteProps = {
  lembrete: Lembrete;
  onAnunciar: (mensagem: string) => void;
  /** Chamado com o cartão ainda na tela, para o painel decidir o destino do foco. */
  onExcluido: (cartao: HTMLElement) => void;
};

export function CartaoLembrete({ lembrete, onAnunciar, onExcluido }: CartaoLembreteProps) {
  const alterar = useAlterar();
  const fixar = useFixar();
  // `null` fora da edição.
  const [rascunho, setRascunho] = useState<string | null>(null);
  const cartao = useRef<HTMLElement>(null);
  const botaoEditar = useRef<HTMLButtonElement>(null);
  const excluir = useExcluir(() => {
    if (cartao.current) onExcluido(cartao.current);
  });

  const { id, texto, fixadoEm, criadoEm } = lembrete;
  const fixado = fixadoEm !== null;
  const ilegivel = ehIlegivel(texto);
  const resumo = resumir(texto);
  const erro = alterar.error ?? fixar.error ?? excluir.error;

  function fecharEdicao() {
    const focoNoCartao = cartao.current?.contains(document.activeElement);
    flushSync(() => setRascunho(null));
    if (focoNoCartao) botaoEditar.current?.focus();
  }

  function cancelar() {
    alterar.reset();
    fecharEdicao();
  }

  function salvar(novo: string) {
    if (alterar.isPending) return;
    if (novo === texto) return cancelar();
    alterar.mutate(
      { id, texto: novo },
      {
        onSuccess: () => {
          fecharEdicao();
          onAnunciar("Lembrete alterado.");
        },
      },
    );
  }

  function alternarFixado() {
    if (fixar.isPending) return;
    fixar.mutate(
      { id, fixar: !fixado },
      { onSuccess: () => onAnunciar(fixado ? "Lembrete desafixado." : "Lembrete fixado no topo.") },
    );
  }

  return (
    <article
      ref={cartao}
      // Recebe o foco quando o vizinho é excluído.
      tabIndex={-1}
      aria-label={`${fixado ? "Lembrete fixado" : "Lembrete"}: ${resumo}`}
      className={`flex flex-col gap-3 rounded-t-[4px] rounded-b-[10px] px-4 pt-4 pb-3 shadow-[0_8px_18px_-10px_rgb(70_52_42/0.45)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-raiz-vinho ${papelDoLembrete(id)} ${
        fixado ? "ring-2 ring-current" : ""
      }`}
    >
      {fixado && (
        <p className="flex items-center gap-1.5 text-raiz-legenda font-semibold">
          <svg aria-hidden width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
            <path d="M8 2h8v2l-1 1v6l3 3v2h-5v6l-1 1-1-1v-6H6v-2l3-3V5L8 4Z" />
          </svg>
          Fixado
        </p>
      )}

      {rascunho === null ? (
        <p className={`text-raiz-corpo leading-normal wrap-anywhere whitespace-pre-line ${ilegivel ? "italic" : ""}`}>{texto}</p>
      ) : (
        <CampoLembrete
          rotulo={`Editar “${resumo}”`}
          acao="Salvar"
          valor={rascunho}
          onValor={setRascunho}
          onConfirmar={salvar}
          onVazio={cancelar}
          onCancelar={cancelar}
          focarAoAbrir
        />
      )}

      {erro && (
        <p role="alert" className="text-raiz-legenda font-semibold">
          {erro.message}
        </p>
      )}

      <footer className="mt-auto flex flex-wrap items-center justify-between gap-x-2">
        <time dateTime={criadoEm} className="font-raiz-mono text-[10px]">
          {dataLocal(criadoEm) === hojeLocal() ? "hoje" : formatarData(criadoEm)}
        </time>
        <div className="-mr-2 flex">
          {rascunho === null ? (
            <>
              <Acao onClick={alternarFixado} aria-label={`${fixado ? "Desafixar" : "Fixar"} “${resumo}”`}>
                {fixado ? "Desafixar" : "Fixar"}
              </Acao>
              {/* Editar gravaria por cima de um texto que ainda pode ser recuperado. */}
              {!ilegivel && (
                <Acao ref={botaoEditar} onClick={() => setRascunho(texto)} aria-label={`Editar “${resumo}”`}>
                  Editar
                </Acao>
              )}
              <Acao
                aria-label={`Excluir “${resumo}”`}
                onClick={(evento) => {
                  // Sem confirmação, o segundo clique de um duplo cairia no
                  // lembrete que sobe para o lugar deste.
                  if (evento.detail > 1 || excluir.isPending) return;
                  excluir.mutate(id);
                }}
              >
                Excluir
              </Acao>
            </>
          ) : (
            <Acao onClick={cancelar}>Cancelar</Acao>
          )}
        </div>
      </footer>
    </article>
  );
}
