import type { Metadata } from "next";
import { AreaConteudo } from "@/components/shell/area-conteudo";
import { CabecalhoPagina } from "@/components/shell/cabecalho-pagina";
import { PainelLembretes } from "@/features/lembretes/painel-lembretes";

export const metadata: Metadata = { title: "Lembretes · Raíz" };

export default function LembretesPage() {
  return (
    <>
      <CabecalhoPagina titulo="Lembretes" descricao="Anotações rápidas do dia a dia" />
      <AreaConteudo>
        <PainelLembretes />
      </AreaConteudo>
    </>
  );
}
