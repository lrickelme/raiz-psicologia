"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Botao } from "@/components/ui/botao";
import { Modal } from "@/components/ui/modal";
import {
  acompanharBloqueio,
  assinarBloqueio,
  avisarAbas,
  bloquear,
  desbloqueada,
  estaBloqueada,
  ouvirAbas,
  registrarPendente,
} from "@/lib/bloqueio";
import { TelaBloqueio } from "./tela-bloqueio";

const INATIVIDADE_MS = 30 * 60 * 1000;
const AVISO_MS = 2 * 60 * 1000;
const SEGUNDO_PLANO_MS = 8 * 60 * 60 * 1000;
const REGISTRO_MS = 5000;
const INTERACOES = ["pointerdown", "keydown", "wheel", "touchmove", "scroll"] as const;

function formatar(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/**
 * Envolve o shell: bloqueado, nada dele é renderizado — nem cache de consultas
 * nem texto sobra na página. Conta os 30 minutos sem interação com a tela
 * visível; em segundo plano a contagem não corre, e quem limita são as 8 horas
 * (design.md, "Três prazos em vez de um").
 */
export function Bloqueio({ email, children }: { email: string; children: ReactNode }) {
  const router = useRouter();
  const bloqueado = useSyncExternalStore(assinarBloqueio, estaBloqueada, () => false);
  /** Tempo restante; `null` enquanto o aviso não é devido. */
  const [restanteMs, setRestanteMs] = useState<number | null>(null);
  const ultimaInteracao = useRef(0);
  const avisando = useRef(false);

  function continuar() {
    ultimaInteracao.current = Date.now();
    avisando.current = false;
    setRestanteMs(null);
    avisarAbas("interacao");
  }

  useEffect(() => {
    if (bloqueado) return;
    ultimaInteracao.current = Date.now();
    let ocultaEm: number | null = document.visibilityState === "hidden" ? Date.now() : null;
    let avisadoEm = 0;

    const recomecar = () => {
      ultimaInteracao.current = Date.now();
      avisando.current = false;
      setRestanteMs(null);
    };
    const interagiu = () => {
      // Com o aviso aberto, só a resposta a ele conta.
      if (avisando.current) return;
      const agora = (ultimaInteracao.current = Date.now());
      if (agora - avisadoEm < 5000) return;
      avisadoEm = agora;
      avisarAbas("interacao");
    };
    const conferir = () => {
      if (ocultaEm !== null) return;
      const restante = ultimaInteracao.current + INATIVIDADE_MS - Date.now();
      if (restante <= 0) return void bloquear();
      avisando.current = restante <= AVISO_MS;
      setRestanteMs(avisando.current ? restante : null);
    };
    const visibilidade = () => {
      if (document.visibilityState === "hidden") {
        ocultaEm = Date.now();
        return;
      }
      const fora = ocultaEm === null ? 0 : Date.now() - ocultaEm;
      ocultaEm = null;
      if (fora >= SEGUNDO_PLANO_MS) void bloquear();
      else recomecar();
    };

    const opcoes = { capture: true, passive: true };
    INTERACOES.forEach((tipo) => window.addEventListener(tipo, interagiu, opcoes));
    document.addEventListener("visibilitychange", visibilidade);
    const intervalo = window.setInterval(conferir, 1000);
    const calar = ouvirAbas((aviso) => {
      if (aviso === "interacao") recomecar();
      if (aviso === "bloqueada") acompanharBloqueio();
    });
    return () => {
      INTERACOES.forEach((tipo) => window.removeEventListener(tipo, interagiu, opcoes));
      document.removeEventListener("visibilitychange", visibilidade);
      window.clearInterval(intervalo);
      calar();
      avisando.current = false;
      setRestanteMs(null);
    };
  }, [bloqueado]);

  useEffect(() => {
    if (!bloqueado) return;
    const voltar = () => {
      desbloqueada();
      // O servidor monta a tela de novo, com o que mudou nesse meio-tempo.
      router.refresh();
    };
    const calar = ouvirAbas((aviso) => aviso === "desbloqueada" && voltar());
    window.addEventListener("online", registrarPendente);
    // Rede instável falha sem o navegador avisar que caiu nem que voltou.
    const insistir = window.setInterval(registrarPendente, REGISTRO_MS);
    return () => {
      calar();
      window.removeEventListener("online", registrarPendente);
      window.clearInterval(insistir);
    };
  }, [bloqueado, router]);

  if (bloqueado) {
    return (
      <TelaBloqueio
        email={email}
        aoEntrar={() => {
          avisarAbas("desbloqueada");
          desbloqueada();
          router.refresh();
        }}
      />
    );
  }

  return (
    <>
      {children}
      <Modal
        aberto={restanteMs !== null}
        titulo="A tela vai ser bloqueada"
        // Fechar o aviso (Esc, clique fora) é sinal de que há alguém ali. O
        // `close` disparado quando o próprio aviso some não conta.
        onFechar={() => {
          if (restanteMs !== null) continuar();
        }}
        rodape={
          <>
            <Botao variante="secundario" onClick={() => void bloquear()}>
              Bloquear agora
            </Botao>
            <Botao onClick={continuar}>Continuar</Botao>
          </>
        }
      >
        <p>
          Por segurança, a tela é bloqueada após 30 minutos sem uso. Faltam{" "}
          <span className="font-raiz-mono font-medium text-raiz-marrom">{formatar(restanteMs ?? 0)}</span>.
        </p>
      </Modal>
    </>
  );
}
