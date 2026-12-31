import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";
import type { Paciente } from "@raiz/shared";
import { CREDENCIAL } from "./ambiente";

export async function entrar(page: Page): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("E-mail").fill(CREDENCIAL.email);
  await page.getByLabel("Senha").fill(CREDENCIAL.senha);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

/** Cadastra pelo BFF, com a sessão do navegador. */
export async function cadastrarPaciente(page: Page, nome = "Mariana Alves"): Promise<Paciente> {
  const resposta = await page.request.post("/api/v1/pacientes", {
    data: { nome, valorConsultaPadrao: "150", telefone: "83993229097" },
  });
  expect(resposta.status()).toBe(201);
  return resposta.json();
}

/** Rascunho no servidor, pela mesma sessão; `null` se não houver. */
export async function rascunhoNoServidor(page: Page, pacienteId: string): Promise<string | null> {
  const resposta = await page.request.get(`/api/v1/prontuario/rascunho?pacienteId=${pacienteId}`);
  if (resposta.status() === 204) return null;
  expect(resposta.status()).toBe(200);
  return (await resposta.json()).texto;
}

export async function abrirEditor(page: Page, pacienteId: string) {
  await page.goto(`/pacientes/${pacienteId}/prontuario`);
  await page.getByRole("button", { name: "Nova evolução" }).click();
  return page.getByLabel("Texto da evolução");
}

export async function reautenticar(page: Page): Promise<void> {
  const modal = page.getByRole("dialog", { name: "Sua sessão expirou" });
  await modal.getByLabel("E-mail").fill(CREDENCIAL.email);
  await modal.getByLabel("Senha").fill(CREDENCIAL.senha);
  await modal.getByRole("button", { name: "Entrar e continuar" }).click();
  await expect(modal).toBeHidden();
}

/** Para o estado que a API não deixa produzir: valor ilegível, sessão antiga. */
export function sql(comando: string) {
  execFileSync("npx", ["prisma", "db", "execute", "--stdin", "--url", process.env.E2E_DATABASE_URL!], {
    cwd: join(__dirname, "../../api"),
    input: comando,
    stdio: ["pipe", "ignore", "inherit"],
  });
}

/** A tela de bloqueio. */
export const tela = (page: Page) => page.getByRole("heading", { name: "Tela bloqueada" });
export const bloquear = (page: Page) => page.getByRole("button", { name: "Bloquear agora" }).click();

export async function desbloquear(page: Page) {
  await page.getByLabel("Senha").fill(CREDENCIAL.senha);
  await page.getByRole("button", { name: "Desbloquear" }).click();
  await expect(tela(page)).toHaveCount(0);
}

export async function registradoNoServidor(page: Page) {
  await expect.poll(async () => (await page.request.get("/api/v1/pacientes")).status()).toBe(423);
}
