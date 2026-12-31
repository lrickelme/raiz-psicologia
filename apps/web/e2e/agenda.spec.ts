import { expect, test, type Page } from "@playwright/test";
import { hojeLocal, horaLocal, instanteLocal, somarDias, type Atendimento, type Paciente } from "@raiz/shared";
import { cadastrarPaciente, entrar } from "./apoio";

const ESTREITA = { width: 390, height: 844 };
const AMPLA = { width: 1280, height: 900 };
// Longe dos atendimentos que os outros testes criam em torno de hoje.
const DIAS_A_FRENTE = 3;
const DIA = somarDias(hojeLocal(), DIAS_A_FRENTE);
const DIA_CURTO = DIA.split("-").reverse().join("/");

const visoes = (page: Page) => page.getByRole("group", { name: "Visão" }).getByRole("button");
const bloco = (page: Page, nome: string) => page.getByRole("button", { name: new RegExp(`^${nome},`) });

async function agendar(page: Page, paciente: Paciente, hora: number): Promise<Atendimento> {
  const inicio = instanteLocal(DIA, hora * 60);
  const resposta = await page.request.post("/api/v1/atendimentos", {
    data: {
      pacienteId: paciente.id,
      inicio: inicio.toISOString(),
      fim: new Date(inicio.getTime() + 50 * 60_000).toISOString(),
      valor: "175",
    },
  });
  expect(resposta.status()).toBe(201);
  return resposta.json();
}

const cadeia = async (page: Page, pacienteId: string): Promise<Atendimento[]> =>
  (await (await page.request.get(`/api/v1/atendimentos?pacienteId=${pacienteId}`)).json()).sort(
    (a: Atendimento, b: Atendimento) => a.id.localeCompare(b.id),
  );

async function irAoDia(page: Page) {
  for (let i = 0; i < DIAS_A_FRENTE; i++) {
    await page.getByRole("button", { name: "Próximo período" }).click();
  }
}

test.beforeEach(async ({ page }) => {
  await entrar(page);
});

test("semanal salva: diária em 390px, semanal de volta em 1280px, e escolha no celular não a altera", async ({
  page,
  context,
}) => {
  await page.setViewportSize(AMPLA);
  await page.goto("/agenda");
  await page.getByRole("button", { name: "Diária" }).click();
  await page.getByRole("button", { name: "Semanal" }).click();
  const salva = async () => (await context.cookies()).find((c) => c.name === "raiz_agenda_visao")?.value;
  expect(await salva()).toBe("semana");

  await page.setViewportSize(ESTREITA);
  await page.reload();
  await expect(visoes(page)).toHaveText(["Diária", "Mensal"]);
  await expect(page.getByRole("button", { name: "Diária" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Mensal" }).click();
  await expect(page.getByRole("button", { name: "Mensal" })).toHaveAttribute("aria-pressed", "true");
  expect(await salva()).toBe("semana");

  await page.setViewportSize(AMPLA);
  await expect(page.getByRole("button", { name: "Semanal" })).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(page.getByRole("button", { name: "Semanal" })).toHaveAttribute("aria-pressed", "true");
});

test("a visão da largura vem no HTML, antes de qualquer JavaScript", async ({ browser, page }) => {
  const contexto = await browser.newContext({
    javaScriptEnabled: false,
    storageState: await page.context().storageState(),
  });
  const pagina = await contexto.newPage();
  await pagina.goto("/agenda");
  for (const [viewport, rotulos] of [
    [ESTREITA, ["Diária", "Mensal"]],
    [AMPLA, ["Diária", "Semanal", "Mensal"]],
  ] as const) {
    await pagina.setViewportSize(viewport);
    await expect(visoes(pagina).filter({ visible: true })).toHaveText([...rotulos]);
  }
  await contexto.close();
});

test("mensal em 390px: só a quantidade, e tocar o dia abre a diária dele", async ({ page }) => {
  const paciente = await cadastrarPaciente(page, "Contada No Mes");
  await agendar(page, paciente, 8);
  await page.setViewportSize(ESTREITA);
  await page.goto("/agenda");
  if (DIA.slice(0, 7) !== hojeLocal().slice(0, 7)) {
    await page.getByRole("button", { name: "Mensal" }).click();
    await page.getByRole("button", { name: "Próximo período" }).click();
  } else {
    await page.getByRole("button", { name: "Mensal" }).click();
  }
  const dia = page.getByRole("button", { name: new RegExp(`^Abrir ${DIA_CURTO} na visão diária, [1-9]`) });
  await expect(dia).toBeVisible();
  await expect(page.getByText("Contada No Mes")).toHaveCount(0);
  const caixa = (await dia.boundingBox())!;
  expect(Math.min(caixa.width, caixa.height)).toBeGreaterThanOrEqual(44);
  await dia.click();
  await expect(page.getByRole("button", { name: "Diária" })).toHaveAttribute("aria-pressed", "true");
  await expect(bloco(page, "Contada No Mes")).toBeVisible();
});

test("diária em 390px: avança e volta por botão, com a data sempre à vista", async ({ page }) => {
  await page.setViewportSize(ESTREITA);
  await page.goto("/agenda");
  const data = (d: string) => page.getByText(new RegExp(`^\\S+, ${Number(d.slice(8))} de \\S+ ${d.slice(0, 4)}$`));
  await expect(data(hojeLocal())).toBeVisible();
  await page.getByRole("button", { name: "Próximo período" }).click();
  await expect(data(somarDias(hojeLocal(), 1))).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(data(somarDias(hojeLocal(), 1))).toBeInViewport();
  await page.getByRole("button", { name: "Período anterior" }).click();
  await expect(data(hojeLocal())).toBeInViewport();
});

test("reagendar por toque dá o mesmo resultado que arrastar", async ({ page, browser }) => {
  // Arrastar, em 1280px: das 10h para as 13h.
  const arrastada = await cadastrarPaciente(page, "Remarcada Arrastando");
  await agendar(page, arrastada, 10);
  await page.setViewportSize(AMPLA);
  await page.goto("/agenda");
  await page.getByRole("button", { name: "Diária" }).click();
  await irAoDia(page);
  const caixa = (await bloco(page, "Remarcada Arrastando").boundingBox())!;
  await page.mouse.move(caixa.x + 60, caixa.y + 10);
  await page.mouse.down();
  await page.mouse.move(caixa.x + 60, caixa.y + 10 + 3 * 58, { steps: 8 });
  await page.mouse.up();
  await page.getByLabel("Motivo").fill("Imprevisto");
  await page.getByRole("button", { name: "Confirmar remarcação" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // Por toque, em 390px: das 16h para as 19h.
  const tocada = await cadastrarPaciente(page, "Remarcada Tocando");
  await agendar(page, tocada, 16);
  const celular = await browser.newContext({
    storageState: await page.context().storageState(),
    viewport: ESTREITA,
    hasTouch: true,
    isMobile: true,
  });
  const fone = await celular.newPage();
  await fone.goto("/agenda");
  await irAoDia(fone);
  await bloco(fone, "Remarcada Tocando").tap();
  // Só abre: o mesmo toque não aciona o botão do modal que surge sob o dedo.
  await fone.waitForTimeout(400);
  await expect(fone.getByRole("dialog", { name: "Atendimento", exact: true })).toBeVisible();
  await fone.getByRole("button", { name: "Remarcar" }).tap();
  const confirmar = fone.getByRole("button", { name: "Confirmar remarcação" });
  // As mesmas validações: motivo obrigatório e horário ocupado recusado.
  await expect(confirmar).toBeDisabled();
  await fone.getByLabel("Motivo").fill("Imprevisto");
  await fone.getByLabel("Início").fill("13:30");
  await expect(fone.getByText(/cruza com Remarcada Arrastando/)).toBeVisible();
  await expect(confirmar).toBeDisabled();
  await fone.getByLabel("Início").fill("19:00");
  await confirmar.tap();
  await expect(fone.getByRole("dialog")).toHaveCount(0);
  await expect(bloco(fone, "Remarcada Tocando")).toHaveAccessibleName(/19:00/);

  const resumo = (lista: Atendimento[]) =>
    lista.map((a) => ({
      status: a.status,
      motivo: a.motivo,
      valor: a.valor,
      minutos: (Date.parse(a.fim) - Date.parse(a.inicio)) / 60_000,
      substitui: lista.findIndex((b) => b.id === a.remarcadoDeId),
      substituido: lista.findIndex((b) => b.id === a.remarcadoParaId),
    }));
  const [porArraste, porToque] = [await cadeia(page, arrastada.id), await cadeia(page, tocada.id)];
  expect(resumo(porToque)).toEqual(resumo(porArraste));
  expect(resumo(porToque).map((a) => a.status)).toEqual(["REMARCADO", "AGENDADO"]);
  expect(porArraste.map((a) => horaLocal(a.inicio))).toEqual(["10:00", "13:00"]);
  expect(porToque.map((a) => horaLocal(a.inicio))).toEqual(["16:00", "19:00"]);

  // Encerrado não oferece remarcar.
  await fone.getByLabel("Mostrar cancelados e remarcados").tap();
  await fone.getByRole("button", { name: /^Remarcada Tocando, 16:00/ }).tap();
  await expect(fone.getByText(/^Atendimento encerrado/)).toBeVisible();
  await expect(fone.getByRole("button", { name: "Remarcar" })).toHaveCount(0);
  await celular.close();
});

test("rolar com o dedo não abre nova consulta; tocar um horário vazio abre", async ({ page, browser }) => {
  const celular = await browser.newContext({
    storageState: await page.context().storageState(),
    viewport: ESTREITA,
    hasTouch: true,
    isMobile: true,
  });
  const fone = await celular.newPage();
  await fone.goto("/agenda");
  await irAoDia(fone);
  await fone.getByRole("button", { name: "Próximo período" }).click();
  const cdp = await celular.newCDPSession(fone);
  const antes = await fone.evaluate(() => scrollY);
  const gesto = (type: string, x: number, y: number) =>
    cdp.send("Input.dispatchTouchEvent", {
      type: type as "touchStart",
      touchPoints: type === "touchEnd" ? [] : [{ x, y }],
    });
  await gesto("touchStart", 200, 600);
  for (let y = 580; y >= 380; y -= 20) await gesto("touchMove", 200, y);
  await gesto("touchEnd", 200, 380);
  await expect.poll(() => fone.evaluate(() => scrollY)).toBeGreaterThan(antes + 50);
  await expect(fone.getByRole("dialog")).toHaveCount(0);
  await fone.touchscreen.tap(200, 500);
  await expect(fone.getByRole("dialog", { name: "Nova consulta" })).toBeVisible();
  await celular.close();
});

test("girar o aparelho não fecha o formulário em preenchimento", async ({ page }) => {
  await page.setViewportSize(ESTREITA);
  await page.goto("/agenda?novo=1");
  await page.getByLabel("Início").fill("15:15");
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.getByLabel("Início")).toHaveValue("15:15");
});

test("pacientes em 390px: cartão com nome inteiro e telefone; em 1280px, colunas", async ({ page }) => {
  const nome = "Maria Antonieta de Albuquerque Cavalcanti Figueiredo";
  await cadastrarPaciente(page, nome);
  await page.setViewportSize(ESTREITA);
  await page.goto(`/pacientes?busca=${encodeURIComponent(nome)}`);
  const cartao = page.getByRole("listitem").filter({ hasText: nome }).first();
  await expect(cartao.getByText("(83) 99322-9097")).toBeVisible();
  const texto = cartao.getByText(nome);
  expect(await texto.evaluate((e) => e.scrollWidth <= e.clientWidth || getComputedStyle(e).display === "inline")).toBe(true);
  expect(await texto.evaluate((e) => getComputedStyle(e).textOverflow)).toBe("clip");
  await expect(page.getByText("Valor/atendimento")).toBeHidden();
  await page.setViewportSize(AMPLA);
  await expect(page.getByText("Valor/atendimento")).toBeVisible();
});

test("cadastro no celular: teclado de cada campo, sem zoom ao focar", async ({ page }) => {
  await page.setViewportSize(ESTREITA);
  await page.goto("/pacientes/novo");
  const esperado = [
    ["Nome completo", "text", null],
    ["Valor da consulta (R$)", "text", "decimal"],
    ["Telefone", "tel", "numeric"],
    ["E-mail", "email", null],
    ["Data de nascimento", "date", null],
  ] as const;
  for (const [rotulo, tipo, modo] of esperado) {
    const campo = page.getByLabel(rotulo);
    expect(await campo.evaluate((e: HTMLInputElement) => e.type), rotulo).toBe(tipo);
    expect(await campo.getAttribute("inputmode"), rotulo).toBe(modo);
    await expect(campo).toHaveCSS("font-size", "16px");
  }
  // Com o teclado aberto sobra perto de metade da tela: o focado fica acima da navegação.
  await page.setViewportSize({ width: 390, height: 460 });
  for (const rotulo of [...esperado.map(([r]) => r), "Observações administrativas"]) {
    await page.getByLabel(rotulo).focus();
    const campo = (await page.getByLabel(rotulo).boundingBox())!;
    const navegacao = (await page.getByRole("navigation", { name: "Principal" }).boundingBox())!;
    expect(campo.y, rotulo).toBeGreaterThanOrEqual(0);
    expect(campo.y + Math.min(campo.height, 60), rotulo).toBeLessThanOrEqual(navegacao.y);
  }
});
