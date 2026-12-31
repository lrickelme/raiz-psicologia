-- As sessões abertas têm `expira_em` calculado pela regra antiga (30 minutos
-- renovados a cada requisição): são encerradas, e o próximo acesso pede login.
DELETE FROM "sessao";

-- AlterTable
ALTER TABLE "sessao" ADD COLUMN     "bloqueada_em" TIMESTAMPTZ,
ADD COLUMN     "ultimo_acesso_em" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;
