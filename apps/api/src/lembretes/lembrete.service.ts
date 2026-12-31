import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import type { Lembrete as LembreteDoBanco } from "@prisma/client";
import { ehIlegivel, type Lembrete, type LembreteDados } from "@raiz/shared";
import { LembreteRepository } from "./lembrete.repository";

function lembreteParaApi(lembrete: LembreteDoBanco): Lembrete {
  return {
    id: lembrete.id,
    texto: lembrete.texto,
    fixadoEm: lembrete.fixadoEm?.toISOString() ?? null,
    criadoEm: lembrete.criadoEm.toISOString(),
    atualizadoEm: lembrete.atualizadoEm.toISOString(),
  };
}

const naoEncontrado = () =>
  new NotFoundException({
    error: "Lembrete não encontrado",
    message: "Este lembrete não existe mais",
  });

@Injectable()
export class LembreteService {
  constructor(private readonly repositorio: LembreteRepository) {}

  /**
   * Fixados primeiro; dentro de cada parte vale a ordem de criação do
   * repositório. `fixadoEm` separa as partes, mas não ordena (design.md da 05).
   */
  async listar(): Promise<Lembrete[]> {
    const lembretes = (await this.repositorio.listar()).map(lembreteParaApi);
    return [...lembretes.filter((l) => l.fixadoEm), ...lembretes.filter((l) => !l.fixadoEm)];
  }

  async criar({ texto }: LembreteDados): Promise<Lembrete> {
    return lembreteParaApi(await this.repositorio.criar(texto));
  }

  /** Lembrete ilegível só pode ser excluído: editar apagaria um dado talvez recuperável. */
  async alterar(id: string, { texto }: LembreteDados): Promise<Lembrete> {
    if (ehIlegivel((await this.existente(id)).texto)) {
      throw new ConflictException({
        error: "Lembrete ilegível",
        message: "Este lembrete não pode ser lido e, por isso, não pode ser editado",
      });
    }
    await this.repositorio.alterarTexto(id, texto);
    return this.existente(id);
  }

  async fixar(id: string): Promise<Lembrete> {
    await this.repositorio.fixar(id);
    return this.existente(id);
  }

  async desafixar(id: string): Promise<Lembrete> {
    await this.repositorio.desafixar(id);
    return this.existente(id);
  }

  async excluir(id: string): Promise<void> {
    if (!(await this.repositorio.excluir(id))) throw naoEncontrado();
  }

  private async existente(id: string): Promise<Lembrete> {
    const lembrete = await this.repositorio.obter(id);
    if (!lembrete) throw naoEncontrado();
    return lembreteParaApi(lembrete);
  }
}
