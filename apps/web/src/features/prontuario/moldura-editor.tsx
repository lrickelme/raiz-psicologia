"use client";

import { BotaoBloquear } from "@/features/auth/botao-bloquear";
import { useEffect, useRef, type ReactNode } from "react";

type MolduraEditorProps = { tituloId: string; className: string; children: ReactNode };

/**
 * Cartão do editor na tela ampla; abaixo de 768px, a tela inteira, sem o shell
 * (globals.css). O teclado do iPhone cobre a página sem redimensioná-la, e só o
 * `visualViewport` diz quanto dela continua à vista: a moldura segue essa medida.
 * Sem o shell, o bloqueio manual precisa estar aqui.
 */
export function MolduraEditor({ tituloId, className, children }: MolduraEditorProps) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const visivel = window.visualViewport;
    const moldura = ref.current;
    if (!visivel || !moldura) return;
    const ajustar = () => {
      // Ampliar com os dedos também encolhe a medida, mas não é teclado.
      if (visivel.scale > 1.01) return;
      moldura.style.setProperty("--topo-visivel", `${visivel.offsetTop}px`);
      moldura.style.setProperty("--altura-visivel", `${visivel.height}px`);
    };
    ajustar();
    visivel.addEventListener("resize", ajustar);
    visivel.addEventListener("scroll", ajustar);
    return () => {
      visivel.removeEventListener("resize", ajustar);
      visivel.removeEventListener("scroll", ajustar);
    };
  }, []);

  return (
    <section
      ref={ref}
      data-tela-cheia
      aria-labelledby={tituloId}
      className={`flex flex-col gap-3 bg-raiz-superficie max-ampla:fixed max-ampla:inset-x-0 max-ampla:top-(--topo-visivel,0px) max-ampla:z-40 max-ampla:h-(--altura-visivel,100dvh) max-ampla:overflow-y-auto max-ampla:px-4 max-ampla:pt-[calc(env(safe-area-inset-top)+0.75rem)] max-ampla:pb-[max(env(safe-area-inset-bottom),0.75rem)] max-ampla:[container-type:size] max-ampla:[&>header]:min-h-8 max-ampla:[&>header]:pr-9 ampla:rounded-[14px] ampla:border-[1.5px] ampla:px-[18px] ampla:py-4 ${className}`}
    >
      <BotaoBloquear className="absolute top-[calc(env(safe-area-inset-top)+0.25rem)] right-1 text-raiz-texto-terciario hover:text-raiz-marrom focus-visible:outline-raiz-vinho ampla:hidden" />
      {children}
    </section>
  );
}
