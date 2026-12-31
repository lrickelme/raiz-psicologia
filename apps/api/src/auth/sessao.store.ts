import { createHash, randomBytes } from "node:crypto";
import { Injectable } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { SESSAO_SEM_ACESSO_MS, SESSAO_VALIDADE_MS } from "./auth.constantes";

export type SessaoComUsuario = Prisma.SessaoGetPayload<{
  include: { usuario: true };
}>;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

@Injectable()
export class SessaoStore {
  constructor(private readonly prisma: PrismaService) {}

  /** Cria a sessão e devolve o token em claro, que vai só para o cookie. */
  async criar(usuarioId: string): Promise<string> {
    const token = randomBytes(32).toString("base64url");
    await this.prisma.sessao.create({
      data: { usuarioId, tokenHash: hashToken(token), expiraEm: new Date(Date.now() + SESSAO_VALIDADE_MS) },
    });
    return token;
  }

  /**
   * Devolve a sessão, ou `null` se o token é desconhecido ou expirou — nesse
   * caso o registro é removido, como pede a spec. Registra o acesso, ou
   * bloqueia a sessão se o anterior foi há mais de 8 horas. Quem chama decide o
   * que uma sessão bloqueada pode fazer.
   */
  async validar(token: string): Promise<SessaoComUsuario | null> {
    const sessao = await this.prisma.sessao.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { usuario: true },
    });
    if (!sessao) return null;

    if (sessao.expiraEm <= new Date()) {
      await this.prisma.sessao.deleteMany({ where: { id: sessao.id } });
      return null;
    }

    if (sessao.bloqueadaEm) return sessao;

    const agora = new Date();
    const semAcesso = agora.getTime() - sessao.ultimoAcessoEm.getTime() > SESSAO_SEM_ACESSO_MS;
    return this.prisma.sessao.update({
      where: { id: sessao.id },
      data: semAcesso ? { bloqueadaEm: agora } : { ultimoAcessoEm: agora },
      include: { usuario: true },
    });
  }

  async bloquear(id: string): Promise<void> {
    await this.prisma.sessao.updateMany({
      where: { id, bloqueadaEm: null },
      data: { bloqueadaEm: new Date() },
    });
  }

  async desbloquear(id: string): Promise<void> {
    await this.prisma.sessao.updateMany({
      where: { id },
      data: { bloqueadaEm: null, ultimoAcessoEm: new Date() },
    });
  }

  async destruir(token: string): Promise<void> {
    await this.prisma.sessao.deleteMany({
      where: { tokenHash: hashToken(token) },
    });
  }

  async limparExpiradas(): Promise<void> {
    await this.prisma.sessao.deleteMany({
      where: { expiraEm: { lte: new Date() } },
    });
  }
}
