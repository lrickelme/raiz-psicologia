import { expect, test, type Page } from "@playwright/test";
import { hojeLocal, instanteLocal } from "@raiz/shared";
import { cadastrarPaciente, entrar } from "./apoio";

test.use({ serviceWorkers: "allow" });

const NOME = "Marcadora de Plataforma";
const TEXTO = "TEXTO-CLINICO-DE-TESTE";

/** Um registro de cada tipo, para nenhuma tela ser medida vazia. */
async function semear(page: Page): Promise<string> {
  const { id } = await cadastrarPaciente(page, NOME);
  const criar = async (caminho: string, data: object) => {
    const resposta = await page.request.post(`/api/v1${caminho}`, { data });
    expect(resposta.ok(), caminho).toBe(true);
    return resposta.json();
  };
  const inicio = instanteLocal(hojeLocal(), 6 * 60);
  const atendimentos = await (await page.request.get(`/api/v1/atendimentos?de=${hojeLocal()}&ate=${hojeLocal()}`)).json();
  if (!atendimentos.some((a: { inicio: string }) => a.inicio === inicio.toISOString())) {
    await criar("/atendimentos", {
      pacienteId: id,
      inicio: inicio.toISOString(),
      fim: new Date(inicio.getTime() + 50 * 60_000).toISOString(),
    });
  }
  await criar(`/pacientes/${id}/evolucoes`, { texto: `${TEXTO} evolução` });
  await criar("/lembretes", { texto: `${TEXTO} lembrete` });
  await criar("/topicos", { titulo: `${TEXTO} tópico` });
  return id;
}

const rotas = (id: string) => [
  "/",
  "/agenda",
  "/pacientes",
  "/pacientes/novo",
  `/pacientes/${id}`,
  `/pacientes/${id}/editar`,
  `/pacientes/${id}/prontuario`,
  "/estudos",
  "/estudos/historico",
  "/lembretes",
  "/financeiro",
];

const nav = (page: Page) => page.getByRole("navigation", { name: "Principal" });

test.beforeEach(async ({ page }) => {
  await entrar(page);
});

test("shell: navegação inferior abaixo de 768px, sidebar a partir dele", async ({ page }) => {
  for (const [width, inferior] of [[390, true], [767, true], [768, false], [1280, false]] as const) {
    await page.setViewportSize({ width, height: 844 });
    await expect(nav(page)).toHaveCount(1);
    await expect(nav(page).getByRole("link")).toHaveCount(6);
    const caixa = (await nav(page).boundingBox())!;
    if (inferior) expect(caixa.y + caixa.height).toBeCloseTo(844, 0);
    else expect(caixa.x + caixa.width).toBeLessThan(260);
  }
});

test("shell: alvos da navegação, do bloqueio e da saída têm 44px, em 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const alvos = [...(await nav(page).getByRole("link").all()), page.getByRole("button", { name: "Bloquear agora" }), page.getByRole("button", { name: "Sair" })];
  expect(alvos).toHaveLength(8);
  for (const alvo of alvos) {
    const { width, height } = (await alvo.boundingBox())!;
    expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
  }
  // Rótulo cabe no próprio alvo, sem invadir o vizinho.
  for (const rotulo of await nav(page).locator("a > span").all()) {
    expect(await rotulo.evaluate((e) => e.getBoundingClientRect().width <= e.closest("a")!.clientWidth)).toBe(true);
  }
});

test("shell: a navegação certa vem no HTML, sem depender de JavaScript", async ({ browser, page }) => {
  const estado = await page.context().storageState();
  const semJs = await browser.newContext({
    javaScriptEnabled: false,
    storageState: estado,
    viewport: { width: 390, height: 844 },
  });
  const pagina = await semJs.newPage();
  await pagina.goto("/pacientes");
  await expect(nav(pagina)).toHaveCount(1);
  await expect(nav(pagina).getByRole("link", { name: "Início" })).toBeVisible();
  await semJs.close();
});

test("dashboard em 390px: atendimentos do dia antes dos lembretes, que recolhem", async ({ page }) => {
  await semear(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const hoje = (await page.getByRole("heading", { name: "Atendimentos de hoje" }).boundingBox())!;
  const recolher = page.getByRole("button", { name: "Recolher lembretes" });
  expect(hoje.y).toBeLessThan((await recolher.boundingBox())!.y);
  await recolher.click();
  await expect(page.getByRole("article")).toHaveCount(0);
  await page.getByRole("button", { name: "Mostrar lembretes" }).click();
  await expect(page.getByRole("article").first()).toBeVisible();
});

test("nenhuma rota rola na horizontal em 320px", async ({ page }) => {
  const id = await semear(page);
  await page.setViewportSize({ width: 320, height: 640 });
  for (const rota of [...rotas(id), "/offline"]) {
    await page.goto(rota);
    await page.waitForLoadState("networkidle");
    const sobra = await page.evaluate(() => {
      const raiz = document.documentElement;
      const culpados = [...document.querySelectorAll("body *")]
        .filter((e) => {
          const c = e.getBoundingClientRect();
          return c.width > 0 && (c.right > innerWidth + 1 || c.left < -1);
        })
        .map((e) => `${e.tagName}.${e.getAttribute("class")?.slice(0, 80)}`);
      return { excesso: raiz.scrollWidth - innerWidth, culpados: culpados.slice(0, 6) };
    });
    expect.soft(sobra.excesso, rota).toBeLessThanOrEqual(0);
    // Nem dentro de um contêiner que role por conta própria.
    expect.soft(sobra.culpados, rota).toEqual([]);
  }
});

test("instalável: manifest, ícones do tamanho declarado e metadados do iOS", async ({ page }) => {
  await page.goto("/");
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  const manifest = await (await page.request.get(href!)).json();
  expect(manifest).toMatchObject({ name: "Raíz", short_name: "Raíz", display: "standalone", theme_color: "#46342a" });
  const maskable = manifest.icons.filter((i: { purpose: string }) => i.purpose === "maskable");
  expect(maskable.map((i: { sizes: string }) => i.sizes)).toEqual(["192x192", "512x512"]);

  const apple = await page.locator('link[rel="apple-touch-icon"]').getAttribute("href");
  const medir = (src: string) =>
    page.evaluate(async (s) => {
      const imagem = await createImageBitmap(await (await fetch(s)).blob());
      return `${imagem.width}x${imagem.height}`;
    }, src);
  for (const { src, sizes } of manifest.icons) expect(await medir(src)).toBe(sizes);
  expect(await medir(apple!)).toBe("180x180");

  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute("content", /viewport-fit=cover/);
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#46342a");
  await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute("content", "Raíz");
});

async function swAtivo(page: Page) {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
}

test("sem rede: abre o shell com aviso, e volta sozinho à tela pedida", async ({ page, context }) => {
  await swAtivo(page);
  await context.setOffline(true);
  await page.goto("/pacientes");
  await expect(page.getByRole("heading", { name: "Sem conexão" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
  // Com estilo: o CSS também veio do cache.
  await expect(page.getByRole("banner")).toHaveCSS("background-color", "rgb(70, 52, 42)");
  await context.setOffline(false);
  // A primeira verificação pode falhar; a seguinte vem em 5 s.
  await expect(page.getByRole("heading", { name: "Pacientes" })).toBeVisible({ timeout: 15_000 });
});

test("conexão perdida no uso: avisa, distingue de erro do servidor e permite repetir", async ({ page, context }) => {
  await page.request.post("/api/v1/lembretes", { data: { texto: "Já na tela" } });
  await page.goto("/lembretes");
  const jaNaTela = page.getByRole("article").filter({ hasText: "Já na tela" });
  await expect(jaNaTela).toBeVisible();
  const campo = page.getByLabel("Novo lembrete");
  await campo.fill("Escrito sem rede");

  await context.setOffline(true);
  await expect(page.getByText(/^Sem conexão\. O que está na tela/)).toBeVisible();
  await campo.press("Enter");
  await expect(page.getByText("Sem conexão com a internet. Tente de novo quando ela voltar.")).toBeVisible();

  await expect(jaNaTela).toBeVisible();

  await context.setOffline(false);
  await expect(page.getByText(/^Sem conexão\. O que está na tela/)).toHaveCount(0);
  await page.route("**/api/v1/lembretes", (rota) =>
    rota.request().method() === "POST" ? rota.fulfill({ status: 502, body: "" }) : rota.continue(),
  );
  await campo.press("Enter");
  await expect(page.getByText("O servidor falhou ao responder. Tente de novo em instantes.")).toBeVisible();

  await page.unroute("**/api/v1/lembretes");
  await campo.press("Enter");
  await expect(page.getByRole("article").filter({ hasText: "Escrito sem rede" })).toHaveCount(1);
});

for (const [tela, rota, api] of [
  ["agenda", "/agenda", "**/api/v1/atendimentos?*"],
  ["financeiro", "/financeiro", "**/api/v1/financeiro/**"],
  ["estudos", "/estudos", "**/api/v1/estudos/quadro"],
  ["lembretes", "/lembretes", "**/api/v1/lembretes"],
]) {
  test(`${tela}: leitura que falha sem o navegador perceber a queda oferece repetir`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    let cortada = true;
    await page.route(api, (r) => (cortada ? r.abort() : r.continue()));
    await page.goto(rota);
    const repetir = page.getByRole("button", { name: "Tentar de novo" });
    await expect(repetir.first()).toBeVisible({ timeout: 20_000 });
    expect((await repetir.first().boundingBox())!.height).toBeGreaterThanOrEqual(44);
    cortada = false;
    await expect(async () => {
      if (await repetir.count()) await repetir.first().click({ timeout: 1000 });
      await expect(repetir).toHaveCount(0, { timeout: 1000 });
    }).toPass({ timeout: 20_000 });
    await expect(page.getByText(/Sem conexão com a internet/)).toHaveCount(0);
  });
}

test("em 320px, endereço longo em lembrete e em estudos não faz a tela rolar", async ({ page }) => {
  const url = `https://www.exemplo-editora-de-psicologia.com.br/artigos/2026/vinculo-terapeutico-adolescentes?utm_source=${Date.now()}`;
  const label = await page.request.post("/api/v1/labels", { data: { nome: `L${Date.now()}`, cor: "BEGE" } });
  const { id: labelId } = await label.json();
  await page.request.post("/api/v1/lembretes", { data: { texto: url } });
  const criar = async () =>
    (await (await page.request.post("/api/v1/topicos", { data: { titulo: url, descricao: url, labelId } })).json()).id;
  await criar();
  const concluido = await criar();
  await page.request.post(`/api/v1/topicos/${concluido}/mover`, { data: { status: "CONCLUIDO" } });
  const semRolagem = async (onde: string) =>
    expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), onde).toBeLessThanOrEqual(0);

  for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: 640 });
    await page.goto("/lembretes");
    await page.getByRole("button", { name: /^Editar “https/ }).first().click();
    await page.getByLabel(/^Editar “https/).first().waitFor();
    await semRolagem(`lembrete em edição, ${width}`);
    for (const rota of ["/estudos", "/estudos/historico"]) {
      await page.goto(rota);
      await page.getByText(url).first().waitFor();
      await semRolagem(`${rota}, ${width}`);
    }
    // Concluído também mostra a prioridade.
    if (width === 1280) {
      await page.goto("/estudos");
      const coluna = page.getByRole("region", { name: /Concluídos/ });
      await expect(coluna.getByRole("article", { name: url }).getByText(/^L\d+$/)).toBeVisible();
    }
  }
});

test("nenhum dado fica no aparelho depois de usar todas as telas", async ({ page, context }) => {
  const id = await semear(page);
  await swAtivo(page);
  for (const rota of rotas(id)) {
    const resposta = await page.goto(rota);
    expect(resposta!.headers()["cache-control"], rota).toContain("no-store");
    await page.waitForLoadState("networkidle");
  }
  await page.goto(`/pacientes/${id}/prontuario`);
  await page.getByRole("button", { name: "Ler evolução" }).click();
  await expect(page.getByText(`${TEXTO} evolução`)).toBeVisible();

  const guardado = await page.evaluate(async () => {
    const entradas: { url: string; corpo: string }[] = [];
    for (const nome of await caches.keys()) {
      const cache = await caches.open(nome);
      for (const pedido of await cache.keys()) {
        entradas.push({ url: new URL(pedido.url).pathname, corpo: await (await cache.match(pedido))!.text() });
      }
    }
    return {
      entradas,
      outros: JSON.stringify([{ ...localStorage }, { ...sessionStorage }, await indexedDB.databases()]),
    };
  });
  expect(guardado.entradas.length).toBeGreaterThan(3);
  for (const { url, corpo } of guardado.entradas) {
    expect(url).toMatch(/^\/(offline$|icones\/|_next\/static\/)/);
    expect(corpo).not.toContain(NOME);
    expect(corpo).not.toContain(TEXTO);
    expect(corpo).not.toContain("Profissional E2E");
  }
  expect(guardado.outros).not.toContain(NOME);
  expect(guardado.outros).not.toContain(TEXTO);

  await context.setOffline(true);
  for (const rota of rotas(id)) {
    await page.goto(rota);
    await expect(page.getByRole("heading", { name: "Sem conexão" })).toBeVisible();
    await expect(page.getByText(new RegExp(`${NOME}|${TEXTO}`))).toHaveCount(0);
  }
});
