import { expect, test, type Page } from "@playwright/test";
import {
  abrirEditor,
  cadastrarPaciente,
  desbloquear,
  entrar,
  rascunhoNoServidor,
  registradoNoServidor,
  tela,
} from "./apoio";

const ESTREITA = { width: 390, height: 844 };
const TEXTO = "TEXTO-CLINICO-NO-CELULAR";
/** O que sobra da tela acima do teclado de um iPhone. */
const ACIMA_DO_TECLADO = 460;

test.use({ viewport: ESTREITA });
test.beforeEach(async ({ page }) => {
  await entrar(page);
});

/** Como no iPhone: a página mantém o tamanho e só o `visualViewport` encolhe. */
async function abrirTeclado(page: Page) {
  await page.evaluate((altura) => {
    Object.defineProperty(window.visualViewport, "height", { configurable: true, get: () => altura });
    window.visualViewport!.dispatchEvent(new Event("resize"));
  }, ACIMA_DO_TECLADO);
}

async function comEvolucao(page: Page, nome: string) {
  const { id } = await cadastrarPaciente(page, nome);
  await page.request.post(`/api/v1/pacientes/${id}/evolucoes`, { data: { texto: `${TEXTO} original` } });
  await page.goto(`/pacientes/${id}/prontuario`);
  return id;
}

async function esperarAcimaDoTeclado(page: Page, ...alvos: ReturnType<Page["getByText"]>[]) {
  for (const alvo of alvos) {
    await expect(alvo).toBeVisible();
    await expect
      .poll(async () => {
        const caixa = (await alvo.boundingBox())!;
        return caixa.y >= 0 && caixa.y + caixa.height <= ACIMA_DO_TECLADO;
      }, `${alvo}`)
      .toBe(true);
  }
}

test("editor ocupa a tela, sem shell, e fica acima do teclado com o rascunho à vista", async ({ page }) => {
  const { id } = await cadastrarPaciente(page, "Editor Cheio");
  const editor = await abrirEditor(page, id);
  const navegacao = page.getByRole("navigation", { name: "Principal" });
  await expect(navegacao).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Editor Cheio" })).toHaveCount(0);
  const moldura = page.getByRole("region", { name: /Nova evolução/ });
  expect(await moldura.boundingBox()).toEqual({ x: 0, y: 0, ...ESTREITA });
  expect((await editor.boundingBox())!.height).toBeGreaterThan(500);

  await editor.fill(TEXTO);
  await abrirTeclado(page);
  const gravar = page.getByRole("button", { name: "Gravar evolução" });
  await esperarAcimaDoTeclado(page, editor, page.getByText(/Rascunho salvo às/), gravar);
  expect((await editor.boundingBox())!.height).toBeGreaterThan(200);

  // Na tela ampla o mesmo editor volta a ser um cartão, com o texto.
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(page.getByRole("heading", { name: "Editor Cheio", level: 1 })).toBeVisible();
  await expect(editor).toHaveValue(TEXTO);
  await page.setViewportSize(ESTREITA);

  await gravar.click();
  await expect(page.getByText("1 registro")).toBeVisible();
  await expect(navegacao).toBeVisible();
});

test("retificação: versão vigente, texto e gravação acima do teclado", async ({ page }) => {
  await comEvolucao(page, "Retificada No Celular");
  await page.getByRole("button", { name: "Ler evolução" }).click();
  await page.getByRole("button", { name: "Retificar" }).click();
  await abrirTeclado(page);
  const campo = page.getByLabel("Texto corrigido");
  const gravar = page.getByRole("button", { name: "Gravar retificação" });
  const vigente = page.getByRole("region", { name: "Retificar evolução" }).getByRole("paragraph").filter({ hasText: TEXTO });
  await esperarAcimaDoTeclado(page, vigente, campo, gravar);
  await campo.fill(`${TEXTO} corrigido`);
  await gravar.click();
  await expect(page.getByText(/Retificada em/)).toBeVisible();
  await page.getByRole("button", { name: "Histórico de versões" }).click();
  await expect(page.getByText("Versão 2 de 2")).toBeVisible();
});

test("rascunho sobrevive ao bloqueio por inatividade e à reautenticação", async ({ page, context }) => {
  const { id } = await cadastrarPaciente(page, "Inatividade No Celular");
  await page.clock.install();
  const editor = await abrirEditor(page, id);
  await editor.fill(TEXTO);
  await expect(page.getByText(/Rascunho salvo às/)).toBeVisible();
  // Sem rede, o trecho final só existe na memória da página.
  await context.setOffline(true);
  await editor.fill(`${TEXTO} e o final`);
  await page.clock.fastForward("28:30");
  // O aviso aparece por cima do editor em tela cheia.
  await expect(page.getByRole("dialog", { name: "A tela vai ser bloqueada" })).toBeVisible();
  await page.clock.fastForward("02:00");
  await expect(tela(page)).toBeVisible();
  expect(await page.content()).not.toContain(TEXTO);

  await context.setOffline(false);
  await registradoNoServidor(page);
  await desbloquear(page);
  await expect(editor).toHaveValue(`${TEXTO} e o final`);
  await expect.poll(() => rascunhoNoServidor(page, id)).toBe(`${TEXTO} e o final`);
});

test("voltar pelo celular no meio da escrita não perde o texto", async ({ page }) => {
  const { id } = await cadastrarPaciente(page, "Voltou No Meio");
  const perfil = page.getByRole("heading", { name: "Histórico de atendimentos" });
  const abrir = () => page.getByRole("link", { name: "Abrir prontuário", exact: true }).click();
  await page.goto(`/pacientes/${id}`);
  await abrir();
  await page.getByRole("button", { name: "Nova evolução" }).click();
  const editor = page.getByLabel("Texto da evolução");
  await editor.fill(TEXTO);
  await page.goBack();
  await expect(perfil).toBeVisible();
  await expect.poll(() => rascunhoNoServidor(page, id)).toBe(TEXTO);

  // De volta sem recarregar, o rascunho oferecido é o novo.
  await abrir();
  await page.getByRole("button", { name: "Retomar rascunho" }).click();
  await expect(editor).toHaveValue(TEXTO);

  // Sem conseguir salvar, fechar avisa em vez de perder, e voltar retém em memória.
  await page.route("**/api/v1/prontuario/rascunho", (rota) =>
    rota.request().method() === "PUT" ? rota.abort() : rota.continue(),
  );
  await editor.fill(`${TEXTO} e mais`);
  await page.getByRole("button", { name: "Fechar e continuar depois" }).click();
  await expect(page.getByText(/^O rascunho não foi salvo/)).toBeVisible();
  await expect(editor).toHaveValue(`${TEXTO} e mais`);
  await page.goBack();
  await expect(perfil).toBeVisible();
  await page.unroute("**/api/v1/prontuario/rascunho");
  await abrir();
  await expect(editor).toHaveValue(`${TEXTO} e mais`);

  page.on("dialog", (dialogo) => dialogo.accept());
  await page.getByRole("button", { name: "Descartar rascunho" }).click();
  await expect(page.getByRole("button", { name: "Nova evolução" })).toBeEnabled();
  expect(await rascunhoNoServidor(page, id)).toBeNull();
  await expect(page.getByText("Há um rascunho não gravado")).toHaveCount(0);
});

test("trocar de aplicativo salva o rascunho na hora", async ({ page }) => {
  const { id } = await cadastrarPaciente(page, "Trocou De App");
  await page.clock.install();
  const editor = await abrirEditor(page, id);
  await page.clock.pauseAt(Date.now() + 60_000);
  await editor.fill(TEXTO);
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect.poll(() => rascunhoNoServidor(page, id)).toBe(TEXTO);
});

test("PDF: folha de compartilhamento no celular, download no computador", async ({ page, browser }) => {
  const id = await comEvolucao(page, "Exportada No Celular");
  const celular = await browser.newContext({
    storageState: await page.context().storageState(),
    viewport: ESTREITA,
    hasTouch: true,
    isMobile: true,
  });
  await celular.addInitScript(() => {
    const recebidos: unknown[] = [];
    Object.assign(window, { recebidos });
    navigator.canShare = () => true;
    navigator.share = async (dados) => {
      const pdf = dados!.files![0];
      // A primeira tentativa simula o toque vencido enquanto o PDF era gerado.
      recebidos.push(pdf.name, pdf.type, (await pdf.text()).slice(0, 5));
      if (recebidos.length === 3) throw new DOMException("", "NotAllowedError");
    };
  });
  const fone = await celular.newPage();
  let exportacoes = 0;
  fone.on("request", (r) => (exportacoes += Number(r.url().endsWith("prontuario.pdf"))));
  await fone.goto(`/pacientes/${id}/prontuario`);
  await fone.getByRole("link", { name: "Exportar prontuário (PDF)" }).tap();
  await fone.getByRole("link", { name: "Salvar ou compartilhar PDF" }).tap();
  await expect(fone.getByRole("link", { name: "Exportar prontuário (PDF)" })).toBeVisible();
  const recebidos = await fone.evaluate(() => (window as unknown as { recebidos: string[] }).recebidos);
  expect(recebidos).toHaveLength(6);
  expect(recebidos.slice(3)).toEqual([
    expect.stringMatching(/^prontuario-exportada-no-celular-.*\.pdf$/),
    "application/pdf",
    "%PDF-",
  ]);
  // Um segundo toque não gera outra exportação na trilha.
  expect(exportacoes).toBe(1);
  await celular.close();

  await page.setViewportSize({ width: 1280, height: 900 });
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Exportar prontuário (PDF)" }).click();
  expect((await download).suggestedFilename()).toMatch(/^prontuario-exportada-no-celular-.*\.pdf$/);
});
