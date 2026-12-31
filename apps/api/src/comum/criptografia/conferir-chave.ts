import { Prisma, type PrismaClient } from "@prisma/client";
import { CAMPOS_CRIPTOGRAFADOS } from "./campos";
import { decifrar, VARIAVEL_CHAVE } from "./cifra";

const AMOSTRA_POR_CAMPO = 5;
/** Abaixo disso não dá para distinguir chave errada de linha corrompida. */
const MINIMO_PARA_CONCLUIR = 5;

function abre(valor: string, chave: Buffer, contexto: string): boolean {
  try {
    decifrar(valor, chave, contexto);
    return true;
  } catch {
    return false;
  }
}

/**
 * Lança se a chave não abre nada do que há no banco. A leitura tolera campo
 * ilegível; sem isto, a API subiria com a chave errada e passaria a gravar
 * com ela. Consulta crua, porque a extensão esconderia a falha.
 */
export async function conferirChave(
  cliente: Pick<PrismaClient, "$queryRaw">,
  chave: Buffer,
): Promise<void> {
  let lidos = 0;
  for (const modelo of Prisma.dmmf.datamodel.models) {
    for (const nome of CAMPOS_CRIPTOGRAFADOS[modelo.name as Prisma.ModelName] ?? []) {
      const campo = modelo.fields.find((f) => f.name === nome)!;
      const coluna = Prisma.raw(`"${campo.dbName ?? campo.name}"`);
      const tabela = Prisma.raw(`"${modelo.dbName ?? modelo.name}"`);
      const linhas = await cliente.$queryRaw<{ valor: string }[]>`
        SELECT ${coluna} AS valor FROM ${tabela}
         WHERE ${coluna} IS NOT NULL ORDER BY id DESC LIMIT ${AMOSTRA_POR_CAMPO}`;
      if (linhas.some(({ valor }) => abre(valor, chave, `${modelo.name}.${nome}`))) return;
      lidos += linhas.length;
    }
  }
  if (lidos >= MINIMO_PARA_CONCLUIR) {
    throw new Error(
      `${VARIAVEL_CHAVE} não decifra nenhum dos ${lidos} valores conferidos no banco. ` +
        "Use a chave com que os dados foram gravados.",
    );
  }
}
