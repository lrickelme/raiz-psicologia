import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post } from "@nestjs/common";
import { lembreteEntradaSchema, type Lembrete, type LembreteDados } from "@raiz/shared";
import { ZodValidationPipe } from "../comum/zod-validation.pipe";
import { LembreteService } from "./lembrete.service";

/**
 * Sem `@Auditado`, embora o texto seja cifrado: as duas proteções resolvem
 * problemas diferentes (design.md da 05, "Criptografar sem auditar").
 */
@Controller("lembretes")
export class LembreteController {
  constructor(private readonly lembretes: LembreteService) {}

  @Get()
  listar(): Promise<Lembrete[]> {
    return this.lembretes.listar();
  }

  @Post()
  criar(@Body(new ZodValidationPipe(lembreteEntradaSchema)) dados: LembreteDados): Promise<Lembrete> {
    return this.lembretes.criar(dados);
  }

  @Patch(":id")
  alterar(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(lembreteEntradaSchema)) dados: LembreteDados,
  ): Promise<Lembrete> {
    return this.lembretes.alterar(id, dados);
  }

  @Delete(":id")
  @HttpCode(204)
  excluir(@Param("id", ParseUUIDPipe) id: string): Promise<void> {
    return this.lembretes.excluir(id);
  }

  @Post(":id/fixar")
  @HttpCode(200)
  fixar(@Param("id", ParseUUIDPipe) id: string): Promise<Lembrete> {
    return this.lembretes.fixar(id);
  }

  @Post(":id/desafixar")
  @HttpCode(200)
  desafixar(@Param("id", ParseUUIDPipe) id: string): Promise<Lembrete> {
    return this.lembretes.desafixar(id);
  }
}
