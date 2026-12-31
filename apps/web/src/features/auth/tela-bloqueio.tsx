"use client";

import { useState, type FormEvent } from "react";
import { Folha } from "@/components/shell/folha";
import { Botao } from "@/components/ui/botao";
import { Campo } from "@/components/ui/campo";
import { FALHA_DO_SERVIDOR, SEM_CONEXAO } from "@/lib/api-cliente";
import { registrarPendente } from "@/lib/bloqueio";
import { sair } from "./botao-sair";

type Props = { email: string; aoEntrar: () => void };

/**
 * Pede a senha sem sair do lugar. Se a sessão chegou ao limite de 7 dias
 * enquanto a tela estava bloqueada, pede o login completo aqui mesmo: ir a
 * `/login` descartaria o texto de evolução retido em memória.
 */
export function TelaBloqueio({ email, aoEntrar }: Props) {
  const [expirada, setExpirada] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function entrar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const dados = Object.fromEntries(new FormData(evento.currentTarget));
    if (!dados.senha) return setErro("Informe a senha.");
    setErro(null);
    setEnviando(true);
    try {
      // Um bloqueio ainda a caminho chegaria depois e bloquearia de novo.
      await registrarPendente();
      const resposta = await fetch(`/api/v1/auth/${expirada ? "login" : "desbloquear"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(expirada ? dados : { senha: dados.senha }),
      });
      if (resposta.ok) return aoEntrar();
      if (resposta.status === 401 && !expirada) {
        setExpirada(true);
        setErro("Sua sessão terminou. Entre de novo com e-mail e senha.");
      } else {
        const problema: { detail?: string } = await resposta.json().catch(() => ({}));
        setErro(problema.detail ?? FALHA_DO_SERVIDOR);
      }
    } catch {
      setErro(SEM_CONEXAO);
    }
    setEnviando(false);
  }

  async function encerrar() {
    try {
      await sair();
    } catch {
      setErro(SEM_CONEXAO);
    }
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-7 bg-raiz-marrom px-5 py-12">
      <div className="flex items-center gap-3">
        <Folha tamanho={40} />
        <span className="font-raiz-display text-[28px] leading-none font-bold text-raiz-areia">Raíz</span>
      </div>
      <section className="w-full max-w-[380px] rounded-raiz-painel bg-raiz-superficie p-6 shadow-raiz-moldura">
        <h1 className="font-raiz-display text-raiz-titulo font-semibold text-raiz-marrom">Tela bloqueada</h1>
        <p className="mt-1 mb-5 text-raiz-corpo-sm text-raiz-texto-terciario">
          Digite a senha para voltar de onde parou.
        </p>
        <form onSubmit={entrar} noValidate className="flex flex-col gap-4">
          {expirada ? (
            <Campo rotulo="E-mail" name="email" type="email" autoComplete="username" />
          ) : (
            // Diz ao gerenciador de senhas de qual conta é a senha pedida.
            <input type="hidden" name="usuario" autoComplete="username" value={email} readOnly />
          )}
          <Campo rotulo="Senha" name="senha" type="password" autoComplete="current-password" autoFocus />
          {erro && (
            <p
              role="alert"
              className="rounded-raiz-campo bg-raiz-vinho-suave px-3.5 py-2.5 text-raiz-corpo-sm font-semibold text-raiz-vinho"
            >
              {erro}
            </p>
          )}
          <Botao type="submit" disabled={enviando} className="min-h-11 w-full">
            {enviando ? "Entrando…" : "Desbloquear"}
          </Botao>
          <Botao variante="secundario" className="min-h-11 w-full" onClick={encerrar}>
            Sair
          </Botao>
        </form>
      </section>
    </main>
  );
}
