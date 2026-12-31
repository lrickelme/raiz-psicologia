"use client";

import { TAMANHO_MAXIMO_LEMBRETE } from "@raiz/shared";
import { Botao } from "@/components/ui/botao";
import { useId, type KeyboardEvent, type Ref } from "react";

type CampoLembreteProps = {
  rotulo: string;
  valor: string;
  onValor: (valor: string) => void;
  /** Recebe o texto aparado, nunca vazio nem acima do limite. */
  onConfirmar: (texto: string) => void;
  /** Confirmação em branco: na criação, nada; na edição, desiste. */
  onVazio?: () => void;
  onCancelar?: () => void;
  /** Botão de confirmar em tela estreita: Enter confirmar não é evidente no teclado do celular. */
  acao: string;
  placeholder?: string;
  focarAoAbrir?: boolean;
  ref?: Ref<HTMLTextAreaElement>;
};

/**
 * Campo único da criação e da edição no lugar. Enter confirma e Shift+Enter
 * quebra a linha. O texto pode passar do limite, com aviso, em vez de ser
 * cortado: `maxLength` truncaria uma colagem sem dizer nada.
 */
export function CampoLembrete({
  rotulo,
  valor,
  onValor,
  onConfirmar,
  onVazio,
  onCancelar,
  acao,
  placeholder,
  focarAoAbrir,
  ref,
}: CampoLembreteProps) {
  const contadorId = useId();
  const tamanho = valor.trim().length;
  const excedente = tamanho - TAMANHO_MAXIMO_LEMBRETE;

  function confirmar() {
    if (tamanho === 0) onVazio?.();
    else if (excedente <= 0) onConfirmar(valor.trim());
  }

  function aoTeclar(evento: KeyboardEvent) {
    // Enter que fecha a composição de acento ou IME não é confirmação.
    if (evento.nativeEvent.isComposing) return;
    if (evento.key === "Escape") onCancelar?.();
    if (evento.key !== "Enter" || evento.shiftKey) return;
    evento.preventDefault();
    confirmar();
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <textarea
        ref={ref}
        rows={1}
        value={valor}
        enterKeyHint="done"
        aria-label={rotulo}
        aria-describedby={contadorId}
        aria-invalid={excedente > 0 || undefined}
        placeholder={placeholder}
        autoFocus={focarAoAbrir}
        onFocus={(evento) => evento.target.setSelectionRange(valor.length, valor.length)}
        onChange={(evento) => onValor(evento.target.value)}
        onKeyDown={aoTeclar}
        className={`field-sizing-content w-full wrap-anywhere resize-none rounded-raiz-campo border-[1.5px] bg-raiz-superficie px-3.5 py-[11px] text-raiz-corpo leading-normal text-raiz-marrom placeholder:text-raiz-texto-terciario focus:outline-none ${
          excedente > 0 ? "border-raiz-vinho" : "border-raiz-borda-forte focus:border-raiz-vinho"
        }`}
      />
      <p
        id={contadorId}
        className={`flex flex-wrap justify-between gap-x-3 text-raiz-legenda ${
          excedente > 0 ? "font-semibold text-raiz-vinho" : "text-raiz-texto-secundario"
        }`}
      >
        <span role="status">
          {excedente > 0
            ? `Passou ${excedente} do limite de ${TAMANHO_MAXIMO_LEMBRETE} caracteres.`
            : <span className="max-ampla:hidden">Enter confirma, Shift+Enter quebra a linha.</span>}
        </span>
        <span className="font-raiz-mono">
          {tamanho}/{TAMANHO_MAXIMO_LEMBRETE}
        </span>
      </p>
      <Botao
        className="self-end ampla:hidden"
        // Sem tirar o foco do campo, o teclado continua aberto para a próxima anotação.
        onMouseDown={(evento) => evento.preventDefault()}
        onClick={confirmar}
      >
        {acao}
      </Botao>
    </div>
  );
}
