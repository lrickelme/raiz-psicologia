"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { estaAtivo, itens } from "./itens-navegacao";

export function NavSidebar() {
  const pathname = usePathname();

  return (
    <nav aria-label="Principal" className="flex flex-col gap-1">
      {itens.map(({ href, rotulo, icone }) => {
        const ativo = estaAtivo(href, pathname);
        return (
          <Link
            key={href}
            href={href}
            aria-current={ativo ? "page" : undefined}
            className={`flex items-center gap-3 rounded-raiz-campo px-[13px] py-2.5 text-raiz-nav transition-colors ${
              ativo
                ? "bg-raiz-vinho font-semibold text-raiz-sobre-vinho [&_svg]:stroke-2"
                : "font-medium text-raiz-texto-inativo hover:bg-raiz-linho-claro/8 [&_svg]:stroke-[1.7]"
            }`}
          >
            {icone}
            <span>{rotulo}</span>
          </Link>
        );
      })}
    </nav>
  );
}
