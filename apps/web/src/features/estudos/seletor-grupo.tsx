import type { StatusTopico } from "@raiz/shared";
import { NOME_COLUNA } from "./cartao-topico";

type SeletorGrupoProps = {
  valor: StatusTopico;
  contagem: Record<StatusTopico, number>;
  onEscolher: (grupo: StatusTopico) => void;
};

/** Abaixo de 768px, no lugar das colunas lado a lado: um agrupamento à vista e a contagem dos três. */
export function SeletorGrupo({ valor, contagem, onEscolher }: SeletorGrupoProps) {
  return (
    <div
      role="group"
      aria-label="Agrupamento"
      className="flex rounded-[14px] border border-raiz-borda bg-raiz-sand p-[3px] ampla:hidden"
    >
      {(Object.keys(NOME_COLUNA) as StatusTopico[]).map((status) => (
        <button
          key={status}
          type="button"
          aria-pressed={valor === status}
          onClick={() => onEscolher(status)}
          className={`flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center rounded-[11px] py-1 text-[12.5px] font-semibold focus-visible:outline-2 focus-visible:outline-raiz-vinho ${
            valor === status
              ? "bg-raiz-superficie text-raiz-marrom shadow-raiz-segmento"
              : "text-raiz-texto-secundario"
          }`}
        >
          {NOME_COLUNA[status]}
          <span className="font-raiz-mono text-raiz-legenda font-medium">
            {contagem[status]}
            <span className="sr-only"> {contagem[status] === 1 ? "tópico" : "tópicos"}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
