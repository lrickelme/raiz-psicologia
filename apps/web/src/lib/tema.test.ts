import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { COR_FUNDO, COR_TEMA, CORTE_AMPLA } from "./tema";

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
const token = (nome: string) => css.match(new RegExp(`${nome}:\\s*([^;]+);`))?.[1];

it("acompanha os tokens do globals.css", () => {
  expect(token("--breakpoint-ampla")).toBe(CORTE_AMPLA);
  expect(token("--color-raiz-marrom")).toBe(COR_TEMA);
  expect(token("--color-raiz-areia")).toBe(COR_FUNDO);
});
