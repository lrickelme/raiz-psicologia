import { expect, test, type Page } from "@playwright/test";
import { COOKIE_BLOQUEIO_PENDENTE, COOKIE_SESSAO, hojeLocal, instanteLocal, somarDias } from "@raiz/shared";
import { CREDENCIAL, URL_WEB } from "./ambiente";
import { abrirEditor, bloquear, cadastrarPaciente, desbloquear, entrar, rascunhoNoServidor, registradoNoServidor, sql, tela } from "./apoio";

const TEXTO = "TEXTO-CLINICO-DO-BLOQUEIO";
const NOME = "Paciente do Bloqueio";

async function ocultarPor(page: Page, tempo: string) {
  const visibilidade = (estado: string) =>
    page.evaluate((valor) => {
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => valor });
      document.dispatchEvent(new Event("visibilitychange"));
    }, estado);
  await visibilidade("hidden");
  await page.clock.fastForward(tempo);
  await visibilidade("visible");
}

test.beforeEach(async ({ page }) => {
  // As sessões dos outros testes não interessam, e o SQL daqui atinge todas.
  sql("DELETE FROM sessao");
  await entrar(page);
});

test("bloquear esconde tudo na hora, vale no servidor e devolve à mesma tela", async ({ page, context }) => {
  const { id } = await cadastrarPaciente(page, NOME);
  await page.request.post(`/api/v1/pacientes/${id}/evolucoes`, { data: { texto: TEXTO } });
  await page.goto(`/pacientes/${id}/prontuario`);
  await page.getByRole("button", { name: "Ler evolução" }).click();
  await expect(page.getByText(TEXTO)).toBeVisible();
  const url = page.url();
  const token = async () => (await context.cookies()).find((c) => c.name === COOKIE_SESSAO)!.value;
  const antes = await token();
  expect(await page.content()).toContain(NOME);

  await bloquear(page);
  await expect(tela(page)).toBeVisible();
  // O documento inteiro, inclusive os scripts com que o Next entregou a página.
  const html = await page.content();
  expect(html).not.toContain(TEXTO);
  expect(html).not.toContain(NOME);
  await registradoNoServidor(page);

  const recarregada = await page.reload();
  expect(page.url()).toBe(url);
  await expect(tela(page)).toBeVisible();
  const corpo = await recarregada!.text();
  expect(corpo).not.toContain(NOME);
  expect(corpo).not.toContain(TEXTO);

  await page.getByLabel("Senha").fill("senha-errada");
  await page.getByRole("button", { name: "Desbloquear" }).click();
  await expect(page.getByText("Senha incorreta")).toBeVisible();
  await expect(tela(page)).toBeVisible();

  await desbloquear(page);
  expect(page.url()).toBe(url);
  await expect(page.getByText("1 registro")).toBeVisible();
  expect(await token()).toBe(antes);
});

test("sem sair da página, desbloquear devolve a tela e as consultas são refeitas", async ({ page }) => {
  await page.goto("/lembretes");
  await expect(page.getByLabel("Novo lembrete")).toBeVisible();
  await bloquear(page);
  await registradoNoServidor(page);
  const consulta = page.waitForResponse((r) => r.url().endsWith("/api/v1/lembretes"));
  await desbloquear(page);
  expect((await consulta).status()).toBe(200);
  await expect(page).toHaveURL(/\/lembretes$/);
});

test("sair a partir do bloqueio destrói a sessão", async ({ page, context }) => {
  await bloquear(page);
  await registradoNoServidor(page);
  await page.getByRole("button", { name: "Sair" }).click();
  await page.waitForURL("**/login");
  expect((await context.cookies()).map((c) => c.name)).not.toContain(COOKIE_SESSAO);
  expect((await page.request.get("/api/v1/pacientes")).status()).toBe(401);
});

test("30 minutos sem interação: avisa dois antes, continuar recomeça, e depois bloqueia", async ({ page }) => {
  await page.clock.install();
  await page.goto("/lembretes");
  await expect(page.getByLabel("Novo lembrete")).toBeVisible();
  const aviso = page.getByRole("dialog", { name: "A tela vai ser bloqueada" });

  await page.clock.fastForward("27:30");
  await page.waitForTimeout(1200);
  await expect(aviso).toBeHidden();
  await page.clock.fastForward("01:00");
  await expect(aviso).toBeVisible();
  await aviso.getByRole("button", { name: "Continuar" }).click();
  await expect(aviso).toBeHidden();

  await page.clock.fastForward("20:00");
  await page.getByLabel("Novo lembrete").press("a");
  await page.clock.fastForward("20:00");
  await page.waitForTimeout(1200);
  await expect(aviso).toBeHidden();
  await expect(tela(page)).toHaveCount(0);

  await page.clock.fastForward("11:00");
  await expect(tela(page)).toBeVisible();
  await registradoNoServidor(page);
});

test("segundo plano: 2 horas não bloqueiam, mais de 8 bloqueiam", async ({ page }) => {
  await page.clock.install();
  await page.goto("/lembretes");
  await expect(page.getByLabel("Novo lembrete")).toBeVisible();
  await ocultarPor(page, "02:00:00");
  await page.waitForTimeout(1200);
  await expect(tela(page)).toHaveCount(0);
  await expect(page.getByRole("dialog", { name: "A tela vai ser bloqueada" })).toBeHidden();
  await ocultarPor(page, "08:01:00");
  await expect(tela(page)).toBeVisible();
});

test("aplicativo fechado: reabrir em 2 horas entra, depois de 8 bloqueia, depois de 7 dias pede login", async ({
  page,
}) => {
  sql("UPDATE sessao SET ultimo_acesso_em = now() - interval '2 hours'");
  await page.goto("/pacientes");
  await expect(page.getByRole("heading", { name: "Pacientes" })).toBeVisible();

  sql("UPDATE sessao SET ultimo_acesso_em = now() - interval '481 minutes'");
  await page.goto("/pacientes");
  await expect(tela(page)).toBeVisible();
  await desbloquear(page);
  await expect(page.getByRole("heading", { name: "Pacientes" })).toBeVisible();

  sql("UPDATE sessao SET expira_em = now() - interval '1 second'");
  await page.goto("/pacientes");
  await expect(page).toHaveURL(/\/login\?de=%2Fpacientes$/);
});

test("evolução em escrita: o texto não salvo volta, mesmo bloqueando sem rede", async ({ page, context }) => {
  const { id } = await cadastrarPaciente(page, NOME);
  const editor = await abrirEditor(page, id);
  await editor.fill(`${TEXTO} salvo.`);
  await expect(page.getByText(/Rascunho salvo às/)).toBeVisible();

  await context.setOffline(true);
  await editor.fill(`${TEXTO} salvo. E o que veio depois.`);
  await bloquear(page);
  await expect(tela(page)).toBeVisible();
  expect(await page.content()).not.toContain(TEXTO);
  const guardado = await page.evaluate(async () =>
    JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie, await indexedDB.databases()]),
  );
  expect(guardado).not.toContain(TEXTO);

  await context.setOffline(false);
  await registradoNoServidor(page);
  await desbloquear(page);
  await expect(editor).toHaveValue(`${TEXTO} salvo. E o que veio depois.`);
  await expect(page.getByText(/Rascunho salvo às/)).toBeVisible();
  expect(await rascunhoNoServidor(page, id)).toBe(`${TEXTO} salvo. E o que veio depois.`);
});

test("bloquear logo depois de digitar salva o rascunho no servidor antes", async ({ page }) => {
  const { id } = await cadastrarPaciente(page, NOME);
  const editor = await abrirEditor(page, id);
  await editor.fill(TEXTO);
  await bloquear(page);
  await registradoNoServidor(page);
  // Recarregar descarta a memória: o que volta é o que chegou ao servidor.
  await page.reload();
  await desbloquear(page);
  await page.getByRole("button", { name: "Retomar rascunho" }).click();
  await expect(editor).toHaveValue(TEXTO);
});

test("retificação em escrita também volta, e grava", async ({ page }) => {
  const { id } = await cadastrarPaciente(page, NOME);
  await page.request.post(`/api/v1/pacientes/${id}/evolucoes`, { data: { texto: TEXTO } });
  await page.goto(`/pacientes/${id}/prontuario`);
  await page.getByRole("button", { name: "Ler evolução" }).click();
  await page.getByRole("button", { name: "Retificar" }).click();
  await page.getByLabel("Texto corrigido").fill("Corrigido antes do bloqueio");
  await bloquear(page);
  await registradoNoServidor(page);
  await desbloquear(page);
  await expect(page.getByLabel("Texto corrigido")).toHaveValue("Corrigido antes do bloqueio");
  await page.getByRole("button", { name: "Gravar retificação" }).click();
  await expect(page.getByText(/Retificada em/)).toBeVisible();
  // Gravado, o texto não reaparece no bloqueio seguinte.
  await bloquear(page);
  await registradoNoServidor(page);
  await desbloquear(page);
  await expect(page.getByText(/Retificada em/)).toBeVisible();
  await expect(page.getByLabel("Texto corrigido")).toHaveCount(0);
});

test("sessão que passa dos 7 dias durante o bloqueio pede login ali mesmo, sem perder o texto", async ({ page }) => {
  const { id } = await cadastrarPaciente(page, NOME);
  const editor = await abrirEditor(page, id);
  await editor.fill(TEXTO);
  await bloquear(page);
  await registradoNoServidor(page);
  sql("UPDATE sessao SET expira_em = now() - interval '1 second'");
  await page.getByLabel("Senha").fill(CREDENCIAL.senha);
  await page.getByRole("button", { name: "Desbloquear" }).click();
  await page.getByLabel("E-mail").fill(CREDENCIAL.email);
  await desbloquear(page);
  await expect(editor).toHaveValue(TEXTO);
});

test("bloqueio feito sem rede é registrado antes de qualquer tela, mesmo recarregando", async ({ page, context }) => {
  await context.addCookies([{ name: COOKIE_BLOQUEIO_PENDENTE, value: "1", url: URL_WEB }]);
  await page.goto("/pacientes");
  await expect(tela(page)).toBeVisible();
  await registradoNoServidor(page);
  expect((await context.cookies()).map((c) => c.name)).not.toContain(COOKIE_BLOQUEIO_PENDENTE);
});

test("bloquear numa aba bloqueia a outra, e desbloquear também", async ({ page, context }) => {
  await page.goto("/lembretes");
  const outra = await context.newPage();
  await outra.goto("/pacientes");
  await expect(outra.getByRole("heading", { name: "Pacientes" })).toBeVisible();
  await bloquear(page);
  await expect(tela(outra)).toBeVisible();
  await registradoNoServidor(page);
  await desbloquear(outra);
  await expect(tela(page)).toHaveCount(0);
  await expect(page.getByLabel("Novo lembrete")).toBeVisible();
});

test("bloquear depois do financeiro não deixa nome de paciente no documento", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const { id } = await cadastrarPaciente(page, NOME);
  const inicio = instanteLocal(somarDias(hojeLocal(), -1), 6 * 60);
  const criado = await page.request.post("/api/v1/atendimentos", {
    data: { pacienteId: id, inicio: inicio.toISOString(), fim: new Date(inicio.getTime() + 50 * 60_000).toISOString() },
  });
  expect(criado.status()).toBe(201);
  const realizado = await page.request.post(`/api/v1/atendimentos/${(await criado.json()).id}/realizar`);
  expect(realizado.ok()).toBe(true);
  await page.goto(`/financeiro?periodo=mes&ref=${somarDias(hojeLocal(), -1).slice(0, 7)}-01`);
  await expect(page.getByRole("table").getByText(NOME)).toBeVisible();
  // O gráfico mede os rótulos num elemento fora da árvore do React.
  await expect(page.locator("#recharts_measurement_span")).toHaveCount(1);

  await bloquear(page);
  await expect(tela(page)).toBeVisible();
  const palavra = NOME.split(" ").at(-1)!;
  expect(await page.evaluate(() => document.documentElement.outerHTML)).not.toContain(palavra);
  await registradoNoServidor(page);
  expect(await page.evaluate(() => document.documentElement.outerHTML)).not.toContain(palavra);
  await expect(page.locator("#recharts_measurement_span")).toHaveCount(0);
});

test("bloqueio que falha sem o navegador perceber a queda é tentado de novo até valer no servidor", async ({ page, context }) => {
  await page.goto("/pacientes");
  let falhas = 0;
  await page.route("**/api/v1/auth/bloquear", (rota) => (falhas++ < 2 ? rota.abort() : rota.continue()));
  await bloquear(page);
  await expect(tela(page)).toBeVisible();
  await expect.poll(() => falhas, { timeout: 20_000 }).toBeGreaterThan(2);
  await registradoNoServidor(page);
  await expect
    .poll(async () => (await context.cookies()).map((c) => c.name))
    .not.toContain(COOKIE_BLOQUEIO_PENDENTE);
  await desbloquear(page);
  await page.waitForTimeout(6000);
  await expect(tela(page)).toHaveCount(0);
});

for (const modo of ["evolução", "retificação"]) {
  test(`em 390px, bloquear com a ${modo} aberta, sem perder o texto`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const { id } = await cadastrarPaciente(page, NOME);
    await page.request.post(`/api/v1/pacientes/${id}/evolucoes`, { data: { texto: "Original." } });
    await page.goto(`/pacientes/${id}/prontuario`);
    if (modo === "evolução") await page.getByRole("button", { name: "Nova evolução" }).click();
    else {
      await page.getByRole("button", { name: "Ler evolução" }).click();
      await page.getByRole("button", { name: "Retificar" }).click();
    }
    const campo = page.getByLabel(modo === "evolução" ? "Texto da evolução" : "Texto corrigido");
    await campo.fill(TEXTO);
    await bloquear(page);
    await expect(tela(page)).toBeVisible();
    expect(await page.content()).not.toContain(TEXTO);
    await registradoNoServidor(page);
    await desbloquear(page);
    await expect(campo).toHaveValue(TEXTO);
  });
}
