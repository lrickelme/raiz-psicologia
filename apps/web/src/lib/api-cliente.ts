import { acompanharBloqueio } from "@/lib/bloqueio";

export type CampoInvalido = { caminho: string; mensagem: string };

/** Erro da API em RFC 7807, com os campos inválidos quando é um 422. */
export class ErroApi extends Error {
  constructor(
    readonly status: number,
    mensagem: string,
    readonly campos: CampoInvalido[] = [],
    readonly corpo: Record<string, unknown> = {},
  ) {
    super(mensagem);
  }
}

export const SEM_CONEXAO = "Sem conexão com a internet. Tente de novo quando ela voltar.";
export const FALHA_DO_SERVIDOR = "O servidor falhou ao responder. Tente de novo em instantes.";

type OpcoesChamada = Omit<RequestInit, "body"> & {
  corpo?: unknown;
  /**
   * `false` devolve o 401 como `ErroApi` em vez de ir ao login. Só para o
   * editor do prontuário, que precisa continuar montado para não perder o
   * texto ainda não salvo (design.md, "401 no editor").
   */
  redirecionarEm401?: boolean;
};

/**
 * Chamada à API pelo BFF, a partir do navegador. Sessão vencida leva ao login
 * com navegação completa, para não sobrar estado em memória; sessão bloqueada,
 * à tela de bloqueio.
 */
export async function chamarApi<T>(
  caminho: string,
  { corpo, redirecionarEm401 = true, ...init }: OpcoesChamada = {},
): Promise<T> {
  let resposta: Response;
  try {
    resposta = await fetch(`/api/v1${caminho}`, {
      ...init,
      headers: corpo === undefined ? init.headers : { "Content-Type": "application/json" },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
  } catch {
    throw new ErroApi(0, SEM_CONEXAO);
  }

  if (resposta.status === 401 && redirecionarEm401) {
    const de = `${window.location.pathname}${window.location.search}`;
    window.location.replace(`/login?de=${encodeURIComponent(de)}`);
  }
  if (resposta.status === 423) acompanharBloqueio();
  if (resposta.status === 204) return undefined as T;

  const dados = await resposta.json().catch(() => ({}));
  if (!resposta.ok) {
    throw new ErroApi(resposta.status, dados.detail ?? FALHA_DO_SERVIDOR, dados.campos, dados);
  }
  return dados as T;
}
