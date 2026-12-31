import { expect, test, type Page } from "@playwright/test";
import { hojeLocal, instanteLocal, somarDias, type Atendimento } from "@raiz/shared";
import { abrirEditor, bloquear, cadastrarPaciente, entrar, registradoNoServidor, tela } from "./apoio";

const LADO = 44;
const LARGURAS = [390, 320];

/**
 * Mede cada controle à vista: o tamanho e se, a até 20px do centro, o toque cai
 * nele mesmo e não num vizinho por cima. Caixa e opção valem pelo rótulo, que
 * também as aciona.
 */
async function medir(page: Page, onde: string) {
  for (const width of LARGURAS) {
    await page.setViewportSize({ width, height: 844 });
    await page.waitForTimeout(100);
    const falhas = await page.evaluate((lado) => {
      const seletor =
        'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="menuitem"], [tabindex="0"]';
      const modal = [...document.querySelectorAll("dialog[open]")].at(-1);
      const falhas: string[] = [];
      for (const controle of (modal ?? document).querySelectorAll<HTMLElement>(seletor)) {
        const rotulo = controle.matches('[type="checkbox"], [type="radio"]') ? controle.closest("label") : null;
        const alvo = rotulo ?? controle;
        if (!alvo.checkVisibility({ visibilityProperty: true })) continue;
        const nome = `${controle.tagName.toLowerCase()} “${(controle.getAttribute("aria-label") ?? alvo.innerText ?? "").trim().slice(0, 40) || controle.id}”`;
        const [largura, altura] = [alvo.offsetWidth, alvo.offsetHeight];
        if (Math.min(largura, altura) < lado) {
          falhas.push(`${nome} ${largura}×${altura}`);
          continue;
        }
        alvo.scrollIntoView({ block: "center" });
        const caixa = alvo.getBoundingClientRect();
        const [x, y] = [caixa.x + caixa.width / 2, caixa.y + caixa.height / 2];
        for (const [dx, dy] of [[0, 0], [-20, 0], [20, 0], [0, -20], [0, 20]]) {
          const tocado = document.elementFromPoint(x + dx, y + dy);
          if (!tocado || !alvo.contains(tocado)) {
            falhas.push(`${nome} encoberto em ${dx},${dy} por ${tocado?.tagName} ${tocado?.className}`.slice(0, 160));
            break;
          }
        }
      }
      return falhas;
    }, LADO);
    expect.soft(falhas, `${onde}, ${width}px`).toEqual([]);
  }
}

async function criarAtendimento(page: Page, pacienteId: string, dia: string, minuto: number, duracao = 50) {
  const inicio = instanteLocal(dia, minuto);
  const resposta = await page.request.post("/api/v1/atendimentos", {
    data: { pacienteId, inicio: inicio.toISOString(), fim: new Date(inicio.getTime() + duracao * 60_000).toISOString() },
  });
  expect(resposta.status()).toBe(201);
  return (await resposta.json()) as Atendimento;
}

const post = async (page: Page, caminho: string, data: object = {}) => {
  const resposta = await page.request.post(`/api/v1${caminho}`, { data });
  expect(resposta.ok(), caminho).toBe(true);
  return resposta.json();
};

test.describe("alvos de 44px", () => {
  test.use({ viewport: { width: 390, height: 844 } });
  // Várias telas e estados por teste.
  test.describe.configure({ timeout: 120_000 });

  test("entrada, offline e bloqueio", async ({ page }) => {
    await page.goto("/login");
    await medir(page, "login");
    await page.goto("/offline");
    await medir(page, "offline");
    await entrar(page);
    const { id } = await cadastrarPaciente(page, "Alvo Do Dia");
    await criarAtendimento(page, id, hojeLocal(), 5 * 60);
    await page.goto("/");
    await page.getByRole("link", { name: "Alvo Do Dia" }).waitFor();
    await page.getByRole("button", { name: "Recolher lembretes" }).waitFor();
    await medir(page, "dashboard");
    await bloquear(page);
    await expect(tela(page)).toBeVisible();
    await registradoNoServidor(page);
    await medir(page, "bloqueio");
  });

  test("agenda", async ({ page }) => {
    await entrar(page);
    const { id } = await cadastrarPaciente(page, "Alvo Da Agenda");
    // Curtos e seguidos, no fim da grade: o pior caso para o tamanho do bloco.
    const dia = somarDias(hojeLocal(), 5);
    for (const minuto of [20 * 60, 20 * 60 + 15, 20 * 60 + 30, 21 * 60 + 45]) {
      await criarAtendimento(page, id, dia, minuto, 15);
    }
    await page.goto("/agenda");
    for (let i = 0; i < 5; i++) await page.getByRole("button", { name: "Próximo período" }).click();
    const bloco = page.getByRole("button", { name: /^Alvo Da Agenda, 20:00/ });
    await bloco.waitFor();
    await medir(page, "agenda diária");
    await bloco.press("Enter");
    await medir(page, "atendimento");
    for (const [abrir, titulo] of [["Remarcar", "Remarcar atendimento"], ["Cancelar", "Cancelar atendimento"]]) {
      await page.getByRole("button", { name: abrir, exact: true }).click();
      await expect(page.getByRole("dialog", { name: titulo })).toBeVisible();
      await medir(page, titulo);
      await page.getByRole("button", { name: "Voltar" }).click();
    }
    await page.getByRole("button", { name: "Fechar" }).click();
    await page.getByRole("button", { name: "Mensal" }).click();
    await medir(page, "agenda mensal");

    await page.goto("/agenda?novo=1");
    await page.getByRole("dialog").getByRole("button", { name: /Alvo Da Agenda/ }).first().waitFor();
    await medir(page, "nova consulta");
    await page.getByRole("dialog").getByRole("button", { name: /Alvo Da Agenda/ }).first().click();
    await page.getByLabel("Data").fill(dia);
    await page.getByLabel("Início").fill("20:00");
    await page.getByLabel("Término").fill("20:15");
    await page.getByRole("button", { name: "Agendar" }).click();
    await page.getByRole("button", { name: /Usar o próximo horário livre/ }).waitFor();
    await medir(page, "nova consulta com conflito");
  });

  test("pacientes", async ({ page }) => {
    await entrar(page);
    const nome = `Alvo Do Cadastro ${Date.now()}`;
    const { id } = await cadastrarPaciente(page, nome);
    // Mais de uma página, para medir a paginação.
    for (let i = 0; i < 20; i++) await cadastrarPaciente(page, `Alvo Da Lista ${i}`);
    const realizado = await criarAtendimento(page, id, "2012-03-05", 9 * 60);
    await post(page, `/atendimentos/${realizado.id}/realizar`);
    const original = await criarAtendimento(page, id, "2012-03-06", 9 * 60);
    await post(page, `/atendimentos/${original.id}/remarcar`, {
      inicio: instanteLocal("2012-03-07", 9 * 60).toISOString(),
      motivo: "Viagem",
    });

    await page.goto("/pacientes");
    await medir(page, "pacientes");
    await page.goto(`/pacientes/${id}`);
    await medir(page, "perfil");
    await page.getByRole("button", { name: "Dispensar cobrança" }).click();
    await medir(page, "dispensa de cobrança");
    await page.getByRole("button", { name: "Voltar" }).click();
    await page.getByRole("button", { name: "Arquivar" }).click();
    await medir(page, "arquivar");
    await page.goto(`/pacientes/${id}/editar`);
    await medir(page, "editar paciente");
    await page.goto("/pacientes/novo");
    await page.getByLabel("Nome completo").fill(nome);
    await page.getByLabel("Valor da consulta (R$)").fill("150");
    await page.getByRole("button", { name: "Cadastrar paciente" }).click();
    await page.getByRole("dialog", { name: /Já existe/ }).waitFor();
    await medir(page, "homônimos");
  });

  test("prontuário", async ({ page }) => {
    await entrar(page);
    const { id } = await cadastrarPaciente(page, "Alvo Do Prontuario");
    const evolucao = await post(page, `/pacientes/${id}/evolucoes`, { texto: "Primeira versão." });
    await post(page, `/evolucoes/${evolucao.id}/retificar`, { texto: "Segunda versão." });
    const editor = await abrirEditor(page, id);
    await editor.fill("Um rascunho.");
    await page.getByText(/Rascunho salvo às/).waitFor();
    await medir(page, "editor de evolução");
    await page.route("**/prontuario/rascunho*", (r) => (r.request().method() === "PUT" ? r.fulfill({ status: 500, body: "" }) : r.continue()));
    await editor.fill("Um rascunho que não salva.");
    await page.getByRole("button", { name: "Tentar agora" }).waitFor({ timeout: 20_000 });
    await medir(page, "editor com falha ao salvar");
    await page.unroute("**/prontuario/rascunho*");
    await page.getByRole("button", { name: "Tentar agora" }).click();
    await page.getByText(/Rascunho salvo às/).waitFor();
    await page.getByRole("button", { name: "Fechar e continuar depois" }).click();
    await page.getByRole("button", { name: "Retomar rascunho" }).waitFor();
    await page.getByRole("button", { name: "Ler evolução" }).click();
    await page.getByRole("button", { name: "Retificar" }).waitFor();
    await medir(page, "prontuário");
    await page.getByRole("button", { name: "Histórico de versões" }).click();
    await page.getByText("Versão 2 de 2").waitFor();
    await medir(page, "histórico de versões");
    await page.getByRole("button", { name: "Fechar" }).click();
    await page.getByRole("button", { name: "Retificar" }).click();
    await medir(page, "retificação");
  });

  test("estudos", async ({ page }) => {
    await entrar(page);
    const marca = Date.now().toString(36);
    const label = await post(page, "/labels", { nome: `Alvo ${marca}`, cor: "MUSGO" });
    const emUso = await post(page, "/labels", { nome: `Usada ${marca}`, cor: "BEGE" });
    await post(page, "/topicos", { titulo: `Alvo ${marca}`, labelId: emUso.id });
    for (let i = 0; i < 2; i++) {
      const { id } = await post(page, "/topicos", { titulo: `Concluído ${i} ${marca}` });
      await post(page, `/topicos/${id}/mover`, { status: "CONCLUIDO" });
    }
    await page.goto("/estudos");
    const acoes = page.getByRole("button", { name: `Ações de “Alvo ${marca}”` });
    await acoes.waitFor();
    await medir(page, "estudos");
    await acoes.click();
    await expect(page.getByRole("menu")).toBeVisible();
    for (const item of await page.getByRole("menuitem").all()) {
      expect.soft((await item.boundingBox())!.height, "menu do tópico").toBeGreaterThanOrEqual(LADO);
    }
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: /^Concluídos/ }).click();
    await medir(page, "estudos concluídos");
    await page.getByRole("button", { name: "+ Novo tópico" }).click();
    await medir(page, "novo tópico");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Gerenciar labels" }).click();
    await page.getByRole("button", { name: `Excluir ${label.nome}` }).click();
    await page.getByRole("button", { name: `Excluir ${emUso.nome}` }).click();
    await medir(page, "labels, excluindo");
    await page.getByRole("button", { name: `Editar ${label.nome}` }).click();
    await medir(page, "labels, editando");
    await page.goto("/estudos/historico");
    await page.getByRole("heading", { name: "Histórico de estudos" }).waitFor();
    await page.getByRole("listitem").filter({ hasText: marca }).first().waitFor();
    await medir(page, "histórico de estudos");
  });

  test("lembretes e financeiro", async ({ page }) => {
    await entrar(page);
    await post(page, "/lembretes", { texto: "Alvo do lembrete" });
    await page.goto("/lembretes");
    await page.getByRole("button", { name: /^Editar “Alvo do lembrete/ }).first().waitFor();
    await medir(page, "lembretes");
    await page.getByRole("button", { name: /^Editar “Alvo do lembrete/ }).first().click();
    await medir(page, "lembrete em edição");

    const { id } = await cadastrarPaciente(page, "Alvo Da Receita");
    const realizado = await criarAtendimento(page, id, "2014-02-03", 9 * 60);
    await post(page, `/atendimentos/${realizado.id}/realizar`);
    await page.goto("/financeiro?periodo=mes&ref=2014-02-01");
    await page.getByRole("link", { name: "Alvo Da Receita" }).waitFor();
    await medir(page, "financeiro");
  });
});

test("por que uma ação está indisponível aparece em texto, sem passar o cursor", async ({ page }) => {
  await entrar(page);
  const { id } = await cadastrarPaciente(page, "Ainda Vai Acontecer");
  await criarAtendimento(page, id, somarDias(hojeLocal(), 1), 6 * 60);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/agenda");
  await page.getByRole("button", { name: "Próximo período" }).click();
  await page.getByRole("button", { name: /^Ainda Vai Acontecer/ }).press("Enter");
  const motivo = "Dá para registrar falta a partir do horário de início, e marcar como realizado depois do término.";
  await expect(page.getByText(motivo)).toBeVisible();
  for (const nome of ["Falta", "Marcar realizado"]) {
    await expect(page.getByRole("button", { name: nome })).toBeDisabled();
    await expect(page.getByRole("button", { name: nome })).toHaveAccessibleDescription(motivo);
  }
});

test("em 1280px, agendar com outra duração e remarcar só pelo teclado, sem arrastar", async ({ page }) => {
  await entrar(page);
  await cadastrarPaciente(page, "Sem Arrastar");
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/agenda?novo=1");
  const dia = somarDias(hojeLocal(), 9);
  await page.getByLabel("Paciente").fill("Sem Arrastar");
  await page.getByRole("dialog").getByRole("button", { name: /^Sem Arrastar/ }).press("Enter");
  await page.getByLabel("Data").fill(dia);
  await page.getByLabel("Início").fill("10:00");
  await page.getByLabel("Término").fill("11:30");
  await page.getByRole("button", { name: "Agendar" }).press("Enter");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.getByRole("button", { name: "Diária", exact: true }).press("Enter");
  for (let i = 0; i < 9; i++) await page.getByRole("button", { name: "Próximo período" }).press("Enter");
  await page.getByRole("button", { name: "Sem Arrastar, 10:00–11:30" }).press("Enter");
  await page.getByRole("button", { name: "Remarcar" }).press("Enter");
  await page.getByLabel("Início").fill("15:00");
  await page.getByLabel("Motivo").fill("Imprevisto");
  await page.getByRole("button", { name: "Confirmar remarcação" }).press("Enter");
  await expect(page.getByRole("button", { name: "Sem Arrastar, 15:00–16:30" })).toBeVisible();
});

test("teclado de cada campo, em todos os formulários, sem zoom ao focar", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  /** `tipo/inputmode/enterkeyhint` de cada campo à vista. */
  const campos = async () => {
    const lista = await page.evaluate(() => {
      const raiz = [...document.querySelectorAll("dialog[open]")].at(-1) ?? document;
      return [...raiz.querySelectorAll<HTMLInputElement>("input, textarea, select")]
        .filter((c) => c.checkVisibility() && !["hidden", "checkbox", "radio"].includes(c.type))
        .map((c) => ({
          teclado: [c.type, c.inputMode, c.enterKeyHint].filter(Boolean).join("/"),
          fonte: getComputedStyle(c).fontSize,
        }));
    });
    for (const { fonte } of lista) expect.soft(fonte).toBe("16px");
    return lista.map((c) => c.teclado);
  };

  await page.goto("/login");
  expect.soft(await campos(), "login").toEqual(["email", "password"]);
  await entrar(page);
  const { id } = await cadastrarPaciente(page, "Campos Do Celular");
  const { id: evolucao } = await post(page, `/pacientes/${id}/evolucoes`, { texto: "Texto." });
  expect(evolucao).toBeTruthy();

  await page.goto("/pacientes");
  expect.soft(await campos(), "busca").toEqual(["search/search"]);
  await page.goto("/pacientes/novo");
  expect.soft(await campos(), "paciente").toEqual(["text", "text/decimal", "tel/numeric", "email", "date", "textarea"]);
  await page.goto("/agenda?novo=1");
  await page.getByRole("dialog").waitFor();
  expect.soft(await campos(), "consulta").toEqual(["search/search", "date", "time", "time", "text/decimal"]);
  await page.goto("/lembretes");
  await page.getByLabel("Novo lembrete").waitFor();
  expect.soft((await campos())[0], "lembrete").toBe("textarea/done");
  await page.goto("/estudos");
  await page.getByRole("button", { name: "+ Novo tópico" }).click();
  await page.getByLabel("Título").waitFor();
  expect.soft(await campos(), "tópico").toEqual(["text", "textarea", "select-one"]);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Gerenciar labels" }).click();
  await page.getByLabel("Nome da label").waitFor();
  expect.soft(await campos(), "label").toEqual(["text"]);
  await page.goto(`/pacientes/${id}/prontuario`);
  await page.getByRole("button", { name: "Ler evolução" }).click();
  await page.getByRole("button", { name: "Retificar" }).click();
  expect.soft(await campos(), "retificação").toEqual(["textarea"]);
});
