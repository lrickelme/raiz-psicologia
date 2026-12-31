import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { FastifyReply } from "fastify";
import { COOKIE_SESSAO, OPCOES_COOKIE } from "./auth.constantes";
import { PERMITE_BLOQUEADA } from "./permite-bloqueada.decorator";
import { PUBLICO } from "./publico.decorator";
import type { RequisicaoAutenticada } from "./requisicao-autenticada";
import { SessaoStore } from "./sessao.store";

const NAO_AUTENTICADO = {
  error: "Não autenticado",
  message: "Faça login para continuar",
};

const BLOQUEADA = {
  error: "Sessão bloqueada",
  message: "Digite a senha para continuar",
};

/**
 * Guard global: toda rota exige sessão válida, salvo as marcadas com
 * `@Publico()`. Sem cookie, responde 401 antes de tocar o banco. Sessão
 * bloqueada recebe 423, e não 401, que leva ao login.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessoes: SessaoStore,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const publico = this.reflector.getAllAndOverride<boolean>(PUBLICO, [
      contexto.getHandler(),
      contexto.getClass(),
    ]);
    if (publico) return true;

    const http = contexto.switchToHttp();
    const request = http.getRequest<RequisicaoAutenticada>();
    const token = request.cookies[COOKIE_SESSAO];
    if (!token) throw new UnauthorizedException(NAO_AUTENTICADO);

    const reply = http.getResponse<FastifyReply>();
    const sessao = await this.sessoes.validar(token);
    if (!sessao) {
      reply.clearCookie(COOKIE_SESSAO, OPCOES_COOKIE);
      throw new UnauthorizedException(NAO_AUTENTICADO);
    }

    if (sessao.bloqueadaEm) {
      const permite = this.reflector.get<boolean>(PERMITE_BLOQUEADA, contexto.getHandler());
      if (!permite) throw new HttpException(BLOQUEADA, HttpStatus.LOCKED);
    }

    request.sessao = sessao;
    return true;
  }
}
