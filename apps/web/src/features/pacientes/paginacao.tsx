import Link from "next/link";

type PaginacaoProps = {
  page: number;
  size: number;
  total: number;
  /** Monta o href de uma página preservando os filtros. */
  href: (page: number) => string;
};

export function Paginacao({ page, size, total, href }: PaginacaoProps) {
  const paginas = Math.max(1, Math.ceil(total / size));
  if (paginas === 1) return null;

  const classe =
    "inline-flex toque:min-h-11 items-center rounded-full border-[1.5px] border-raiz-borda-forte px-4 py-1.5 text-raiz-corpo-sm font-semibold text-raiz-marrom hover:bg-raiz-sand";
  const passo = (destino: number, rotulo: string) =>
    destino >= 1 && destino <= paginas ? (
      <Link href={href(destino)} className={classe}>
        {rotulo}
      </Link>
    ) : (
      <span aria-hidden className={`${classe} opacity-40`}>
        {rotulo}
      </span>
    );

  return (
    <nav aria-label="Paginação" className="flex items-center justify-between gap-3 pt-3">
      {passo(page - 1, "← Anterior")}
      <span className="font-raiz-mono text-raiz-legenda text-raiz-texto-terciario">
        página {page} de {paginas}
      </span>
      {passo(page + 1, "Próxima →")}
    </nav>
  );
}
