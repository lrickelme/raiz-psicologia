import "dotenv/config";
import { PrismaClient, type StatusAtendimento } from "@prisma/client";
import { hojeLocal, inicioDaSemana, instanteLocal, somarDias, type DataLocal } from "@raiz/shared";
import { cobravel } from "../src/comum/cobranca/cobranca";
import { CAMPOS_CRIPTOGRAFADOS } from "../src/comum/criptografia/campos";
import { carregarChave } from "../src/comum/criptografia/cifra";
import { criptografiaDeColuna } from "../src/comum/criptografia/extensao";
import { PLANOS } from "./planos-tcc";

/**
 * Massa fictícia para todos os módulos, com cerca de um ano de consultório.
 * Só acrescenta: contorna os horários já ocupados e não toca em registro
 * existente. Nomes, contatos e textos são inventados.
 *
 * Tudo numa transação, porque evolução é imutável: uma carga interrompida no
 * meio não teria como ser desfeita. Como os outros seeds, grava cifrado e não
 * gera trilha de auditoria.
 */
const prisma = new PrismaClient().$extends(
  criptografiaDeColuna(CAMPOS_CRIPTOGRAFADOS, carregarChave()),
);

const HORA = 3600_000;
const DIA = 24 * HORA;
const agora = new Date();
const hoje = hojeLocal(agora);
const segunda = inicioDaSemana(hoje);
const SEMANAS_A_FRENTE = 6;

/** Sorteio com semente fixa: a mesma carga a cada execução no mesmo dia. */
let estado = 20260105;
function sorteio(): number {
  estado = (estado + 0x6d2b79f5) | 0;
  let t = Math.imul(estado ^ (estado >>> 15), 1 | estado);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const chance = (p: number) => sorteio() < p;
const um = <T>(lista: readonly T[]): T => lista[Math.floor(sorteio() * lista.length)];
const antesDeAgora = (ms: number) => new Date(Math.min(ms, agora.getTime()));

type Ficha = {
  nome: string;
  valor: number;
  nascimento?: string;
  /** Semanas entre sessões. */
  cada: 1 | 2;
  /** Semana da primeira e da última sessão, relativas à atual. Sem fim, segue ativo. */
  de: number;
  ate?: number;
  observacoes?: string;
  semContato?: boolean;
};

const FICHAS: Ficha[] = [
  { nome: "Alice Drummond Vasques", valor: 180, nascimento: "1990-04-12", cada: 1, de: -52, observacoes: "Prefere contato por mensagem, depois das 18h." },
  { nome: "Benício Falcão", valor: 160, nascimento: "2010-08-03", cada: 1, de: -40, observacoes: "Menor de idade. Contato e recibo em nome da mãe." },
  { nome: "Cecília Arruda", valor: 200, nascimento: "1978-12-22", cada: 1, de: -52 },
  { nome: "Davi Montenegro", valor: 170, nascimento: "1995-02-17", cada: 1, de: -33 },
  { nome: "Elisa Quintanilha", valor: 180, nascimento: "1988-06-30", cada: 1, de: -48, observacoes: "Recibo mensal para reembolso do plano." },
  { nome: "Fábio Sarmento", valor: 150, nascimento: "1983-09-09", cada: 1, de: -27 },
  { nome: "Giovana Peixoto", valor: 190, nascimento: "2000-01-25", cada: 1, de: -45 },
  { nome: "Hugo Bittencourt", valor: 160, nascimento: "1972-05-14", cada: 1, de: -20 },
  { nome: "Íris Caldeira", valor: 220, nascimento: "1969-10-08", cada: 1, de: -52 },
  { nome: "Joaquim Valença", valor: 140, nascimento: "2003-03-19", cada: 1, de: -15, observacoes: "Valor social combinado até o fim da graduação." },
  { nome: "Kátia Figueiredo", valor: 180, nascimento: "1985-07-27", cada: 1, de: -38 },
  { nome: "Leandro Assunção", valor: 170, nascimento: "1991-11-11", cada: 1, de: -30 },
  { nome: "Manuela Prado", valor: 180, nascimento: "1997-04-02", cada: 1, de: -24 },
  { nome: "Nelson Guimarães", valor: 200, nascimento: "1958-08-16", cada: 1, de: -50, observacoes: "Dificuldade de audição: falar pausadamente ao telefone." },
  { nome: "Olívia Sampaio", valor: 170, nascimento: "1993-12-05", cada: 1, de: -11 },
  { nome: "Paulo César Meireles", valor: 190, nascimento: "1980-02-28", cada: 1, de: -44 },
  { nome: "Quitéria Barros", valor: 150, nascimento: "1965-06-13", cada: 1, de: -8 },
  { nome: "Renato Linhares", valor: 180, nascimento: "1987-10-21", cada: 1, de: -4 },
  { nome: "Sofia Alencar", valor: 180, nascimento: "2008-05-06", cada: 2, de: -46, observacoes: "Menor de idade. Alterna sessão individual e com os pais." },
  { nome: "Tiago Rezende", valor: 200, nascimento: "1984-03-31", cada: 2, de: -52 },
  { nome: "Úrsula Fontenele", valor: 210, nascimento: "1975-09-18", cada: 2, de: -36 },
  { nome: "Vicente Amorim", valor: 160, nascimento: "1999-07-07", cada: 2, de: -28 },
  { nome: "Wanda Siqueira", valor: 170, nascimento: "1962-01-12", cada: 2, de: -52 },
  { nome: "Yasmin Coutinho", valor: 190, nascimento: "1996-11-29", cada: 2, de: -18 },
  { nome: "Zeca Pimentel", valor: 150, nascimento: "1989-08-24", cada: 2, de: -22 },
  { nome: "Alice Drummond Vasques", valor: 160, nascimento: "2002-10-15", cada: 2, de: -12, observacoes: "Homônima: conferir nascimento e telefone antes de agendar." },
  { nome: "Maria Aparecida dos Santos Cavalcanti de Albuquerque", valor: 180, nascimento: "1971-04-20", cada: 2, de: -34 },
  { nome: "Érico Magalhães", valor: 180, cada: 2, de: -2, semContato: true },
  { nome: "Bárbara Toledo", valor: 170, nascimento: "1994-02-09", cada: 1, de: -52, ate: -30 },
  { nome: "Caetano Brandão", valor: 160, nascimento: "1986-12-18", cada: 1, de: -49, ate: -21 },
  { nome: "Dalva Nogueira", valor: 150, nascimento: "1955-05-23", cada: 1, de: -52, ate: -40 },
  { nome: "Emanuel Freitas", valor: 180, nascimento: "2001-06-11", cada: 2, de: -42, ate: -12 },
  { nome: "Flora Junqueira", valor: 190, nascimento: "1992-09-02", cada: 1, de: -35, ate: -9 },
  { nome: "Gustavo Paranhos", valor: 170, nascimento: "1979-03-08", cada: 1, de: -26, ate: -14 },
  { nome: "Helena Bastos", valor: 200, nascimento: "1990-08-30", cada: 2, de: -52, ate: -24 },
  { nome: "Ivo Lacerda", valor: 150, nascimento: "2009-01-17", cada: 1, de: -47, ate: -28, observacoes: "Menor de idade. Alta combinada com a família." },
];

const email = (nome: string, i: number) => {
  const [primeiro, ...resto] = nome.normalize("NFD").replace(/[^a-zA-Z ]/g, "").toLowerCase().split(" ");
  return `${primeiro}.${resto[resto.length - 1]}${i + 1}@massa.exemplo.com`;
};

const MOTIVOS: Record<"FALTA" | "CANCELADO" | "REMARCADO", string[]> = {
  FALTA: [
    "Não compareceu e não avisou; mensagem enviada à tarde.",
    "Disse ter esquecido o horário.",
    "Ficou presa no trabalho e só avisou depois da sessão.",
    "Não atendeu às ligações; retornou no dia seguinte pedindo desculpas.",
    "Dormiu demais por causa da medicação nova.",
  ],
  CANCELADO: [
    "Viagem a trabalho na semana; retoma na seguinte.",
    "Filho doente, avisou pela manhã.",
    "Conflito com consulta médica.",
    "Gripe forte, com febre.",
    "Prova na faculdade no mesmo horário.",
    "Falta de energia no prédio.",
    "Compromisso familiar inesperado.",
  ],
  REMARCADO: [
    "Pediu para trocar por reunião na escola da filha.",
    "Plantão no trabalho no horário original.",
    "Remarcado por atraso no voo de volta.",
    "Audiência marcada para o mesmo horário.",
    "Pediu outro dia por causa de exame em jejum.",
  ],
};

const MOTIVOS_DISPENSA = [
  "Internação de familiar; combinado não cobrar.",
  "Primeira falta em mais de seis meses.",
  "Problema na agenda do consultório.",
  "Situação financeira delicada neste mês.",
  "Emergência médica comprovada.",
];

const ABERTURAS = [
  "Chegou no horário e relata semana mais estável.",
  "Relata semana difícil, com aumento da demanda no trabalho.",
  "Inicia a sessão retomando a tarefa combinada, realizada em parte.",
  "Traz um conflito familiar ocorrido no fim de semana como tema principal.",
  "Relata melhora do sono e mais disposição pela manhã.",
  "Chegou visivelmente cansada e pediu para começar devagar.",
  "Relata oscilação de humor, com dois dias mais pesados.",
  "Conta ter lidado sozinho com uma situação que antes evitaria.",
];
const DESENVOLVIMENTOS = [
  "Revisado o registro de pensamentos; identificou catastrofização sem ajuda e formulou alternativas mais equilibradas.",
  "Trabalhado o exame de evidências sobre um pensamento recorrente de fracasso, com queda de intensidade de 7 para 4.",
  "Feito ensaio comportamental de uma conversa difícil, com foco em pedido claro e tom de voz.",
  "Aplicada resolução de problemas a uma decisão em aberto; levantadas quatro alternativas e escolhida uma para teste.",
  "Discutida a relação entre evitação e manutenção do desconforto, com exemplos da própria semana.",
  "Praticado exercício de respiração e atenção ao presente; relata redução da tensão nos ombros.",
  "Retomada a conceitualização do caso; reconhece a regra 'preciso dar conta de tudo' em situações novas.",
  "Explorados valores pessoais e o quanto a rotina atual se aproxima deles.",
  "Avaliada a hierarquia de exposição; dois itens deixaram de gerar ansiedade relevante.",
  "Trabalhada a autocrítica com a técnica da cadeira vazia; emocionou-se e relatou alívio ao final.",
];
const FECHAMENTOS = [
  "Tarefa: manter o registro diário e observar os gatilhos no fim do dia.",
  "Tarefa: agendar duas atividades prazerosas e anotar o humor antes e depois.",
  "Tarefa: fazer um pedido assertivo durante a semana e registrar o resultado.",
  "Combinado revisar as metas do trimestre na próxima sessão.",
  "Sem tarefa nesta semana, a pedido; retomamos na próxima.",
  "Tarefa: avançar um degrau na hierarquia e anotar a ansiedade máxima.",
  "Combinado manter a frequência atual. Sem sinais de risco.",
  "Tarefa: escrever três evidências contrárias à crença trabalhada hoje.",
];

/** As quatro primeiras sessões seguem um plano; as demais são compostas. */
function textoDaSessao(paciente: number, sessao: number): string {
  const plano = PLANOS[paciente % PLANOS.length];
  return plano.sessoes[sessao] ?? `${um(ABERTURAS)} ${um(DESENVOLVIMENTOS)} ${um(FECHAMENTOS)}`;
}

const LEITURAS = [
  "Regulação emocional em adolescentes", "Terapia do esquema: modos esquemáticos", "TCC para insônia",
  "Entrevista motivacional", "Ativação comportamental na depressão", "Exposição com prevenção de resposta",
  "Luto complicado", "Transtorno de pânico e exposição interoceptiva", "Aliança terapêutica e rupturas",
  "Manejo de crise e plano de segurança", "Mindfulness na prevenção de recaída", "Terapia de aceitação e compromisso",
  "TDAH em adultos", "Autismo em mulheres adultas", "Perfeccionismo clínico", "Trauma e memória",
];
const FORMATOS = ["Artigo", "Livro", "Webinar", "Fichamento", "Aula gravada"];
const DESCRICOES = [
  "Ler e fichar os pontos aplicáveis ao consultório.",
  "Separar trechos para discutir na supervisão.",
  "Assistir em duas partes; anotar referências.",
  "Comparar com o material do curso anterior.",
  null,
  null,
];

const LEMBRETES: { texto: string; diasAtras: number; fixado?: boolean }[] = [
  { texto: "Renovar o registro no CRP e guardar o comprovante de pagamento.", diasAtras: 41, fixado: true },
  { texto: "Senha do Wi-Fi do consultório mudou: pegar a nova na recepção.", diasAtras: 26, fixado: true },
  { texto: "Horário da supervisão: quinta, às 12h, até março.", diasAtras: 12, fixado: true },
  { texto: "Confirmar horário com a Alice", diasAtras: 0 },
  { texto: "Levar o material de psicoeducação do Davi", diasAtras: 0 },
  { texto: "Ligar para o convênio sobre o reembolso da Elisa", diasAtras: 1 },
  { texto: "Comprar:\n- caixa de lenços\n- chá de camomila\n- pilhas para o relógio", diasAtras: 1 },
  { texto: "Enviar recibo do mês para o Nelson", diasAtras: 2 },
  { texto: "Perguntar à mãe do Benício sobre a reunião na escola", diasAtras: 3 },
  { texto: "Trocar a lâmpada da sala de espera", diasAtras: 5 },
  { texto: "Devolver o livro emprestado pela Cláudia", diasAtras: 7 },
  { texto: "Pedir orçamento da poltrona nova", diasAtras: 9 },
  { texto: "Rever o contrato de aluguel antes do reajuste", diasAtras: 14 },
  { texto: "Encomendar blocos de recibo", diasAtras: 18 },
  { texto: "Confirmar presença na palestra do CRP, sexta às 19h", diasAtras: 20 },
  {
    texto:
      "Ideias para o grupo de ansiedade do próximo semestre: seis encontros quinzenais, no máximo oito pessoas, entrevista individual antes de começar. " +
      "Ver se a sala maior fica livre às quartas à noite, quanto custa imprimir o material e se dá para oferecer uma vaga social. " +
      "Falar com a Renata sobre dividir a condução e com a contadora sobre como emitir os recibos. Decidir até o fim do mês que vem.",
    diasAtras: 23,
  },
  { texto: "Backup: copiar os arquivos para o pendrive", diasAtras: 30 },
  { texto: "Marcar dentista", diasAtras: 35 },
];

type Intervalo = { inicio: Date; fim: Date };

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("seed-dev-massa não roda com NODE_ENV=production.");
  }
  if (await prisma.paciente.count({ where: { email: email(FICHAS[0].nome, 0) } })) {
    console.log("A massa já está no banco; nada foi alterado.");
    return;
  }

  await prisma.$transaction(
    async (tx) => {
      const ocupados: Intervalo[] = await tx.atendimento.findMany({
        where: { status: { notIn: ["CANCELADO", "REMARCADO"] } },
        select: { inicio: true, fim: true },
      });
      const livre = (h: Intervalo) => !ocupados.some((o) => h.inicio < o.fim && o.inicio < h.fim);
      const horario = (data: DataLocal, hora: number): Intervalo => {
        const inicio = instanteLocal(data, hora * 60);
        return { inicio, fim: new Date(inicio.getTime() + 50 * 60_000) };
      };

      // Um horário semanal por ficha: segunda a sexta, manhã, tarde e noite.
      const vagas = [8, 9, 10, 11, 14, 15, 16, 17, 18, 19]
        .flatMap((hora) => [0, 1, 2, 3, 4].map((dia) => ({ dia, hora })))
        .map((vaga) => ({ vaga, peso: sorteio() }))
        .sort((a, b) => a.peso - b.peso)
        .map(({ vaga }) => vaga);

      const semEvolucao: { pacienteId: string; atendimentoId: string }[] = [];

      for (const [indice, ficha] of FICHAS.entries()) {
        const { dia, hora } = vagas[indice];
        const inicioDoVinculo = instanteLocal(somarDias(segunda, ficha.de * 7 + dia - 5), 10 * 60);
        const arquivado = ficha.ate !== undefined;
        const { id: pacienteId } = await tx.paciente.create({
          data: {
            nome: ficha.nome,
            valorConsultaPadrao: ficha.valor,
            telefone: ficha.semContato ? null : `8399${String(1000000 + indice * 27449).slice(0, 7)}`,
            email: ficha.semContato ? null : email(ficha.nome, indice),
            nascimento: ficha.nascimento ? new Date(`${ficha.nascimento}T00:00:00Z`) : null,
            observacoes: ficha.observacoes,
            status: arquivado ? "ARQUIVADO" : "ATIVO",
            criadoEm: antesDeAgora(inicioDoVinculo.getTime()),
          },
        });

        const gravar = async (
          h: Intervalo,
          semana: number,
          status: StatusAtendimento,
          extra: { encerradoEm?: Date; remarcadoDeId?: string } = {},
        ) => {
          const ocupa = status !== "CANCELADO" && status !== "REMARCADO";
          if (ocupa) ocupados.push(h);
          const encerradoEm = status === "AGENDADO" ? null : (extra.encerradoEm ?? h.fim);
          const ehCobravel = status === "AGENDADO" ? null : cobravel(h.inicio, encerradoEm!, status);
          // Só o que se cobra sem sessão realizada costuma ser dispensado; parte volta atrás.
          const dispensa = ehCobravel && status !== "REALIZADO" && chance(0.35);
          const { id } = await tx.atendimento.create({
            data: {
              pacienteId,
              ...h,
              status,
              encerradoEm,
              cobravel: ehCobravel,
              cobrancaDispensada: dispensa ? chance(0.8) : false,
              motivoDispensa: dispensa ? um(MOTIVOS_DISPENSA) : null,
              // Reajuste há meio ano: o valor antigo fica congelado no que já passou.
              valor: semana < -26 ? ficha.valor - 20 : ficha.valor,
              motivo: status === "AGENDADO" || status === "REALIZADO" ? null : um(MOTIVOS[status]),
              remarcadoDeId: extra.remarcadoDeId,
              criadoEm: antesDeAgora(h.inicio.getTime() - 7 * DIA),
            },
            select: { id: true },
          });
          return id;
        };

        let sessao = 0;
        const registrar = async (h: Intervalo, atendimentoId: string) => {
          const recente = agora.getTime() - h.fim.getTime() < 3 * DIA;
          if (chance(recente ? 0.5 : 0.06)) {
            if (recente) semEvolucao.push({ pacienteId, atendimentoId });
            return;
          }
          const texto = textoDaSessao(indice, sessao++);
          const registradoEm = antesDeAgora(h.fim.getTime() + 20 * 60_000);
          const base = { pacienteId, atendimentoId };
          if (recente || !chance(0.04)) {
            await tx.evolucao.create({ data: { ...base, texto, registradoEm }, select: { id: true } });
            return;
          }
          const original = await tx.evolucao.create({
            data: { ...base, texto: texto.split(". ").slice(0, -1).join(". ") + ".", registradoEm, vigente: false },
            select: { id: true },
          });
          await tx.evolucao.create({
            data: { ...base, texto, registradoEm: new Date(registradoEm.getTime() + DIA), retificaDeId: original.id },
            select: { id: true },
          });
        };

        /** Passado é realizado, salvo o que ela ainda não encerrou; futuro fica agendado. */
        const atender = async (h: Intervalo, semana: number, remarcadoDeId?: string) => {
          const recente = agora.getTime() - h.fim.getTime() < 6 * DIA;
          if (h.fim > agora || (recente && chance(0.12))) {
            await gravar(h, semana, "AGENDADO", { remarcadoDeId });
            return;
          }
          await registrar(h, await gravar(h, semana, "REALIZADO", { remarcadoDeId }));
        };

        for (let semana = ficha.de; semana <= (ficha.ate ?? SEMANAS_A_FRENTE); semana += ficha.cada) {
          const data = somarDias(segunda, semana * 7 + dia);
          const h = horario(data, hora);
          if (!livre(h)) continue;
          const passado = h.fim <= agora;
          const s = sorteio();

          if (passado && s < 0.06) {
            await gravar(h, semana, "FALTA");
          } else if (s < 0.13 && (passado || s > 0.1)) {
            // Metade avisa no próprio dia, e aí o cancelamento é cobrável.
            const antecedencia = chance(0.5) ? 2 * HORA : 30 * HORA;
            await gravar(h, semana, "CANCELADO", { encerradoEm: antesDeAgora(h.inicio.getTime() - antecedencia) });
          } else if (s < 0.18 && (passado || s > 0.15)) {
            const novo = [1, 2, -1, 3]
              .map((d) => somarDias(data, d))
              .filter((d) => d > data && ![5, 6].includes((dia + (Date.parse(d) - Date.parse(data)) / DIA) % 7))
              .flatMap((d) => [7, 20, 13, 12].map((outra) => horario(d, outra)))
              .find(livre);
            if (!novo) {
              await atender(h, semana);
              continue;
            }
            const id = await gravar(h, semana, "REMARCADO", { encerradoEm: antesDeAgora(h.inicio.getTime() - 26 * HORA) });
            await atender(novo, semana, id);
          } else {
            await atender(h, semana);
          }
        }
      }

      // Rascunho em sessão recente ainda sem evolução.
      for (const alvo of semEvolucao.slice(0, 3)) {
        await tx.rascunhoEvolucao.create({
          data: { ...alvo, texto: `${um(ABERTURAS)} ${um(DESENVOLVIMENTOS)} Completar: ` },
        });
      }

      const labels = await tx.labelPrioridade.findMany({ orderBy: { ordem: "asc" } });
      const comLabel = () => (labels.length && chance(0.8) ? um(labels).id : null);
      const titulos = FORMATOS.flatMap((formato) => LEITURAS.map((tema) => `${formato}: ${tema}`))
        .map((titulo) => ({ titulo, peso: sorteio() }))
        .sort((a, b) => a.peso - b.peso)
        .map(({ titulo }) => titulo);
      for (const [i, titulo] of titulos.entries()) {
        const base = { titulo, descricao: um(DESCRICOES), labelId: comLabel() };
        if (i < 14) {
          const status = i < 9 ? "A_ESTUDAR" : "EM_ESTUDO";
          await tx.topicoEstudo.create({ data: { ...base, status, criadoEm: new Date(agora.getTime() - (i + 1) * 4 * DIA) } });
        } else {
          // Um concluído a cada quatro ou cinco dias; passa de uma página do histórico.
          const concluidoEm = new Date(agora.getTime() - (i - 14) * 4.6 * DIA - 3 * HORA);
          await tx.topicoEstudo.create({
            data: { ...base, status: "CONCLUIDO", concluidoEm, criadoEm: new Date(concluidoEm.getTime() - 12 * DIA) },
          });
        }
      }

      for (const [i, { texto, diasAtras, fixado }] of LEMBRETES.entries()) {
        const criadoEm = new Date(agora.getTime() - diasAtras * DIA - (i + 1) * 60_000);
        await tx.lembrete.create({
          data: { texto, criadoEm, fixadoEm: fixado ? new Date(criadoEm.getTime() + 30_000) : null },
        });
      }
    },
    { maxWait: 10_000, timeout: 180_000 },
  );

  const porStatus = await prisma.atendimento.groupBy({ by: ["status"], _count: true });
  console.log(
    `Massa carregada. No banco agora: ${await prisma.paciente.count()} pacientes, ` +
      `${porStatus.map((g) => `${g._count} ${g.status}`).join(", ")}, ` +
      `${await prisma.evolucao.count()} evoluções, ${await prisma.rascunhoEvolucao.count()} rascunhos, ` +
      `${await prisma.topicoEstudo.count()} tópicos, ${await prisma.lembrete.count()} lembretes.`,
  );
}

main()
  .catch((erro) => {
    console.error(erro);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
