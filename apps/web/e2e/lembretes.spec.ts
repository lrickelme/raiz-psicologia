import { expect, test, type Page } from "@playwright/test";
import type { Lembrete } from "@raiz/shared";
import { entrar } from "./apoio";

const campo = (page: Page) => page.getByRole("textbox", { name: "Novo lembrete" });
const cartoes = (page: Page) => page.getByRole("article");
const cartao = (page: Page, texto: string) => cartoes(page).filter({ hasText: texto });
const botao = (page: Page, acao: string, texto: string) =>
  page.getByRole("button", { name: `${acao} “${texto}”`, exact: true });

/** Os textos na ordem do painel. */
const ordem = (page: Page) =>
  cartoes(page).evaluateAll((nos) => nos.map((no) => no.querySelector("p.whitespace-pre-line")?.textContent));

async function semear(page: Page, ...textos: string[]) {
  for (const texto of textos) {
    const resposta = await page.request.post("/api/v1/lembretes", { data: { texto } });
    expect(resposta.status()).toBe(201);
  }
}

test.beforeEach(async ({ page }) => {
  await entrar(page);
  const existentes: Lembrete[] = await (await page.request.get("/api/v1/lembretes")).json();
  for (const { id } of existentes) await page.request.delete(`/api/v1/lembretes/${id}`);
});

test.describe("lembretes", () => {
  test("anotar com Enter: painel atualiza, campo esvazia e o foco permanece", async ({ page }) => {
    await page.goto("/lembretes");
    await expect(page.getByText(/construído na change/)).toHaveCount(0);
    await expect(page.getByText(/^Nenhum lembrete\./)).toBeVisible();

    // Sem clicar de novo no campo entre uma anotação e outra.
    await campo(page).click();
    await page.keyboard.type("Confirmar horário com a Bia");
    await page.keyboard.press("Enter");
    await expect(campo(page)).toHaveValue("");
    await expect(campo(page)).toBeFocused();
    await page.keyboard.type("Comprar chá");
    await page.keyboard.press("Shift+Enter");
    await page.keyboard.type("e lenços");
    await page.keyboard.press("Enter");

    await expect(cartoes(page)).toHaveCount(2);
    expect(await ordem(page)).toEqual(["Comprar chá\ne lenços", "Confirmar horário com a Bia"]);
    await expect(campo(page)).toBeFocused();
    await page.reload();
    await expect(cartoes(page)).toHaveCount(2);
  });

  test("em branco não envia nem mostra erro; acima de 500 avisa e não envia", async ({ page }) => {
    await page.goto("/lembretes");
    let envios = 0;
    page.on("request", (r) => {
      if (r.method() === "POST" && r.url().endsWith("/lembretes")) envios++;
    });
    const alertas = page.locator('main [role="alert"], [aria-invalid="true"]');

    await campo(page).press("Enter");
    await campo(page).fill("   ");
    await campo(page).press("Enter");
    await expect(alertas).toHaveCount(0);

    await campo(page).fill("x".repeat(501));
    await expect(page.getByText("Passou 1 do limite de 500 caracteres.")).toBeVisible();
    await campo(page).press("Enter");
    await expect(campo(page)).toHaveValue("x".repeat(501));
    expect(envios).toBe(0);

    await campo(page).press("Backspace");
    await expect(page.getByText("500/500")).toBeVisible();
    await campo(page).press("Enter");
    await expect(cartoes(page)).toHaveCount(1);
    expect(envios).toBe(1);
    // Palavra sem espaços não estoura o post-it.
    expect(
      await cartoes(page).evaluate((no) => no.scrollWidth <= no.clientWidth),
    ).toBe(true);
  });

  test("falha ao gravar devolve o texto ao campo", async ({ page }) => {
    await page.goto("/lembretes");
    await page.route("**/api/v1/lembretes", (rota) =>
      rota.request().method() === "POST" ? rota.abort() : rota.continue(),
    );
    await campo(page).fill("Ligar para o convênio");
    await campo(page).press("Enter");
    await expect(page.getByText(/O lembrete não foi gravado/)).toBeVisible();
    await expect(campo(page)).toHaveValue("Ligar para o convênio");
  });

  test("fixar leva ao topo, com sinal além da cor, e desafixar devolve", async ({ page }) => {
    await semear(page, "antigo", "meio", "recente");
    await page.goto("/lembretes");
    await expect(cartoes(page)).toHaveCount(3);
    const fundo = () => cartao(page, "antigo").evaluate((no) => getComputedStyle(no).backgroundColor);
    const corAntes = await fundo();

    await botao(page, "Fixar", "antigo").click();
    await expect(page.getByRole("article", { name: "Lembrete fixado: antigo" })).toContainText("Fixado");
    expect(await ordem(page)).toEqual(["antigo", "recente", "meio"]);
    await expect(botao(page, "Desafixar", "antigo")).toBeFocused();
    expect(await fundo()).toBe(corAntes);

    await campo(page).fill("novo");
    await campo(page).press("Enter");
    await expect(cartoes(page)).toHaveCount(4);
    expect(await ordem(page)).toEqual(["antigo", "novo", "recente", "meio"]);

    await botao(page, "Desafixar", "antigo").click();
    await expect(botao(page, "Fixar", "antigo")).toBeVisible();
    expect(await ordem(page)).toEqual(["novo", "recente", "meio", "antigo"]);
  });

  test("editar no lugar mantém a posição; Escape e texto vazio desistem", async ({ page }) => {
    await semear(page, "antigo", "meio", "recente");
    await page.goto("/lembretes");
    await botao(page, "Editar", "meio").click();
    const edicao = page.getByRole("textbox", { name: "Editar “meio”" });
    await expect(edicao).toBeFocused();
    await page.keyboard.type(" editado");
    await page.keyboard.press("Enter");
    await expect(botao(page, "Editar", "meio editado")).toBeFocused();
    expect(await ordem(page)).toEqual(["recente", "meio editado", "antigo"]);

    for (const [texto, tecla] of [["descartado", "Escape"], ["", "Enter"]]) {
      await botao(page, "Editar", "antigo").click();
      const outra = page.getByRole("textbox", { name: "Editar “antigo”" });
      await outra.fill(texto);
      await outra.press(tecla);
      await expect(outra).toHaveCount(0);
    }
    await page.reload();
    await expect(cartoes(page)).toHaveCount(3);
    expect(await ordem(page)).toEqual(["recente", "meio editado", "antigo"]);
  });

  test("excluir sem confirmação; duplo clique apaga um só e o foco segue no painel", async ({ page }) => {
    await semear(page, "um", "dois", "três");
    await page.goto("/lembretes");
    await botao(page, "Excluir", "três").dblclick();
    await expect(cartao(page, "três")).toHaveCount(0);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(cartao(page, "dois")).toBeFocused();
    expect(await ordem(page)).toEqual(["dois", "um"]);

    await botao(page, "Excluir", "um").focus();
    await page.keyboard.press("Enter");
    await expect(cartao(page, "dois")).toBeFocused();
    await botao(page, "Excluir", "dois").focus();
    await page.keyboard.press("Enter");
    await expect(page.getByText(/^Nenhum lembrete\./)).toBeVisible();
    await expect(campo(page)).toBeFocused();
    expect(await (await page.request.get("/api/v1/lembretes")).json()).toEqual([]);
  });

  test("dashboard: anotar e excluir sem sair da tela", async ({ page }) => {
    await semear(page, "da rota");
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Atendimentos de hoje" })).toBeVisible();
    await campo(page).fill("do dashboard");
    await campo(page).press("Enter");
    await expect(cartoes(page)).toHaveCount(2);
    await botao(page, "Excluir", "da rota").click();
    await expect(cartao(page, "da rota")).toHaveCount(0);
    await expect(page).toHaveURL("/");

    await page.goto("/lembretes");
    await expect(cartoes(page)).toHaveCount(1);
    expect(await ordem(page)).toEqual(["do dashboard"]);
    // Na rota própria não há o que recolher.
    await expect(page.getByRole("button", { name: "Recolher lembretes" })).toHaveCount(0);
  });

  test("dashboard recolhido: texto fora do DOM e da rede, estado lembrado, rascunho preservado", async ({ page }) => {
    await semear(page, "Confirmar horário com a Bia");
    await page.goto("/");
    await expect(cartoes(page)).toHaveCount(1);
    await campo(page).fill("Levar o material do João");
    await page.getByRole("button", { name: "Recolher lembretes" }).click();
    await expect(cartoes(page)).toHaveCount(0);
    expect(await page.content()).not.toMatch(/Bia|João/);
    await page.getByRole("button", { name: "Mostrar lembretes" }).click();
    await expect(cartoes(page)).toHaveCount(1);
    await expect(campo(page)).toHaveValue("Levar o material do João");
    await page.getByRole("button", { name: "Recolher lembretes" }).click();

    let leituras = 0;
    page.on("request", (r) => {
      if (r.url().endsWith("/api/v1/lembretes")) leituras++;
    });
    // O HTML do servidor já vem recolhido: nada pisca antes de hidratar.
    expect(await (await page.request.get("/")).text()).toContain("Mostrar lembretes");
    await page.goto("/", { waitUntil: "networkidle" });
    const mostrar = page.getByRole("button", { name: "Mostrar lembretes" });
    await expect(mostrar).toHaveAttribute("aria-expanded", "false");
    expect(leituras).toBe(0);
    expect(await page.content()).not.toContain("Bia");

    // Recolher vale só para o dashboard.
    await page.goto("/lembretes");
    await expect(cartoes(page)).toHaveCount(1);

    await page.goto("/");
    await mostrar.click();
    await expect(cartoes(page)).toHaveCount(1);
    await page.reload();
    await expect(cartoes(page)).toHaveCount(1);
  });

  test("rotas com lembretes e chamadas do BFF saem sem cache", async ({ page }) => {
    for (const rota of ["/lembretes", "/"]) {
      const pagina = await page.goto(rota);
      expect(pagina?.headers()["cache-control"]).toContain("no-store");
    }
    const resposta = await page.request.get("/api/v1/lembretes");
    expect(resposta.status()).toBe(200);
    expect(resposta.headers()["cache-control"]).toBe("private, no-store");
  });
});

test("em 390px: anotar e editar por botão, sem depender do Enter; recolhido continua recolhido", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const texto = `Pelo celular ${Date.now()}`;
  const campo = page.getByLabel("Novo lembrete");
  await campo.fill(texto);
  await page.getByRole("button", { name: "Anotar" }).click();
  await expect(page.getByRole("article", { name: `Lembrete: ${texto}` })).toBeVisible();
  await expect(campo).toHaveValue("");
  await expect(campo).toBeFocused();

  await page.getByRole("button", { name: `Editar “${texto}”` }).click();
  await page.getByRole("textbox", { name: `Editar “${texto}”` }).fill(`${texto} editado`);
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("article", { name: `Lembrete: ${texto} editado` })).toBeVisible();

  await page.getByRole("button", { name: "Recolher lembretes" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Mostrar lembretes" })).toBeVisible();
  await expect(page.getByText(texto)).toHaveCount(0);
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(page.getByRole("button", { name: "Mostrar lembretes" })).toBeVisible();
});
