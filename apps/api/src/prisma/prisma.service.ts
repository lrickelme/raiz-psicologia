import {
  INestApplication,
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common";
import { PrismaClient } from "@prisma/client";
import { CAMPOS_CRIPTOGRAFADOS } from "../comum/criptografia/campos";
import { carregarChave } from "../comum/criptografia/cifra";
import { conferirChave } from "../comum/criptografia/conferir-chave";
import { criptografiaDeColuna } from "../comum/criptografia/extensao";
import { registrarIlegiveis } from "../comum/criptografia/ilegiveis";
import { auditarLeituraDeEvolucao } from "../comum/criptografia/leitura-auditada";

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor() {
    super();
    // Extensão só de `query` não altera os tipos do cliente, então o objeto
    // estendido pode ocupar o lugar da instância sem mudar quem injeta
    // PrismaService. `carregarChave` lança sem a chave: a API não sobe.
    // `this`, ainda sem a extensão, é quem grava a auditoria de leitura.
    return this.$extends(
      criptografiaDeColuna(
        CAMPOS_CRIPTOGRAFADOS,
        carregarChave(),
        auditarLeituraDeEvolucao(this),
        registrarIlegiveis,
      ),
    ) as this;
  }

  async onModuleInit() {
    await this.$connect();
    await conferirChave(this, carregarChave());
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }

  async enableShutdownHooks(app: INestApplication) {
    process.on("beforeExit", () => {
      void app.close();
    });
  }
}
