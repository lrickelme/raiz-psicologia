import { Injectable } from "@nestjs/common";
import type { Lembrete } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class LembreteRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Do mais recente para o mais antigo. */
  listar(): Promise<Lembrete[]> {
    return this.prisma.lembrete.findMany({ orderBy: [{ criadoEm: "desc" }, { id: "desc" }] });
  }

  obter(id: string): Promise<Lembrete | null> {
    return this.prisma.lembrete.findUnique({ where: { id } });
  }

  criar(texto: string): Promise<Lembrete> {
    return this.prisma.lembrete.create({ data: { texto } });
  }

  async alterarTexto(id: string, texto: string): Promise<void> {
    await this.prisma.lembrete.updateMany({ where: { id }, data: { texto } });
  }

  /** Fixar de novo não renova a data: só alcança o que não está fixado. */
  async fixar(id: string): Promise<void> {
    await this.prisma.lembrete.updateMany({
      where: { id, fixadoEm: null },
      data: { fixadoEm: new Date() },
    });
  }

  async desafixar(id: string): Promise<void> {
    await this.prisma.lembrete.updateMany({
      where: { id, fixadoEm: { not: null } },
      data: { fixadoEm: null },
    });
  }

  /** `false` se não havia o que excluir. */
  async excluir(id: string): Promise<boolean> {
    const { count } = await this.prisma.lembrete.deleteMany({ where: { id } });
    return count > 0;
  }
}
