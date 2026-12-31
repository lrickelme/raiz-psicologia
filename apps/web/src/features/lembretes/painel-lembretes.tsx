"use client";

import { useId, useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import { Carregando, Falha, Vazio } from "@/features/financeiro/painel";
import { CampoLembrete } from "./campo-lembrete";
import { CartaoLembrete } from "./cartao-lembrete";
import { salvarPreferencia } from "@/lib/preferencia";
import { useCriar, useLembretes } from "./consultas";
import { COOKIE_RECOLHIDO } from "./preferencia";

type PainelLembretesProps = {
  /** Presente no dashboard: o painel vira um card recolhível, neste estado inicial. */
  recolhidoInicial?: boolean;
};

/**
 * Painel de post-its, o mesmo na rota própria e no dashboard (design.md da 05,
 * "Frontend"). Recolhido, nenhum texto fica no DOM: a tela inicial pode estar
 * aberta com paciente na sala. O que ela já digitou no campo volta ao expandir.
 */
export function PainelLembretes({ recolhidoInicial }: PainelLembretesProps) {
  const conteudoId = useId();
  const [recolhido, setRecolhido] = useState(recolhidoInicial ?? false);
  const lembretes = useLembretes(!recolhido);
  const criar = useCriar();
  const campo = useRef<HTMLTextAreaElement>(null);
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState("");
  const [anuncio, setAnuncio] = useState("");

  async function anotar(novo: string) {
    // Esvazia já, para a próxima anotação não esperar o servidor.
    setTexto("");
    setErro("");
    try {
      await criar.mutateAsync(novo);
      setAnuncio("Lembrete anotado.");
    } catch (falha) {
      // Devolve o que não foi gravado, sem apagar o que ela já começou a escrever.
      setTexto((atual) => (atual ? `${novo}\n${atual}` : novo));
      setErro(`O lembrete não foi gravado. ${(falha as Error).message}`);
    }
  }

  /** O cartão excluído leva o foco junto: passa ao vizinho ou, sem nenhum, ao campo. */
  function aoExcluir(cartao: HTMLElement) {
    setAnuncio("Lembrete excluído.");
    if (!cartao.contains(document.activeElement)) return;
    const item = cartao.closest("li");
    const vizinho = item?.nextElementSibling ?? item?.previousElementSibling;
    (vizinho?.querySelector<HTMLElement>("article") ?? campo.current)?.focus();
  }

  function alternarRecolhido() {
    setRecolhido(!recolhido);
    salvarPreferencia(COOKIE_RECOLHIDO, recolhido ? "0" : "1");
  }

  const conteudo = (
    <div className="flex flex-col gap-5">
      <p aria-live="polite" className="sr-only">
        {anuncio}
      </p>
      <CampoLembrete
        ref={campo}
        rotulo="Novo lembrete"
        acao="Anotar"
        placeholder="Escrever um novo lembrete…"
        valor={texto}
        onValor={setTexto}
        onConfirmar={anotar}
      />
      {erro && (
        <p
          role="alert"
          className="rounded-raiz-campo bg-raiz-vinho-suave px-3.5 py-2.5 text-raiz-corpo-sm font-semibold text-raiz-vinho"
        >
          {erro}
        </p>
      )}
      {lembretes.error ? (
        <Falha mensagem={lembretes.error.message} />
      ) : !lembretes.data ? (
        <Carregando />
      ) : lembretes.data.length === 0 ? (
        <Vazio>Nenhum lembrete. O que você anotar no campo acima aparece aqui.</Vazio>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(15rem,100%),1fr))] gap-5">
          {lembretes.data.map((lembrete) => (
            <li key={lembrete.id} className="grid">
              <CartaoLembrete lembrete={lembrete} onAnunciar={setAnuncio} onExcluido={aoExcluir} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  if (recolhidoInicial === undefined) return conteudo;

  return (
    <Card
      titulo="Lembretes"
      acoes={
        <button
          type="button"
          onClick={alternarRecolhido}
          aria-expanded={!recolhido}
          aria-controls={conteudoId}
          aria-label={recolhido ? "Mostrar lembretes" : "Recolher lembretes"}
          className="rounded-full px-3 py-1.5 max-ampla:min-h-11 text-raiz-meta font-semibold text-raiz-texto-secundario hover:bg-raiz-sand focus-visible:outline-2 focus-visible:outline-raiz-vinho"
        >
          {recolhido ? "Mostrar" : "Recolher"}
        </button>
      }
    >
      <div id={conteudoId}>{!recolhido && conteudo}</div>
    </Card>
  );
}
