import { SetMetadata } from "@nestjs/common";

export const PERMITE_BLOQUEADA = "permite-bloqueada";

/**
 * Rota que responde mesmo com a sessão bloqueada: só as que a tela de bloqueio
 * usa. As demais recebem 423 do AuthGuard.
 */
export const PermiteBloqueada = () => SetMetadata(PERMITE_BLOQUEADA, true);
