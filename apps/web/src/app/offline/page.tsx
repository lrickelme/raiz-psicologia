import type { Metadata } from "next";
import { Folha } from "@/components/shell/folha";
import { TentarDeNovo } from "./tentar-de-novo";

// Estática e sem dado nenhum: é a única página que o service worker guarda.
export const dynamic = "force-static";

export const metadata: Metadata = { title: "Sem conexão · Raíz" };

export default function OfflinePage() {
  return (
    <div className="flex min-h-dvh flex-col bg-raiz-areia">
      <header className="flex items-center gap-2.5 bg-raiz-marrom px-raiz-conteudo-x pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-3">
        <Folha tamanho={28} />
        <span className="font-raiz-display text-raiz-titulo-secao font-bold text-raiz-areia">Raíz</span>
      </header>
      <main className="flex flex-1 flex-col items-center justify-center gap-4 px-raiz-conteudo-x py-12 text-center">
        <h1 className="font-raiz-display text-raiz-titulo font-semibold text-raiz-marrom">Sem conexão</h1>
        <p className="max-w-[24rem] text-raiz-corpo leading-relaxed text-raiz-texto-secundario">
          O Raíz precisa de internet para mostrar seus dados: nada de pacientes fica guardado neste
          aparelho. A tela volta sozinha quando a conexão retornar.
        </p>
        <TentarDeNovo />
      </main>
    </div>
  );
}
