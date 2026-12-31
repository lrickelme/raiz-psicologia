-- CreateTable
CREATE TABLE "lembrete" (
    "id" UUID NOT NULL,
    "texto" TEXT NOT NULL,
    "fixado_em" TIMESTAMPTZ,
    "criado_em" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "lembrete_pkey" PRIMARY KEY ("id")
);
