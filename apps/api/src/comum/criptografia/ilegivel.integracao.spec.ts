import { Logger } from "@nestjs/common";
import { CONTEUDO_ILEGIVEL, type Atendimento, type Lembrete, type Paciente } from "@raiz/shared";
import { extractText } from "unpdf";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { criarApp } from "../../app.factory";
import { LembreteRepository } from "../../lembretes/lembrete.repository";
import { subirAmbiente, type Ambiente } from "../../teste/ambiente";
import { cifrar, VARIAVEL_CHAVE } from "./cifra";

const OUTRA_CHAVE = Buffer.alloc(32, 7);
/** Formato certo, tag que não confere: o que sobra de uma troca de chave. */
const ilegivel = (contexto: string) => cifrar("segredo", OUTRA_CHAVE, contexto);

describe("conteúdo ilegível (integração)", () => {
  let amb: Ambiente;
  let paciente: Paciente;

  beforeAll(async () => {
    amb = await subirAmbiente();
  }, 180_000);
  afterAll(() => amb?.encerrar());

  beforeEach(async () => {
    await amb.prisma.$executeRawUnsafe("TRUNCATE lembrete, atendimento, paciente CASCADE");
    paciente = (
      await amb.api("POST", "/pacientes", { nome: "Mariana Alves", valorConsultaPadrao: "150" })
    ).json();
  });
  afterEach(() => vi.restoreAllMocks());

  const espiarLog = () => vi.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);

  async function lembrete(texto: string): Promise<string> {
    return (await amb.api("POST", "/lembretes", { texto })).json().id;
  }
  const corromper = (id: string, valor = ilegivel("Lembrete.texto")) =>
    amb.prisma.$executeRaw`UPDATE lembrete SET texto = ${valor} WHERE id = ${id}::uuid`;

  it.each([
    ["chave trocada", ilegivel("Lembrete.texto")],
    ["fora do formato", "em claro"],
    ["truncado", "v1.abc.def.ghi"],
  ])("lembrete %s: só ele sai com o marcador, e o log traz campo e id sem o valor", async (_caso, valor) => {
    const log = espiarLog();
    const [ruim, bom] = [await lembrete("ruim"), await lembrete("bom")];
    await corromper(ruim, valor);

    const resposta = await amb.api("GET", "/lembretes");
    expect(resposta.statusCode).toBe(200);
    expect(resposta.json().map((l: Lembrete) => [l.id, l.texto])).toEqual([
      [bom, "bom"],
      [ruim, CONTEUDO_ILEGIVEL],
    ]);
    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0]).toEqual([`Lembrete.texto ilegível em 1 registro(s): ${ruim}`]);
  });

  it("o log junta os ids de uma consulta numa linha, com teto", async () => {
    for (let i = 0; i < 25; i++) await corromper(await lembrete(String(i)));
    const log = espiarLog();
    await amb.api("GET", "/lembretes");
    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0][0]).toMatch(/em 25 registro\(s\): .* e mais 5$/);
  });

  it("agenda inteira responde, e só o motivo afetado sai com o marcador", async () => {
    const criar = (dia: string, motivo: string) =>
      amb.prisma.atendimento.create({
        data: {
          pacienteId: paciente.id,
          inicio: new Date(`2026-01-${dia}T14:00:00-03:00`),
          fim: new Date(`2026-01-${dia}T14:50:00-03:00`),
          valor: "150",
          status: "CANCELADO",
          motivo,
        },
      });
    const [a, b] = [await criar("10", "Viagem"), await criar("17", "Gripe")];
    await amb.prisma.$executeRaw`
      UPDATE atendimento SET motivo = ${ilegivel("Atendimento.motivo")} WHERE id = ${a.id}::uuid`;

    const mes = await amb.api("GET", "/atendimentos?de=2026-01-01&ate=2026-01-31");
    expect(mes.statusCode).toBe(200);
    expect(mes.json().map((x: Atendimento) => x.id)).toEqual([a.id, b.id]);

    const historico = await amb.api("GET", `/atendimentos?pacienteId=${paciente.id}`);
    expect(historico.json().map((x: Atendimento) => x.motivo)).toEqual([CONTEUDO_ILEGIVEL, "Gripe"]);
  });

  describe("prontuário", () => {
    /** Inserida já ilegível: o gatilho de imutabilidade recusa corromper por UPDATE. */
    async function evolucaoIlegivel(): Promise<string> {
      const [{ id }] = await amb.prisma.$queryRaw<{ id: string }[]>`
        INSERT INTO evolucao (id, paciente_id, texto)
        VALUES (gen_random_uuid(), ${paciente.id}::uuid, ${ilegivel("Evolucao.texto")}) RETURNING id::text`;
      return id;
    }

    it("exporta tudo, com o marcador na afetada, e só audita como lida a que foi decifrada", async () => {
      const ruim = await evolucaoIlegivel();
      const boa = (
        await amb.api("POST", `/pacientes/${paciente.id}/evolucoes`, { texto: "Sessão registrada." })
      ).json().id;

      const pdf = await amb.api("GET", `/pacientes/${paciente.id}/prontuario.pdf`);
      expect(pdf.statusCode).toBe(200);
      const { text } = await extractText(new Uint8Array(pdf.rawPayload), { mergePages: true });
      const corrido = text.replace(/\s+/g, " ");
      expect(corrido).toContain("Sessão registrada.");
      expect(corrido).toContain(CONTEUDO_ILEGIVEL);

      expect((await amb.api("GET", `/evolucoes/${ruim}`)).json().texto).toBe(CONTEUDO_ILEGIVEL);
      const lidas = await amb.prisma.auditoria.findMany({
        where: { tipoEvento: "EVOLUCAO_LIDA", recursoId: { in: [ruim, boa] } },
      });
      expect(lidas.map((l) => l.recursoId)).toEqual([boa]);
    });

    it("retificar cria versão legível e deixa a ilegível intacta", async () => {
      const id = await evolucaoIlegivel();
      const coluna = () => amb.prisma.$queryRaw`SELECT texto FROM evolucao WHERE id = ${id}::uuid`;
      const antes = await coluna();
      expect((await amb.api("POST", `/evolucoes/${id}/retificar`, { texto: CONTEUDO_ILEGIVEL })).statusCode).toBe(422);

      const nova = await amb.api("POST", `/evolucoes/${id}/retificar`, { texto: "Reescrita." });
      expect(nova.statusCode).toBe(201);
      expect(await coluna()).toEqual(antes);
      const versoes = (await amb.api("GET", `/evolucoes/${nova.json().id}/historico`)).json();
      expect(versoes.map((v: { texto: string }) => v.texto)).toEqual([CONTEUDO_ILEGIVEL, "Reescrita."]);
    });

    it("rascunho ilegível não é sobrescrito; depois do descarte, salva", async () => {
      const salvar = () =>
        amb.api("PUT", "/prontuario/rascunho", { pacienteId: paciente.id, texto: "Novo" });
      expect((await salvar()).statusCode).toBe(200);
      const valor = ilegivel("RascunhoEvolucao.texto");
      await amb.prisma.$executeRaw`UPDATE rascunho_evolucao SET texto = ${valor}`;

      const rota = `/prontuario/rascunho?pacienteId=${paciente.id}`;
      expect((await amb.api("GET", rota)).json().texto).toBe(CONTEUDO_ILEGIVEL);
      expect((await salvar()).statusCode).toBe(409);
      expect(await amb.prisma.$queryRaw`SELECT texto FROM rascunho_evolucao`).toEqual([{ texto: valor }]);

      expect((await amb.api("DELETE", rota)).statusCode).toBe(204);
      expect((await salvar()).statusCode).toBe(200);
    });
  });

  it("lembrete ilegível: editar é 409 e preserva a coluna; fixar e excluir funcionam", async () => {
    const id = await lembrete("ruim");
    const valor = ilegivel("Lembrete.texto");
    await corromper(id, valor);
    expect((await amb.api("PATCH", `/lembretes/${id}`, { texto: "por cima" })).statusCode).toBe(409);
    expect((await amb.api("POST", `/lembretes/${id}/fixar`)).statusCode).toBe(200);
    expect(await amb.prisma.$queryRaw`SELECT texto FROM lembrete`).toEqual([{ texto: valor }]);
    expect((await amb.api("DELETE", `/lembretes/${id}`)).statusCode).toBe(204);
  });

  it("o marcador não é gravado como conteúdo", async () => {
    for (const texto of [CONTEUDO_ILEGIVEL, `  ${CONTEUDO_ILEGIVEL}\n`]) {
      expect((await amb.api("POST", "/lembretes", { texto })).statusCode).toBe(422);
      const evolucao = await amb.api("POST", `/pacientes/${paciente.id}/evolucoes`, { texto });
      expect(evolucao.statusCode).toBe(422);
    }
    expect(await amb.prisma.lembrete.count()).toBe(0);
    expect(await amb.prisma.evolucao.count()).toBe(0);
  });

  it("erro interno: 500 com rota, classe e pilha no log, sem a mensagem", async () => {
    vi.spyOn(amb.app.get(LembreteRepository), "listar").mockRejectedValue(new TypeError("dado da Mariana"));
    const log = espiarLog();
    const resposta = await amb.api("GET", "/lembretes?busca=Mariana");
    expect(resposta.statusCode).toBe(500);
    expect(resposta.body).not.toContain("dado da");
    expect(log).toHaveBeenCalledTimes(1);
    const [mensagem, pilha] = log.mock.calls[0] as [string, string];
    expect(mensagem).toBe("500 em GET /api/v1/lembretes: TypeError");
    expect(pilha).toMatch(/^\s+at /);
    expect(mensagem + pilha).not.toContain("Mariana");
  });

  describe("chave na subida", () => {
    async function subirCom(chave: Buffer): Promise<void> {
      const original = process.env[VARIAVEL_CHAVE];
      process.env[VARIAVEL_CHAVE] = chave.toString("base64");
      try {
        const app = await criarApp();
        try {
          await app.init();
        } finally {
          await app.close().catch(() => undefined);
        }
      } finally {
        process.env[VARIAVEL_CHAVE] = original;
      }
    }
    const certa = () => Buffer.from(process.env[VARIAVEL_CHAVE]!, "base64");

    it("não sobe quando a chave não abre nada; com menos de 5 valores, não conclui", async () => {
      for (let i = 0; i < 4; i++) await lembrete(String(i));
      await expect(subirCom(OUTRA_CHAVE)).resolves.toBeUndefined();
      await lembrete("quinto");
      await expect(subirCom(OUTRA_CHAVE)).rejects.toThrow(VARIAVEL_CHAVE);
      await expect(subirCom(certa())).resolves.toBeUndefined();
    });

    it("sobe com a chave certa e linhas corrompidas entre as legíveis", async () => {
      const ids: string[] = [];
      for (let i = 0; i < 5; i++) ids.push(await lembrete(String(i)));
      for (const id of ids.slice(0, 4)) await corromper(id);
      await expect(subirCom(certa())).resolves.toBeUndefined();
    });
  });
});
