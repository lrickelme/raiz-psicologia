"use client";

import { useState, type MouseEvent } from "react";
import { baixarArquivo } from "@/lib/api-cliente";

function compartilhaArquivos(): boolean {
  if (!window.matchMedia("(pointer: coarse)").matches) return false;
  const amostra = new File(["%PDF"], "prontuario.pdf", { type: "application/pdf" });
  return navigator.canShare?.({ files: [amostra] }) ?? false;
}

/**
 * No computador, um link de download. No celular, a folha de compartilhamento
 * do sistema: no aplicativo instalado do iPhone, abrir o PDF por link ocuparia a
 * janela, sem botão de voltar. O arquivo fica só em memória até ser entregue.
 */
export function ExportarProntuario({ pacienteId }: { pacienteId: string }) {
  const caminho = `/pacientes/${pacienteId}/prontuario.pdf`;
  const [preparando, setPreparando] = useState(false);
  const [pronto, setPronto] = useState<File | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  async function exportar(evento: MouseEvent) {
    if (!compartilhaArquivos()) return;
    evento.preventDefault();
    if (preparando) return;
    setErro(null);
    setPreparando(true);
    let arquivo = pronto;
    try {
      arquivo ??= await baixarArquivo(caminho);
      await navigator.share({ files: [arquivo] });
      setPronto(null);
    } catch (falha) {
      // Se o PDF demorou, o sistema já não aceita o toque: pede outro, sem exportar de novo.
      const outroToque = falha instanceof DOMException && falha.name === "NotAllowedError";
      const desistiu = falha instanceof DOMException && falha.name === "AbortError";
      setPronto(outroToque ? arquivo : null);
      if (!outroToque && !desistiu) setErro(falha instanceof Error ? falha.message : String(falha));
    } finally {
      setPreparando(false);
    }
  }

  return (
    <>
      <a
        // Pelo BFF: o navegador nunca fala com a API.
        href={`/api/v1${caminho}`}
        download
        onClick={exportar}
        aria-disabled={preparando || undefined}
        className="inline-flex min-h-11 items-center rounded-full bg-raiz-vinho px-5 py-[11px] text-raiz-corpo font-semibold text-raiz-sobre-vinho hover:bg-raiz-vinho-escuro aria-disabled:opacity-50 ampla:min-h-0"
      >
        {preparando ? "Preparando PDF…" : pronto ? "Salvar ou compartilhar PDF" : "Exportar prontuário (PDF)"}
      </a>
      {erro && (
        <p role="alert" className="w-full text-raiz-corpo-sm font-semibold text-raiz-vinho">
          {erro}
        </p>
      )}
    </>
  );
}
