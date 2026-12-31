import Link from "next/link";
import { BotaoBloquear } from "@/features/auth/botao-bloquear";
import { BotaoSair } from "@/features/auth/botao-sair";
import { Folha } from "./folha";

/** Marca, bloqueio e saída em tela estreita, onde não há sidebar. */
export function BarraSuperior() {
  return (
    <header className="flex items-center bg-raiz-marrom pt-[env(safe-area-inset-top)] pr-[max(0.5rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] ampla:hidden">
      <Link
        href="/"
        aria-label="Raíz — ir para o Dashboard"
        className="flex min-h-12 items-center gap-2.5 rounded-raiz-campo pr-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-raiz-areia"
      >
        <Folha tamanho={26} />
        <span className="font-raiz-display text-raiz-titulo-secao font-bold text-raiz-areia">Raíz</span>
      </Link>
      <BotaoBloquear />
      <BotaoSair />
    </header>
  );
}
