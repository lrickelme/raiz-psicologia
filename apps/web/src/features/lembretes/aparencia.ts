/**
 * Papel do post-it: decoração, sem significado (design.md da 05, "Cor do
 * post-it é decoração"). Pares de tokens do `@theme`, com classes por inteiro
 * para o Tailwind encontrá-las.
 */
const PAPEIS = [
  "bg-raiz-ambar-suave text-raiz-ambar-escuro -rotate-1",
  "bg-raiz-musgo-suave text-raiz-musgo-escuro rotate-1",
  "bg-raiz-vinho-suave text-raiz-vinho -rotate-[0.6deg]",
  "bg-raiz-bege text-raiz-marrom rotate-[0.8deg]",
] as const;

/** Sai do fim do id, que no UUID v7 é aleatório: fixar ou criar outro não muda o papel. */
export function papelDoLembrete(id: string): string {
  return PAPEIS[parseInt(id.slice(-4), 16) % PAPEIS.length];
}
