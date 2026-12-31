"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { estaAtivo, itens } from "./itens-navegacao";

/** Os destinos da sidebar, abaixo de 768px, acima do indicador inferior do iPhone. */
export function NavegacaoInferior() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Principal"
      className="sticky bottom-0 z-20 bg-raiz-marrom pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] ampla:hidden"
    >
      <ul className="flex">
        {itens.map(({ href, rotulo, curto = rotulo, icone }) => {
          const ativo = estaAtivo(href, pathname);
          return (
            <li key={href} className="min-w-0 flex-1">
              <Link
                href={href}
                aria-current={ativo ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-1 text-[10.5px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-raiz-areia ${
                  ativo
                    ? "bg-raiz-vinho font-semibold text-raiz-sobre-vinho [&_svg]:stroke-2"
                    : "font-medium text-raiz-texto-inativo [&_svg]:stroke-[1.7]"
                }`}
              >
                {icone}
                <span>{curto}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
