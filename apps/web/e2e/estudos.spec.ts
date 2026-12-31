import { expect, test, type Locator, type Page } from "@playwright/test";
import type { Label, Topico } from "@raiz/shared";
import { entrar } from "./apoio";

/** O banco é compartilhado entre os testes: títulos e labels levam sufixo próprio. */
const sufixo = () => Math.random().toString(36).slice(2, 7);

const coluna = (page: Page, nome: "A estudar" | "Em estudo" | "Concluídos") =>
  page.getByRole("region", { name: nome, exact: true });

async function criarLabel(page: Page, nome: string): Promise<Label> {
  const resposta = await page.request.post("/api/v1/labels", { data: { nome, cor: "MARROM" } });
  expect(resposta.status()).toBe(201);
  return resposta.json();
}

async function criarTopico(page: Page, titulo: string, labelId?: string): Promise<Topico> {
  const resposta = await page.request.post("/api/v1/topicos", { data: { titulo, labelId } });
  expect(resposta.status()).toBe(201);
  return resposta.json();
}

async function acao(page: Page, titulo: string, item: string) {
  await page.getByRole("button", { name: `Ações de “${titulo}”` }).click();
  await page.getByRole("menuitem", { name: item }).click();
}

/**
 * Arrasta como se faz com o mouse, soltando na altura do próprio cartão. `dragTo`
 * mira o centro da coluna e, com a lista longa, rolaria a página no meio do gesto.
 */
async function arrastar(page: Page, cartao: Locator, destino: Locator) {
  await cartao.scrollIntoViewIfNeeded();
  const origem = (await cartao.boundingBox())!;
  const alvo = (await destino.boundingBox())!;
  const y = origem.y + origem.height / 2;
  await page.mouse.move(origem.x + 30, y);
  await page.mouse.down();
  await page.mouse.move(alvo.x + alvo.width / 2, y, { steps: 8 });
  await page.mouse.up();
}

test.beforeEach(async ({ page }) => {
  await entrar(page);
});

test.describe("estudos", () => {
  test("criar tópico, mover, concluir e reabrir pelo histórico", async ({ page }) => {
    const titulo = `Terapia do Esquema ${sufixo()}`;
    await page.goto("/estudos");
    await expect(page.getByRole("heading", { name: "Conteúdos a estudar" })).toBeVisible();

    // Título em branco: erro no campo, sem perder a descrição.
    await page.getByRole("button", { name: "+ Novo tópico" }).click();
    const modal = page.getByRole("dialog", { name: "Novo tópico" });
    await expect(modal.getByText(/Estudos não é prontuário/)).toBeVisible();
    await modal.getByLabel("Título").fill("   ");
    await modal.getByLabel("Descrição (opcional)").fill("Módulo 3 de 8.");
    await modal.getByRole("button", { name: "Criar tópico" }).click();
    await expect(modal.getByText("Informe o título")).toBeVisible();
    await expect(modal.getByLabel("Descrição (opcional)")).toHaveValue("Módulo 3 de 8.");

    await modal.getByLabel("Título").fill(titulo);
    await modal.getByLabel("Prioridade").selectOption({ label: "Alta" });
    await modal.getByRole("button", { name: "Criar tópico" }).click();
    await expect(modal).toBeHidden();
    const cartao = coluna(page, "A estudar").getByRole("article", { name: titulo });
    await expect(cartao).toContainText("Alta");
    await expect(cartao).toContainText("Módulo 3 de 8.");

    // Menu operável por teclado.
    await page.getByRole("button", { name: `Ações de “${titulo}”` }).focus();
    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("menuitem", { name: "Mover para Em estudo" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(coluna(page, "Em estudo").getByRole("article", { name: titulo })).toBeVisible();
    await expect(coluna(page, "A estudar").getByRole("article", { name: titulo })).toHaveCount(0);

    // `click`, não `check`: o cartão muda de coluna e a caixa clicada sai do DOM; a
    // asserção abaixo confere a caixa do cartão novo.
    await page.getByRole("checkbox", { name: `Concluído: ${titulo}` }).click();
    const concluido = coluna(page, "Concluídos").getByRole("article", { name: titulo });
    await expect(concluido).toContainText("concluído");
    await expect(page.getByRole("checkbox", { name: `Concluído: ${titulo}` })).toBeChecked();
    // A conclusão marca, não apaga: o servidor confirma depois de recarregar.
    await page.reload();
    await expect(coluna(page, "Concluídos").getByRole("article", { name: titulo })).toBeVisible();

    await coluna(page, "Concluídos").getByRole("link", { name: /no histórico|Ver histórico/ }).click();
    await expect(page.getByRole("heading", { name: "Histórico de estudos" })).toBeVisible();
    const item = page.getByRole("listitem").filter({ hasText: titulo });
    await expect(item).toContainText("Alta");
    await acao(page, titulo, "Reabrir em A estudar");
    await expect(item).toHaveCount(0);

    await page.getByRole("link", { name: "← Voltar ao quadro" }).click();
    await expect(coluna(page, "A estudar").getByRole("article", { name: titulo })).toBeVisible();
    await expect(coluna(page, "Concluídos").getByRole("article", { name: titulo })).toHaveCount(0);
  });

  test("label em uso não é excluída; depois de trocar a prioridade dos tópicos, é", async ({ page }) => {
    const marca = sufixo();
    const label = await criarLabel(page, `Leitura ${marca}`);
    const pendente = await criarTopico(page, `Artigo ${marca}`, label.id);
    const concluido = await criarTopico(page, `Webinar ${marca}`, label.id);
    await page.request.post(`/api/v1/topicos/${concluido.id}/mover`, { data: { status: "CONCLUIDO" } });

    await page.goto("/estudos");
    await page.getByRole("button", { name: "Gerenciar labels" }).click();
    const gestao = page.getByRole("dialog", { name: "Labels de prioridade" });
    await gestao.getByRole("button", { name: `Excluir ${label.nome}` }).click();
    await expect(gestao.getByRole("alert")).toContainText("em uso por 2 tópicos");
    await gestao.getByRole("button", { name: "Entendi" }).click();
    await page.keyboard.press("Escape");
    expect((await (await page.request.get("/api/v1/labels")).json()).map((l: Label) => l.id)).toContain(label.id);

    // Troca a prioridade dos dois, o concluído inclusive, pela interface.
    for (const titulo of [pendente.titulo, concluido.titulo]) {
      await acao(page, titulo, "Editar");
      const modal = page.getByRole("dialog", { name: "Editar tópico" });
      await modal.getByLabel("Prioridade").selectOption({ label: "Sem prioridade" });
      await modal.getByRole("button", { name: "Salvar" }).click();
      await expect(modal).toBeHidden();
    }
    await expect(coluna(page, "A estudar").getByRole("article", { name: pendente.titulo })).not.toContainText(
      label.nome,
    );

    await page.getByRole("button", { name: "Gerenciar labels" }).click();
    await expect(gestao.getByText(label.nome).locator("..")).toContainText("sem tópicos");

    // Associada por outra aba entre o aviso e a confirmação: o 409 do servidor vence.
    await gestao.getByRole("button", { name: `Excluir ${label.nome}` }).click();
    await page.request.patch(`/api/v1/topicos/${pendente.id}`, { data: { labelId: label.id } });
    await gestao.getByRole("button", { name: "Excluir", exact: true }).click();
    await expect(gestao.getByRole("alert")).toContainText("em uso por 1 tópico");
    await gestao.getByRole("button", { name: "Entendi" }).click();

    await page.request.patch(`/api/v1/topicos/${pendente.id}`, { data: { labelId: null } });
    await page.keyboard.press("Escape");
    await page.reload();
    await page.getByRole("button", { name: "Gerenciar labels" }).click();
    await gestao.getByRole("button", { name: `Excluir ${label.nome}` }).click();
    await gestao.getByRole("button", { name: "Excluir", exact: true }).click();
    await expect(gestao.getByText(label.nome)).toHaveCount(0);

    // Some também do seletor do formulário de tópico.
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "+ Novo tópico" }).click();
    await expect(
      page.getByRole("dialog", { name: "Novo tópico" }).getByRole("option", { name: label.nome }),
    ).toHaveCount(0);
  });

  test("o foco fica na coluna de origem ao concluir e mover pelo teclado", async ({ page }) => {
    const marca = sufixo();
    // Sem label, ficam por último e em ordem de criação, depois de qualquer outro tópico.
    const [t1, t2, t3] = [`Foco 1 ${marca}`, `Foco 2 ${marca}`, `Foco 3 ${marca}`];
    await criarTopico(page, t1);
    await criarTopico(page, t2);
    const terceiro = await criarTopico(page, t3);
    const quadro = await (await page.request.get("/api/v1/estudos/quadro")).json();
    for (const t of quadro.emEstudo as Topico[]) {
      await page.request.post(`/api/v1/topicos/${t.id}/mover`, { data: { status: "A_ESTUDAR" } });
    }

    await page.goto("/estudos");
    await page.getByRole("checkbox", { name: `Concluído: ${t1}` }).focus();
    await page.keyboard.press("Space");
    await expect(coluna(page, "Concluídos").getByRole("article", { name: t1 })).toBeVisible();
    await expect(page.getByRole("checkbox", { name: `Concluído: ${t2}` })).toBeFocused();
    // Concluir em sequência, sem voltar ao início da página.
    await page.keyboard.press("Space");
    await expect(coluna(page, "Concluídos").getByRole("article", { name: t2 })).toBeVisible();
    await expect(page.getByRole("checkbox", { name: `Concluído: ${t3}` })).toBeFocused();

    // Pelo menu: o único cartão de "Em estudo" sai, e o foco vai para a coluna vazia.
    await page.request.post(`/api/v1/topicos/${terceiro.id}/mover`, { data: { status: "EM_ESTUDO" } });
    await page.reload();
    await page.getByRole("button", { name: `Ações de “${t3}”` }).focus();
    await page.keyboard.press("ArrowDown");
    await page.getByRole("menuitem", { name: "Mover para Concluídos" }).press("Enter");
    await expect(coluna(page, "Concluídos").getByRole("article", { name: t3 })).toBeVisible();
    await expect(coluna(page, "Em estudo")).toBeFocused();
  });

  test("arrastar entre colunas persiste o status; soltar fora não faz nada", async ({ page }) => {
    const titulo = `Arrastar ${sufixo()}`;
    const topico = await criarTopico(page, titulo);
    const cartao = (nome: "A estudar" | "Em estudo" | "Concluídos") =>
      coluna(page, nome).getByRole("article", { name: titulo });
    const estado = async () =>
      (await (await page.request.get("/api/v1/topicos/concluidos?pagina=1")).json()).itens.find(
        (t: Topico) => t.id === topico.id,
      ) ?? null;
    const movimentos: string[] = [];
    page.on("request", (r) => {
      if (r.url().includes("/mover")) movimentos.push(r.postData() ?? "");
    });

    await page.goto("/estudos");
    await arrastar(page, cartao("A estudar"), coluna(page, "Em estudo"));
    await expect(cartao("Em estudo")).toBeVisible();
    await page.reload();
    await expect(cartao("Em estudo")).toBeVisible();

    await arrastar(page, cartao("Em estudo"), coluna(page, "Concluídos"));
    await expect(cartao("Concluídos")).toBeVisible();
    await expect.poll(estado).toMatchObject({ status: "CONCLUIDO", concluidoEm: expect.any(String) });

    await arrastar(page, cartao("Concluídos"), coluna(page, "A estudar"));
    await expect(cartao("A estudar")).toBeVisible();
    await page.reload();
    await expect(cartao("A estudar")).toBeVisible();
    expect(await estado()).toBeNull();
    expect(movimentos.map((m) => JSON.parse(m).status)).toEqual(["EM_ESTUDO", "CONCLUIDO", "A_ESTUDAR"]);

    // Na própria coluna ou fora das colunas: nenhuma requisição.
    await arrastar(page, cartao("A estudar"), coluna(page, "A estudar"));
    await cartao("A estudar").dragTo(page.getByRole("heading", { name: "Conteúdos a estudar" }));
    await page.waitForTimeout(500);
    expect(movimentos).toHaveLength(3);
    await expect(cartao("A estudar")).toBeVisible();
  });
});

test("com a lista longa, soltar ao lado do último cartão alcança a coluna curta", async ({ page }) => {
  const marca = sufixo();
  for (let i = 0; i < 14; i++) await criarTopico(page, `Lista longa ${i} ${marca}`);
  const titulo = `Lista longa 13 ${marca}`;
  await page.goto("/estudos");
  const cartao = coluna(page, "A estudar").getByRole("article", { name: titulo });
  await arrastar(page, cartao, coluna(page, "Em estudo"));
  await expect(coluna(page, "Em estudo").getByRole("article", { name: titulo })).toBeVisible();
});

test.describe("estudos em 390px", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  const seletor = (page: Page) => page.getByRole("group", { name: "Agrupamento" }).getByRole("button");
  const escolher = (page: Page, nome: string) => seletor(page).filter({ hasText: nome }).tap();
  const contagem = async (page: Page) =>
    (await seletor(page).allInnerTexts()).map((texto) => Number(/\d+/.exec(texto)![0]));

  async function mover(page: Page, titulo: string, item: string) {
    await page.getByRole("button", { name: `Ações de “${titulo}”` }).tap();
    await page.getByRole("menuitem", { name: item }).tap();
  }

  test("um agrupamento por vez, com a contagem dos três; a escolha fica, e a ampla volta às colunas", async ({ page }) => {
    const { titulo } = await criarTopico(page, `Seções ${sufixo()}`);
    await page.goto("/estudos");
    await expect(page.getByRole("region")).toHaveCount(1);
    await expect(coluna(page, "A estudar").getByRole("article", { name: titulo })).toBeVisible();
    expect((await coluna(page, "A estudar").boundingBox())!.width).toBeGreaterThan(340);
    const quadro = await (await page.request.get("/api/v1/estudos/quadro")).json();
    expect(await contagem(page)).toEqual([quadro.aEstudar.length, quadro.emEstudo.length, quadro.totalConcluidos]);

    await escolher(page, "Concluídos");
    await expect(coluna(page, "Concluídos")).toBeVisible();
    await expect(coluna(page, "A estudar")).toHaveCount(0);
    await page.reload();
    await expect(seletor(page).filter({ hasText: "Concluídos" })).toHaveAttribute("aria-pressed", "true");

    await page.setViewportSize({ width: 1280, height: 900 });
    await expect(page.getByRole("region")).toHaveCount(3);
    await expect(seletor(page)).toHaveCount(0);
  });

  test("agrupamento vazio mostra o estado vazio e mantém o seletor", async ({ page }) => {
    const { emEstudo } = await (await page.request.get("/api/v1/estudos/quadro")).json();
    for (const t of emEstudo as Topico[]) {
      await page.request.post(`/api/v1/topicos/${t.id}/mover`, { data: { status: "A_ESTUDAR" } });
    }
    await page.goto("/estudos");
    await escolher(page, "Em estudo");
    await expect(page.getByText("Nada em estudo agora.")).toBeVisible();
    await expect(seletor(page)).toHaveCount(3);
  });

  test("menu por toque grava o mesmo que arrastar; concluir e reabrir", async ({ page, browser }) => {
    const marca = sufixo();
    const label = await criarLabel(page, `Toque ${marca}`);
    const tocado = await criarTopico(page, `Tocado ${marca}`, label.id);
    const arrastado = await criarTopico(page, `Arrastado ${marca}`, label.id);
    const enviados: Record<string, unknown[]> = {};
    const registrar = (p: Page) =>
      p.on("request", (r) => {
        const id = /topicos\/([^/]+)\/mover/.exec(r.url())?.[1];
        if (id) (enviados[id] ??= []).push(r.postDataJSON());
      });
    /** O que ficou gravado, sem o que é próprio de cada tópico. */
    const gravado = async (id: string) => {
      const { aEstudar, emEstudo, concluidos } = await (await page.request.get("/api/v1/estudos/quadro")).json();
      const t = [...aEstudar, ...emEstudo, ...concluidos].find((x: Topico) => x.id === id);
      return { status: t.status, label: t.label?.id, concluido: t.concluidoEm !== null };
    };

    const ampla = await browser.newContext({
      storageState: await page.context().storageState(),
      viewport: { width: 1280, height: 900 },
    });
    const mesa = await ampla.newPage();
    registrar(page);
    registrar(mesa);
    await mesa.goto("/estudos");
    await page.goto("/estudos");

    let origem: "A estudar" | "Em estudo" | "Concluídos" = "A estudar";
    for (const destino of ["Em estudo", "Concluídos", "A estudar"] as const) {
      await expect(page.getByRole("article", { name: tocado.titulo })).toBeVisible();
      const antes = await contagem(page);
      await mover(page, tocado.titulo, `Mover para ${destino}`);
      // Sai do agrupamento à vista e passa a contar no de destino.
      await expect(page.getByRole("article", { name: tocado.titulo })).toHaveCount(0);
      const nomes = ["A estudar", "Em estudo", "Concluídos"];
      const depois = antes.map((n, i) => n + Number(nomes[i] === destino) - Number(nomes[i] === origem));
      // Os dois tópicos estão no mesmo quadro: só o tocado se moveu desde a última leitura.
      await expect.poll(() => contagem(page)).toEqual(depois);

      await arrastar(
        mesa,
        coluna(mesa, origem).getByRole("article", { name: arrastado.titulo }),
        coluna(mesa, destino),
      );
      await expect(coluna(mesa, destino).getByRole("article", { name: arrastado.titulo })).toBeVisible();
      await expect.poll(() => gravado(arrastado.id)).toEqual(await gravado(tocado.id));
      expect((await gravado(tocado.id)).concluido).toBe(destino === "Concluídos");

      await page.reload();
      await escolher(page, destino);
      await expect(page.getByRole("article", { name: tocado.titulo })).toBeVisible();
      origem = destino;
    }
    expect(enviados[tocado.id]).toEqual(enviados[arrastado.id]);
    expect(enviados[tocado.id]).toHaveLength(3);
    await ampla.close();
  });
});
