import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import {
  desbloqueioSchema,
  loginSchema,
  type DesbloqueioInput,
  type LoginInput,
  type SessaoCorrente,
} from "@raiz/shared";
import type { FastifyReply, FastifyRequest } from "fastify";
import { AuditoriaService } from "../auditoria/auditoria.service";
import { EventoAuditoria } from "../auditoria/eventos";
import { ZodValidationPipe } from "../comum/zod-validation.pipe";
import { COOKIE_SESSAO, OPCOES_COOKIE, SESSAO_VALIDADE_MS } from "./auth.constantes";
import { AuthService } from "./auth.service";
import { LoginRateLimitGuard } from "./login-rate-limit.guard";
import { PermiteBloqueada } from "./permite-bloqueada.decorator";
import { Publico } from "./publico.decorator";
import { SessaoDaRequisicao } from "./requisicao-autenticada";
import { SessaoStore, type SessaoComUsuario } from "./sessao.store";

@Controller("auth")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessoes: SessaoStore,
    private readonly auditoria: AuditoriaService,
  ) {}

  @Publico()
  @UseGuards(LoginRateLimitGuard)
  @Post("login")
  @HttpCode(204)
  async login(
    @Body(new ZodValidationPipe(loginSchema)) dados: LoginInput,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<void> {
    const token = await this.auth.login(dados, request.ip);
    // Dura o mesmo que a sessão: o aplicativo instalado perde cookie sem prazo ao fechar.
    reply.setCookie(COOKIE_SESSAO, token, { ...OPCOES_COOKIE, maxAge: SESSAO_VALIDADE_MS / 1000 });
  }

  @PermiteBloqueada()
  @Post("bloquear")
  @HttpCode(204)
  async bloquear(@SessaoDaRequisicao() sessao: SessaoComUsuario): Promise<void> {
    await this.sessoes.bloquear(sessao.id);
  }

  @PermiteBloqueada()
  @UseGuards(LoginRateLimitGuard)
  @Post("desbloquear")
  @HttpCode(204)
  async desbloquear(
    @Body(new ZodValidationPipe(desbloqueioSchema)) { senha }: DesbloqueioInput,
    @Req() request: FastifyRequest,
    @SessaoDaRequisicao() sessao: SessaoComUsuario,
  ): Promise<void> {
    await this.auth.desbloquear(sessao, senha, request.ip);
  }

  @PermiteBloqueada()
  @Post("logout")
  @HttpCode(204)
  async logout(
    @Req() request: FastifyRequest,
    @SessaoDaRequisicao() sessao: SessaoComUsuario,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<void> {
    const token = request.cookies[COOKIE_SESSAO];
    if (token) await this.sessoes.destruir(token);
    await this.auditoria.registrar({
      tipoEvento: EventoAuditoria.LOGOUT,
      ip: request.ip,
      recursoTipo: "USUARIO",
      recursoId: sessao.usuario.id,
    });
    reply.clearCookie(COOKIE_SESSAO, OPCOES_COOKIE);
  }

  @PermiteBloqueada()
  @Get("sessao")
  sessao(@SessaoDaRequisicao() sessao: SessaoComUsuario): SessaoCorrente {
    const { id, nome, email } = sessao.usuario;
    return {
      usuario: { id, nome, email },
      expiraEm: sessao.expiraEm.toISOString(),
      bloqueada: sessao.bloqueadaEm !== null,
    };
  }
}
