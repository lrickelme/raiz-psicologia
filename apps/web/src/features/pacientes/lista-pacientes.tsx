import { formatarTelefone, type Paciente } from "@raiz/shared";
import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { formatarDinheiro } from "@/lib/formatar";

/**
 * Linhas em grid na tela ampla; abaixo de 768px, a mesma marcação vira um
 * cartão por paciente, com o nome inteiro.
 */
export function ListaPacientes({ pacientes }: { pacientes: Paciente[] }) {
  return (
    <ul className="flex flex-col gap-2.5 ampla:gap-0">
      <li
        aria-hidden
        className="hidden grid-cols-[1.6fr_1fr_0.8fr] gap-3 border-b-[1.5px] border-raiz-borda-forte py-2 text-raiz-legenda font-semibold tracking-[0.05em] text-raiz-texto-terciario uppercase ampla:grid"
      >
        <span>Paciente</span>
        <span>Telefone</span>
        <span className="text-right">Valor/atendimento</span>
      </li>
      {pacientes.map((paciente) => (
        <li key={paciente.id} className="rounded-raiz-campo border border-raiz-borda ampla:rounded-none ampla:border-0 ampla:border-b ampla:last:border-b-0">
          <Link
            href={`/pacientes/${paciente.id}`}
            className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-raiz-campo p-3 ampla:grid ampla:grid-cols-[1.6fr_1fr_0.8fr] ampla:px-0 hover:bg-raiz-areia focus-visible:outline-2 focus-visible:outline-raiz-vinho"
          >
            <span className="flex w-full min-w-0 items-center gap-[11px]">
              <Avatar nome={paciente.nome} />
              <span className="min-w-0 text-raiz-corpo font-semibold wrap-anywhere ampla:truncate text-raiz-marrom">
                {paciente.nome}
              </span>
              {paciente.status === "ARQUIVADO" && (
                <span className="rounded-full bg-raiz-sand px-2.5 py-0.5 text-raiz-legenda font-semibold text-raiz-texto-terciario">
                  Arquivado
                </span>
              )}
            </span>
            <span className="truncate text-raiz-corpo-sm text-raiz-texto-secundario">
              {formatarTelefone(paciente.telefone) ?? "—"}
            </span>
            <span className="text-right font-raiz-mono text-[12.5px] text-raiz-texto-terciario">
              {formatarDinheiro(paciente.valorConsultaPadrao)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
