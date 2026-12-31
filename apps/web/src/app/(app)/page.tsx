import { diaDaSemana, hojeLocal, type Atendimento } from "@raiz/shared";
import { cookies } from "next/headers";
import Link from "next/link";
import { AreaConteudo } from "@/components/shell/area-conteudo";
import { CabecalhoPagina } from "@/components/shell/cabecalho-pagina";
import { Avatar } from "@/components/ui/avatar";
import { BadgeStatus } from "@/components/ui/badge-status";
import { Card } from "@/components/ui/card";
import { DIAS_CURTOS, formatarDiaLongo, OCUPA } from "@/features/agenda/calendario";
import { faixaHoraria } from "@/features/agenda/horario";
import { PainelLembretes } from "@/features/lembretes/painel-lembretes";
import { COOKIE_RECOLHIDO } from "@/features/lembretes/preferencia";
import { buscarNaApi } from "@/lib/api-servidor";
import { formatarDinheiro } from "@/lib/formatar";

export const dynamic = "force-dynamic";

const botaoAgendar =
  "inline-flex toque:min-h-11 items-center rounded-full bg-raiz-vinho px-5 py-[11px] text-raiz-corpo font-semibold text-raiz-sobre-vinho hover:bg-raiz-vinho-escuro";

export default async function DashboardPage() {
  // Hoje de São Paulo, qualquer que seja o fuso do servidor (spec agenda).
  const hoje = hojeLocal();
  const doDia = await buscarNaApi<Atendimento[]>(`/atendimentos?de=${hoje}&ate=${hoje}`);
  const lembretesRecolhidos = (await cookies()).get(COOKIE_RECOLHIDO)?.value === "1";
  const ativos = doDia.filter((a) => OCUPA[a.status]);

  return (
    <>
      <CabecalhoPagina
        titulo="Dashboard"
        descricao={`${DIAS_CURTOS[diaDaSemana(hoje)]}, ${formatarDiaLongo(hoje)} · ${ativos.length} ${
          ativos.length === 1 ? "atendimento" : "atendimentos"
        } hoje`}
        acoes={
          <Link href="/agenda?novo=1" className={botaoAgendar}>
            + Nova consulta
          </Link>
        }
      />
      <AreaConteudo>
        <div className="grid items-start gap-3.5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
          <Card titulo="Atendimentos de hoje">
            {doDia.length ? (
              <ul className="flex flex-col">
                {doDia.map((a) => (
                  <li
                    key={a.id}
                    className={`flex flex-wrap items-center gap-x-3.5 gap-y-1.5 border-b border-raiz-borda py-[11px] last:border-b-0 ${
                      OCUPA[a.status] ? "" : "opacity-60"
                    }`}
                  >
                    <Avatar nome={a.paciente.nome} />
                    <div className="min-w-0 flex-1 basis-40">
                      <Link
                        href={`/pacientes/${a.paciente.id}`}
                        className="block truncate text-raiz-corpo toque:-mt-2.5 toque:min-w-11 toque:py-3.5 font-semibold text-raiz-marrom hover:underline"
                      >
                        {a.paciente.nome}
                      </Link>
                      <div className="font-raiz-mono text-raiz-rotulo text-raiz-texto-terciario">
                        {faixaHoraria(a.inicio, a.fim)}
                      </div>
                    </div>
                    <BadgeStatus status={a.status} />
                    <div className="ml-auto w-[84px] text-right font-raiz-mono text-[13px] text-raiz-marrom">
                      {formatarDinheiro(a.valor)}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              // Estado vazio sem grade em branco (spec agenda, "Dia vazio").
              <div className="flex flex-col items-center gap-3 py-8 text-center">
                <p className="text-raiz-corpo text-raiz-texto-terciario">
                  Nenhum atendimento agendado para hoje.
                </p>
                <Link href="/agenda?novo=1" className={botaoAgendar}>
                  Agendar consulta
                </Link>
              </div>
            )}
          </Card>
          <PainelLembretes recolhidoInicial={lembretesRecolhidos} />
        </div>
      </AreaConteudo>
    </>
  );
}
