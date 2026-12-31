import { Logger } from "@nestjs/common";
import type { AoFalhar } from "./extensao";

const IDS_NO_LOG = 20;

const log = new Logger("Criptografia");

/**
 * Uma linha por consulta e campo, e não por registro: com o banco todo
 * ilegível, cada tela geraria milhares. Só ids — nem o valor cifrado entra.
 */
export const registrarIlegiveis: AoFalhar = (falhas) => {
  const porCampo = new Map<string, string[]>();
  for (const { modelo, campo, registro } of falhas) {
    const chave = `${modelo}.${campo}`;
    const id = typeof registro.id === "string" ? registro.id : "sem id na consulta";
    porCampo.set(chave, [...(porCampo.get(chave) ?? []), id]);
  }
  for (const [campo, ids] of porCampo) {
    const omitidos = ids.length - IDS_NO_LOG;
    log.error(
      `${campo} ilegível em ${ids.length} registro(s): ${ids.slice(0, IDS_NO_LOG).join(", ")}` +
        (omitidos > 0 ? ` e mais ${omitidos}` : ""),
    );
  }
};
