"use client";

import { dataLocal, hojeLocal, type DataLocal } from "@raiz/shared";
import { useState } from "react";
import { BotaoRepetir } from "@/components/ui/botao-repetir";
import { CabecalhoPagina } from "@/components/shell/cabecalho-pagina";
import { Botao } from "@/components/ui/botao";
import { salvarPreferencia } from "@/lib/preferencia";
import { useAmpla } from "@/lib/usar-largura";
import {
  COOKIE_ENCERRADOS,
  COOKIE_VISAO,
  diasVisiveis,
  janelaDeBusca,
  navegar,
  OCUPA,
  rotuloMeses,
  titulo,
  visaoNaLargura,
  VISOES,
  type Visao,
} from "./calendario";
import { useAtendimentos } from "./consultas";
import { GradeHorarios } from "./grade-horarios";
import { GradeMes } from "./grade-mes";
import { ModalAtendimento, type Selecao } from "./modal-atendimento";
import { ModalNovoAtendimento, type Rascunho } from "./modal-novo-atendimento";

type Props = {
  visaoInicial: Visao;
  encerradosInicial: boolean;
  hojeServidor: DataLocal;
  abrirNovo: boolean;
};

export function Agenda({ visaoInicial, encerradosInicial, hojeServidor, abrirNovo }: Props) {
  const ampla = useAmpla();
  const [preferida, setPreferida] = useState<Visao>(visaoInicial);
  const [escolhaEstreita, setEscolhaEstreita] = useState<Visao | null>(null);
  const [referencia, setReferencia] = useState<DataLocal>(hojeServidor);
  const [mostrarEncerrados, setMostrarEncerrados] = useState(encerradosInicial);
  const [rascunho, setRascunho] = useState<Rascunho | null>(
    abrirNovo ? { data: hojeServidor, inicioMin: 9 * 60, fimMin: 9 * 60 + 50 } : null,
  );
  const [selecao, setSelecao] = useState<Selecao | null>(null);

  // "Hoje" sempre em São Paulo, qualquer que seja o fuso do navegador.
  const hoje = hojeLocal();
  const { de, ate } = janelaDeBusca(visaoNaLargura(preferida, ampla ?? true, escolhaEstreita), referencia);
  const consulta = useAtendimentos(de, ate, ampla !== null);
  const { data: atendimentos = [], error } = consulta;
  const exibidos = mostrarEncerrados ? atendimentos : atendimentos.filter((a) => OCUPA[a.status]);

  function escolherVisao(nova: Visao, telaAmpla: boolean) {
    if (!telaAmpla) return setEscolhaEstreita(nova);
    setPreferida(nova);
    salvarPreferencia(COOKIE_VISAO, nova);
  }

  function alternarEncerrados() {
    const novo = !mostrarEncerrados;
    setMostrarEncerrados(novo);
    salvarPreferencia(COOKIE_ENCERRADOS, novo ? "1" : "0");
  }

  const filtros = (
    <>
      <label className="flex toque:min-h-11 items-center gap-2 text-raiz-rotulo text-raiz-texto-terciario">
        <input type="checkbox" checked={mostrarEncerrados} onChange={alternarEncerrados} className="accent-raiz-vinho" />
        Mostrar cancelados e remarcados
      </label>
      <div className="flex gap-3.5 text-raiz-rotulo text-raiz-texto-terciario">
        <Legenda cor="bg-raiz-musgo" rotulo="Realizada" />
        <Legenda cor="bg-raiz-ambar" rotulo="Agendada" />
        <Legenda cor="bg-raiz-vinho" rotulo="Falta" />
      </div>
    </>
  );

  /** A tela numa largura. Os modais ficam fora: girar o aparelho não pode fechá-los. */
  function tela(telaAmpla: boolean) {
    const visao = visaoNaLargura(preferida, telaAmpla, escolhaEstreita);
    const dias = diasVisiveis(visao, referencia);
    const visiveis = new Set(dias);
    const totalNaVisao = atendimentos.filter(
      (a) => OCUPA[a.status] && visiveis.has(dataLocal(a.inicio)),
    ).length;

    return (
      <>
        <CabecalhoPagina
          titulo="Agenda"
          descricao={`${titulo(visao, referencia)} · ${totalNaVisao} ${totalNaVisao === 1 ? "atendimento" : "atendimentos"}`}
          acoes={
            <>
              <div role="group" aria-label="Visão" className="flex rounded-full border border-raiz-borda bg-raiz-sand p-[3px]">
                {VISOES.filter((v) => telaAmpla || v.valor !== "semana").map((v) => (
                  <button
                    key={v.valor}
                    type="button"
                    aria-pressed={visao === v.valor}
                    onClick={() => escolherVisao(v.valor, telaAmpla)}
                    className={`toque:min-h-11 rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold ${
                      visao === v.valor
                        ? "bg-raiz-superficie text-raiz-marrom shadow-raiz-segmento"
                        : "text-raiz-texto-terciario hover:text-raiz-marrom"
                    }`}
                  >
                    {v.rotulo}
                  </button>
                ))}
              </div>
              <Botao
                onClick={() => setRascunho({ data: visao === "dia" ? referencia : hoje, inicioMin: 9 * 60, fimMin: 9 * 60 + 50 })}
              >
                + Nova consulta
              </Botao>
            </>
          }
        />

        <div className="flex flex-col gap-3.5 px-raiz-conteudo-x pt-[18px] pb-[26px]">
          <div className="sticky top-[env(safe-area-inset-top)] z-10 -mx-raiz-conteudo-x flex items-center gap-2 bg-raiz-areia px-raiz-conteudo-x py-1.5 ampla:static ampla:mx-0 ampla:flex-wrap ampla:p-0">
            {([-1, 1] as const).map((sentido) => (
              <button
                key={sentido}
                type="button"
                aria-label={sentido < 0 ? "Período anterior" : "Próximo período"}
                onClick={() => setReferencia(navegar(visao, referencia, sentido))}
                className="flex size-11 shrink-0 items-center justify-center rounded-[9px] border border-raiz-borda-forte bg-raiz-superficie text-raiz-texto-terciario hover:text-raiz-marrom ampla:size-[30px]"
              >
                {sentido < 0 ? "‹" : "›"}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setReferencia(hoje)}
              className="toque:min-h-11 rounded-[9px] border border-raiz-borda-forte bg-raiz-superficie px-3 py-1 text-raiz-corpo-sm font-semibold text-raiz-marrom hover:bg-raiz-sand"
            >
              Hoje
            </button>
            <span className="ml-1.5 font-raiz-display text-raiz-titulo-card font-semibold text-raiz-marrom">
              {telaAmpla ? rotuloMeses(visao === "mes" ? [referencia] : dias) : titulo(visao, referencia)}
            </span>
            {telaAmpla && <div className="flex-1" />}
            {telaAmpla && filtros}
          </div>
          {!telaAmpla && <div className="flex flex-wrap items-center justify-between gap-x-4">{filtros}</div>}

          {error && (
            <div className="flex flex-wrap items-center gap-x-3 rounded-raiz-campo bg-raiz-vinho-suave px-3.5 py-2.5 text-raiz-corpo-sm text-raiz-vinho">
              <p role="alert" className="font-semibold">
                {error.message}
              </p>
              <BotaoRepetir consulta={consulta} />
            </div>
          )}

          {visao === "mes" ? (
            <GradeMes
              compacta={!telaAmpla}
              dias={dias}
              mesDeReferencia={referencia.slice(0, 7)}
              hoje={hoje}
              atendimentos={exibidos}
              onAbrirDia={(dia) => {
                // Atalho, não troca de preferência: a visão salva continua a mensal.
                setReferencia(dia);
                if (telaAmpla) setPreferida("dia");
                else setEscolhaEstreita("dia");
              }}
              onSelecionar={setSelecao}
            />
          ) : (
            <GradeHorarios
              compacta={!telaAmpla}
              dias={dias}
              hoje={hoje}
              atendimentos={exibidos}
              onNovo={setRascunho}
              onSelecionar={setSelecao}
            />
          )}
        </div>
      </>
    );
  }

  return (
    <>
      {ampla !== false && <div className="hidden ampla:contents">{tela(true)}</div>}
      {ampla !== true && <div className="contents ampla:hidden">{tela(false)}</div>}

      <ModalNovoAtendimento rascunho={rascunho} onFechar={() => setRascunho(null)} atendimentos={atendimentos} />
      <ModalAtendimento selecao={selecao} onFechar={() => setSelecao(null)} atendimentos={atendimentos} />
    </>
  );
}

function Legenda({ cor, rotulo }: { cor: string; rotulo: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span aria-hidden className={`size-[9px] rounded-[3px] ${cor}`} />
      {rotulo}
    </span>
  );
}
