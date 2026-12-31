import "reflect-metadata";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  PostgreSqlContainer,
  type StartedPostgreSqlContainer,
} from "@testcontainers/postgresql";
import type { NestFastifyApplication } from "@nestjs/platform-fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { criarApp } from "../app.factory";
import { PrismaService } from "../prisma/prisma.service";
import {
  COOKIE_SESSAO,
  LOGIN_MAX_FALHAS,
  SESSAO_SEM_ACESSO_MS,
  SESSAO_VALIDADE_MS,
} from "./auth.constantes";
import { gerarHashSenha } from "./senha";
import { IMAGEM_POSTGRES } from "../teste/imagem-postgres";

const EMAIL = "profissional@exemplo.com";
const SENHA = "senha-correta-da-profissional";

/** Postgres real (Testcontainers) com as migrations aplicadas, como em produção. */
describe("autenticação (integração)", () => {
  let banco: StartedPostgreSqlContainer;
  let app: NestFastifyApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    banco = await new PostgreSqlContainer(IMAGEM_POSTGRES).start();
    process.env.DATABASE_URL = banco.getConnectionUri();
    execFileSync("npx", ["prisma", "migrate", "deploy"], {
      env: process.env,
      stdio: "ignore",
    });

    app = await criarApp();
    await app.init();
    await app.getHttpAdapter().getInstance().ready();

    prisma = app.get(PrismaService);
    await prisma.usuario.create({
      data: { email: EMAIL, nome: "Profissional", senhaHash: await gerarHashSenha(SENHA) },
    });
  }, 180_000);

  afterAll(async () => {
    await app?.close();
    await banco?.stop();
  });

  /** Cada teste usa o próprio IP, para o rate limit de um não vazar no outro. */
  function login(ip: string, email: string, senha: string) {
    return app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      headers: { "x-forwarded-for": ip },
      payload: { email, senha },
    });
  }

  function consultarSessao(token: string) {
    return app.inject({
      method: "GET",
      url: "/api/v1/auth/sessao",
      cookies: { [COOKIE_SESSAO]: token },
    });
  }

  it("login válido: 204, cookie protegido com a duração da sessão, contada do login", async () => {
    const resposta = await login("198.51.100.1", EMAIL, SENHA);

    expect(resposta.statusCode).toBe(204);
    const cookie = resposta.cookies.find((c) => c.name === COOKIE_SESSAO);
    expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: "Strict", path: "/" });
    expect(cookie!.maxAge).toBe(SESSAO_VALIDADE_MS / 1000);

    const sessao = await consultarSessao(cookie!.value);
    expect(sessao.statusCode).toBe(200);

    const { usuario, expiraEm, bloqueada } = sessao.json();
    expect(usuario).toMatchObject({ email: EMAIL, nome: "Profissional" });
    expect(bloqueada).toBe(false);
    expect(Math.abs(Date.parse(expiraEm) - Date.now() - SESSAO_VALIDADE_MS)).toBeLessThan(60_000);
    // O uso não estende o prazo.
    expect((await consultarSessao(cookie!.value)).json().expiraEm).toBe(expiraEm);
  });

  it("senha errada: 401 com o mesmo corpo de e-mail desconhecido", async () => {
    const senhaErrada = await login("198.51.100.2", EMAIL, "senha-errada");
    const desconhecido = await login("198.51.100.2", "ninguem@exemplo.com", "senha-errada");

    expect(senhaErrada.statusCode).toBe(401);
    expect(senhaErrada.headers["content-type"]).toContain("application/problem+json");
    expect(senhaErrada.cookies).toHaveLength(0);
    expect(desconhecido.statusCode).toBe(401);
    expect(desconhecido.json()).toEqual(senhaErrada.json());
  });

  it("sessão expirada: 401, registro removido e cookie apagado", async () => {
    const entrada = await login("198.51.100.3", EMAIL, SENHA);
    const token = entrada.cookies.find((c) => c.name === COOKIE_SESSAO)!.value;
    const daSessao = { tokenHash: createHash("sha256").update(token).digest("hex") };
    await prisma.sessao.update({
      where: daSessao,
      data: { expiraEm: new Date(Date.now() - 1000) },
    });

    const resposta = await consultarSessao(token);

    expect(resposta.statusCode).toBe(401);
    expect(resposta.headers["content-type"]).toContain("application/problem+json");
    expect(await prisma.sessao.count({ where: daSessao })).toBe(0);
    expect(resposta.headers["set-cookie"]).toMatch(new RegExp(`^${COOKIE_SESSAO}=;`));
  });

  it("sem cookie: 401 antes de consultar sessão", async () => {
    const resposta = await app.inject({ method: "GET", url: "/api/v1/auth/sessao" });
    expect(resposta.statusCode).toBe(401);
  });

  it("sexta tentativa em cinco minutos: 429 sem avaliar a senha", async () => {
    const ip = "198.51.100.4";
    for (let i = 0; i < LOGIN_MAX_FALHAS; i++) {
      expect((await login(ip, EMAIL, "senha-errada")).statusCode).toBe(401);
    }

    // A senha certa prova que a recusa vem antes da verificação.
    const resposta = await login(ip, EMAIL, SENHA);

    expect(resposta.statusCode).toBe(429);
    expect(Number(resposta.headers["retry-after"])).toBeGreaterThan(0);
    expect(resposta.cookies).toHaveLength(0);
  });

  describe("bloqueio", () => {
    async function entrar(ip: string) {
      const token = (await login(ip, EMAIL, SENHA)).cookies.find((c) => c.name === COOKIE_SESSAO)!.value;
      const chamar = (method: "GET" | "POST", url: string, payload?: object) =>
        app.inject({
          method,
          url: `/api/v1${url}`,
          headers: { "x-forwarded-for": ip },
          cookies: { [COOKIE_SESSAO]: token },
          payload,
        });
      const where = { tokenHash: createHash("sha256").update(token).digest("hex") };
      return { chamar, where };
    }

    it("sessão bloqueada recebe 423 sem dados, e só estado, desbloquear e sair respondem", async () => {
      const { chamar, where } = await entrar("198.51.100.10");
      expect((await chamar("POST", "/auth/bloquear")).statusCode).toBe(204);

      for (const [metodo, rota] of [
        ["GET", "/pacientes"],
        ["GET", "/atendimentos?de=2026-01-01&ate=2026-01-31"],
        ["GET", "/lembretes"],
        ["POST", "/lembretes"],
      ] as const) {
        const resposta = await chamar(metodo, rota);
        expect(resposta.statusCode, rota).toBe(423);
        expect(resposta.headers["content-type"]).toContain("application/problem+json");
        expect(resposta.cookies).toHaveLength(0);
      }
      expect((await chamar("GET", "/auth/sessao")).json().bloqueada).toBe(true);

      expect((await chamar("POST", "/auth/desbloquear", { senha: SENHA })).statusCode).toBe(204);
      expect((await chamar("GET", "/pacientes")).statusCode).toBe(200);

      await chamar("POST", "/auth/bloquear");
      expect((await chamar("POST", "/auth/logout")).statusCode).toBe(204);
      expect(await prisma.sessao.count({ where })).toBe(0);
    });

    it("senha errada mantém o bloqueio, vai para a trilha e conta para o limite", async () => {
      const ip = "198.51.100.11";
      const { chamar } = await entrar(ip);
      await chamar("POST", "/auth/bloquear");
      for (let i = 0; i < LOGIN_MAX_FALHAS; i++) {
        expect((await chamar("POST", "/auth/desbloquear", { senha: "errada" })).statusCode).toBe(403);
      }
      expect(await prisma.auditoria.count({ where: { tipoEvento: "LOGIN_FALHA", ip } })).toBe(LOGIN_MAX_FALHAS);
      expect((await chamar("POST", "/auth/desbloquear", { senha: SENHA })).statusCode).toBe(429);
      expect((await login(ip, EMAIL, SENHA)).statusCode).toBe(429);
      expect((await chamar("GET", "/pacientes")).statusCode).toBe(423);
    });

    it("sem requisição por mais de 8 horas, bloqueia; por 2 horas, não", async () => {
      const { chamar, where } = await entrar("198.51.100.12");
      const recuar = (ms: number) =>
        prisma.sessao.update({ where, data: { ultimoAcessoEm: new Date(Date.now() - ms) } });

      await recuar(2 * 60 * 60 * 1000);
      expect((await chamar("GET", "/pacientes")).statusCode).toBe(200);
      const { ultimoAcessoEm } = await prisma.sessao.findUniqueOrThrow({ where });
      expect(Date.now() - ultimoAcessoEm.getTime()).toBeLessThan(60_000);

      await recuar(SESSAO_SEM_ACESSO_MS + 1000);
      expect((await chamar("GET", "/pacientes")).statusCode).toBe(423);
      expect((await chamar("POST", "/auth/desbloquear", { senha: SENHA })).statusCode).toBe(204);
      expect((await chamar("GET", "/pacientes")).statusCode).toBe(200);
    });

    it("limite de 7 dias vale também para sessão bloqueada", async () => {
      const { chamar, where } = await entrar("198.51.100.13");
      await chamar("POST", "/auth/bloquear");
      await prisma.sessao.update({ where, data: { expiraEm: new Date(Date.now() - 1000) } });
      expect((await chamar("POST", "/auth/desbloquear", { senha: SENHA })).statusCode).toBe(401);
      expect(await prisma.sessao.count({ where })).toBe(0);
    });
  });
});
