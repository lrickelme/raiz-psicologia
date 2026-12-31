import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { hojeLocal, instanteLocal, somarDias } from "@raiz/shared";
import { CAMPOS_CRIPTOGRAFADOS } from "../src/comum/criptografia/campos";
import { carregarChave } from "../src/comum/criptografia/cifra";
import { criptografiaDeColuna } from "../src/comum/criptografia/extensao";
import { PLANOS } from "./planos-tcc";

/**
 * Evoluções fictícias de desenvolvimento, em linha de Terapia
 * Cognitivo-Comportamental, para os pacientes que já estão no banco. Textos
 * inventados, sem relação com pessoa real.
 *
 * Grava pela extensão de criptografia, como o `seed-dev`: o texto chega
 * cifrado à coluna e nenhuma trilha de auditoria é gerada. Diferente da API,
 * a data do registro é retroativa — só assim o prontuário de desenvolvimento
 * tem histórico. Cada evolução se liga a um atendimento realizado quando há;
 * as demais entram como avulsas, uma por semana antes dele.
 *
 * Evolução é imutável: paciente com 4 ou mais evoluções é pulado, para que
 * rodar de novo não duplique. Desfazer só com `pnpm seed:dev --recriar`.
 */
const prisma = new PrismaClient().$extends(
  criptografiaDeColuna(CAMPOS_CRIPTOGRAFADOS, carregarChave()),
);

const SESSOES = 4;

/** Datas passadas das sessões, da mais antiga à mais recente. */
function datasDasSessoes(
  realizados: { id: string; fim: Date }[],
  arquivado: boolean,
  indice: number,
): { fim: Date; atendimentoId: string | null }[] {
  const reais = realizados.slice(-SESSOES).map((a) => ({ fim: a.fim, atendimentoId: a.id }));
  const faltam = SESSOES - reais.length;
  // Avulsas uma por semana antes da primeira sessão real (ou antes de hoje;
  // para arquivado, três meses antes, quando ainda estava em acompanhamento).
  const referencia = reais[0]
    ? reais[0].fim.toISOString().slice(0, 10)
    : somarDias(hojeLocal(), arquivado ? -90 : 0);
  const hora = 9 + (indice % 8);
  const avulsas = Array.from({ length: faltam }, (_, i) => ({
    fim: instanteLocal(somarDias(referencia, -7 * (faltam - i)), hora * 60 + 50),
    atendimentoId: null,
  }));
  return [...avulsas, ...reais];
}

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("seed-dev-evolucoes não roda com NODE_ENV=production.");
  }

  const pacientes = await prisma.paciente.findMany({
    select: {
      id: true,
      nome: true,
      status: true,
      _count: { select: { evolucoes: true } },
      atendimentos: {
        where: { status: "REALIZADO", fim: { lt: new Date() } },
        select: { id: true, fim: true },
        orderBy: { fim: "asc" },
      },
    },
    orderBy: { nome: "asc" },
  });

  for (const [indice, paciente] of pacientes.entries()) {
    if (paciente._count.evolucoes >= SESSOES) {
      console.log(`${paciente.nome}: já tem ${paciente._count.evolucoes} evoluções, pulado.`);
      continue;
    }
    const plano = PLANOS[indice % PLANOS.length];
    const datas = datasDasSessoes(paciente.atendimentos, paciente.status === "ARQUIVADO", indice);

    for (const [sessao, { fim, atendimentoId }] of datas.entries()) {
      // Registrada cerca de 20 minutos depois do fim da sessão.
      const registradoEm = new Date(fim.getTime() + 20 * 60_000);
      const base = { pacienteId: paciente.id, atendimentoId };
      let retificaDeId: string | null = null;

      if (plano.retificacao?.sessao === sessao) {
        const original = await prisma.evolucao.create({
          data: { ...base, texto: plano.retificacao.original, registradoEm, vigente: false },
          select: { id: true },
        });
        retificaDeId = original.id;
      }
      await prisma.evolucao.create({
        data: {
          ...base,
          texto: plano.sessoes[sessao],
          // A correção vem dois dias depois do registro original, nunca no futuro.
          registradoEm: retificaDeId
            ? new Date(Math.min(registradoEm.getTime() + 2 * 24 * 3600_000, Date.now()))
            : registradoEm,
          retificaDeId,
        },
        select: { id: true },
      });
    }
    const vinculadas = datas.filter((d) => d.atendimentoId).length;
    console.log(
      `${paciente.nome}: ${SESSOES} evoluções (${plano.foco})` +
        (vinculadas ? `, ${vinculadas} ligada(s) a atendimento` : "") +
        (plano.retificacao ? ", com uma retificação" : "") +
        ".",
    );
  }
}

main()
  .catch((erro) => {
    console.error(erro);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
