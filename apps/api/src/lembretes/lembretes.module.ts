import { Module } from "@nestjs/common";
import { LembreteController } from "./lembrete.controller";
import { LembreteRepository } from "./lembrete.repository";
import { LembreteService } from "./lembrete.service";

@Module({
  controllers: [LembreteController],
  providers: [LembreteService, LembreteRepository],
})
export class LembretesModule {}
