import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { CONTEUDO_ILEGIVEL } from "@raiz/shared";
import { cadastrarPaciente, entrar } from "./apoio";

/** A API não grava valor ilegível; só por SQL dá para produzir um. */
function sql(comando: string) {
  execFileSync("npx", ["prisma", "db", "execute", "--stdin", "--url", process.env.E2E_DATABASE_URL!], {
    cwd: join(__dirname, "../../api"),
    input: comando,
    stdio: ["pipe", "ignore", "inherit"],
  });
}

test.beforeEach(async ({ page }) => {
  await entrar(page);
});

test.describe("conteúdo ilegível", () => {
  test("lembrete: os outros aparecem, e o afetado só pode ser fixado ou excluído", async ({ page }) => {
    const criar = async (texto: string) =>
      (await (await page.request.post("/api/v1/lembretes", { data: { texto } })).json()).id as string;
    const ruim = await criar("vai ficar ilegível");
    const bom = await criar("Lembrete íntegro");
    sql(`UPDATE lembrete SET texto = 'v1.x.y.z' WHERE id = '${ruim}'`);

    await page.goto("/");
    await expect(page.getByRole("article").filter({ hasText: "Lembrete íntegro" })).toBeVisible();
    const cartao = page.getByRole("article").filter({ hasText: CONTEUDO_ILEGIVEL });
    await expect(cartao.getByRole("button", { name: /^Fixar/ })).toBeVisible();
    await expect(cartao.getByRole("button", { name: /^Editar/ })).toHaveCount(0);
    await cartao.getByRole("button", { name: /^Excluir/ }).click();
    await expect(cartao).toHaveCount(0);
    await page.request.delete(`/api/v1/lembretes/${bom}`);
  });

  test("prontuário: rascunho ilegível pede descarte; retificar abre o campo vazio", async ({ page }) => {
    const { id } = await cadastrarPaciente(page, "Paciente Ilegível");
    await page.request.put("/api/v1/prontuario/rascunho", { data: { pacienteId: id, texto: "X" } });
    sql(`UPDATE rascunho_evolucao SET texto = 'v1.x.y.z' WHERE paciente_id = '${id}';
         INSERT INTO evolucao (id, paciente_id, texto) VALUES (gen_random_uuid(), '${id}', 'v1.x.y.z');`);

    await page.goto(`/pacientes/${id}/prontuario`);
    await expect(page.getByText("Há um rascunho que não pode ser lido")).toBeVisible();
    await expect(page.getByRole("button", { name: /Nova evolução|Continuar evolução|Retomar/ })).toHaveCount(0);
    page.once("dialog", (dialogo) => dialogo.accept());
    await page.getByRole("button", { name: "Descartar" }).click();
    await expect(page.getByRole("button", { name: "Nova evolução" })).toBeVisible();

    await page.getByRole("button", { name: "Ler evolução" }).click();
    await expect(page.getByText(CONTEUDO_ILEGIVEL)).toBeVisible();
    await page.getByRole("button", { name: "Retificar" }).click();
    const campo = page.getByLabel("Texto corrigido");
    await expect(campo).toHaveValue("");
    await campo.fill("Reescrita a partir das anotações.");
    await page.getByRole("button", { name: "Gravar retificação" }).click();
    await page.getByRole("button", { name: "Histórico de versões" }).click();
    const historico = page.getByRole("dialog", { name: "Histórico de versões" });
    await expect(historico.getByText(CONTEUDO_ILEGIVEL)).toBeVisible();
    await expect(historico.getByText("Reescrita a partir das anotações.")).toBeVisible();
  });
});
