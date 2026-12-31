import type { Lembrete } from "@raiz/shared";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { subirAmbiente, type Ambiente } from "../teste/ambiente";

const ID_INEXISTENTE = "0199a000-0000-7000-8000-0000000000ff";

describe("lembretes (integração)", () => {
  let amb: Ambiente;

  beforeAll(async () => {
    amb = await subirAmbiente();
  }, 180_000);

  afterAll(() => amb?.encerrar());

  beforeEach(async () => {
    await amb.prisma.lembrete.deleteMany();
  });

  async function criar(texto: string): Promise<Lembrete> {
    const resposta = await amb.api("POST", "/lembretes", { texto });
    expect(resposta.statusCode).toBe(201);
    return resposta.json();
  }

  async function transicao(id: string, acao: "fixar" | "desafixar"): Promise<Lembrete> {
    const resposta = await amb.api("POST", `/lembretes/${id}/${acao}`);
    expect(resposta.statusCode).toBe(200);
    return resposta.json();
  }

  async function painel(): Promise<string[]> {
    const resposta = await amb.api("GET", "/lembretes");
    expect(resposta.statusCode).toBe(200);
    return resposta.json().map((l: Lembrete) => l.texto);
  }

  /** Quatro lembretes, "1" o mais antigo, com criação espaçada em um dia. */
  async function semear(): Promise<Record<string, string>> {
    const ids: Record<string, string> = {};
    for (const n of [1, 2, 3, 4]) {
      const { id } = await amb.prisma.lembrete.create({
        data: { texto: String(n), criadoEm: new Date(`2026-10-0${n}T12:00:00Z`) },
      });
      ids[n] = id;
    }
    return ids;
  }

  it("cria sem fixar, aparando espaços", async () => {
    expect(await criar("  Levar o material do João  ")).toMatchObject({
      texto: "Levar o material do João",
      fixadoEm: null,
    });
    expect(await painel()).toEqual(["Levar o material do João"]);
  });

  it("texto fica ilegível na coluna, na criação e na edição", async () => {
    const coluna = async (id: string) => {
      const [linha] = await amb.prisma.$queryRaw<{ texto: string }[]>`
        SELECT texto FROM lembrete WHERE id = ${id}::uuid`;
      return linha.texto;
    };
    const { id } = await criar("Confirmar horário com a Bia");
    const criado = await coluna(id);
    expect(criado).toMatch(/^v1\./);
    expect(criado).not.toContain("Bia");

    await amb.api("PATCH", `/lembretes/${id}`, { texto: "Confirmar horário com o João" });
    const editado = await coluna(id);
    expect(editado).toMatch(/^v1\./);
    expect(editado).not.toContain("João");
    expect(editado).not.toBe(criado);
    expect(await painel()).toEqual(["Confirmar horário com o João"]);
  });

  it("aceita 500 caracteres e recusa 501 com 422, na criação e na edição", async () => {
    const { id } = await criar("x".repeat(500));
    for (const resposta of [
      await amb.api("POST", "/lembretes", { texto: "x".repeat(501) }),
      await amb.api("PATCH", `/lembretes/${id}`, { texto: "x".repeat(501) }),
    ]) {
      expect(resposta.statusCode).toBe(422);
      expect(resposta.json().campos).toEqual([
        { caminho: "texto", mensagem: "O lembrete vai até 500 caracteres" },
      ]);
    }
    expect(await painel()).toEqual(["x".repeat(500)]);
  });

  it.each([{}, { texto: "" }, { texto: "   " }])("corpo %j não cria nada", async (corpo) => {
    expect((await amb.api("POST", "/lembretes", corpo)).statusCode).toBe(422);
    expect(await painel()).toEqual([]);
  });

  it("fixados primeiro, e criação decrescente em cada parte, seja qual for a ordem de fixação", async () => {
    const ids = await semear();
    expect(await painel()).toEqual(["4", "3", "2", "1"]);

    // O 3 é fixado antes do 1: por data de fixação, o 1 viria primeiro.
    await transicao(ids[3], "fixar");
    await transicao(ids[1], "fixar");
    expect(await painel()).toEqual(["3", "1", "4", "2"]);

    await criar("novo");
    expect(await painel()).toEqual(["3", "1", "novo", "4", "2"]);

    await transicao(ids[3], "desafixar");
    expect(await painel()).toEqual(["1", "novo", "4", "3", "2"]);
  });

  it("editar não muda a posição", async () => {
    const ids = await semear();
    await transicao(ids[1], "fixar");
    await amb.api("PATCH", `/lembretes/${ids[2]}`, { texto: "2 editado" });
    await amb.api("PATCH", `/lembretes/${ids[1]}`, { texto: "1 editado" });
    expect(await painel()).toEqual(["1 editado", "4", "3", "2 editado"]);
  });

  it("a data de fixação é do servidor: corpo é ignorado e fixar de novo não a renova", async () => {
    const forjada = "2020-01-01T00:00:00.000Z";
    const criado = (await amb.api("POST", "/lembretes", { texto: "X", fixadoEm: forjada })).json();
    expect(criado.fixadoEm).toBeNull();

    const antes = Date.now();
    const fixado = (
      await amb.api("POST", `/lembretes/${criado.id}/fixar`, { fixadoEm: forjada })
    ).json();
    expect(new Date(fixado.fixadoEm).getTime()).toBeGreaterThanOrEqual(antes);
    expect((await transicao(criado.id, "fixar")).fixadoEm).toBe(fixado.fixadoEm);

    for (const fixadoEm of [null, forjada]) {
      const editado = await amb.api("PATCH", `/lembretes/${criado.id}`, { texto: "Y", fixadoEm });
      expect(editado.json()).toMatchObject({ texto: "Y", fixadoEm: fixado.fixadoEm });
    }
    expect((await amb.api("PATCH", `/lembretes/${criado.id}`, { fixadoEm: null })).statusCode).toBe(422);
    expect((await transicao(criado.id, "desafixar")).fixadoEm).toBeNull();
  });

  it("excluir remove a linha de vez", async () => {
    const { id } = await criar("X");
    expect((await amb.api("DELETE", `/lembretes/${id}`)).statusCode).toBe(204);
    expect(await amb.prisma.lembrete.count()).toBe(0);
  });

  it("lembrete inexistente responde 404 em toda rota com id", async () => {
    const respostas = [
      await amb.api("PATCH", `/lembretes/${ID_INEXISTENTE}`, { texto: "X" }),
      await amb.api("DELETE", `/lembretes/${ID_INEXISTENTE}`),
      await amb.api("POST", `/lembretes/${ID_INEXISTENTE}/fixar`),
      await amb.api("POST", `/lembretes/${ID_INEXISTENTE}/desafixar`),
    ];
    expect(respostas.map((r) => r.statusCode)).toEqual([404, 404, 404, 404]);
  });

  it("nenhuma rota grava na trilha de auditoria", async () => {
    const antes = await amb.prisma.auditoria.count();
    const { id } = await criar("Confirmar horário com a Bia");
    expect(await painel()).toHaveLength(1);
    expect((await amb.api("PATCH", `/lembretes/${id}`, { texto: "Y" })).statusCode).toBe(200);
    await transicao(id, "fixar");
    await transicao(id, "desafixar");
    expect((await amb.api("DELETE", `/lembretes/${id}`)).statusCode).toBe(204);
    expect(await amb.prisma.auditoria.count()).toBe(antes);

    // Controle: no mesmo ambiente, uma rota auditada grava. Sem isto, o teste
    // passaria também com o interceptor desligado.
    expect((await amb.api("GET", "/pacientes")).statusCode).toBe(200);
    expect(await amb.prisma.auditoria.count()).toBe(antes + 1);
  });
});
