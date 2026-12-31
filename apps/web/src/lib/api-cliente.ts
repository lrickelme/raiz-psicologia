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
 * Requisição à API pelo BFF, a partir do navegador. Sessão vencida leva ao login
 * com navegação completa, para não sobrar estado em memória; sessão bloqueada,
 * à tela de bloqueio.
 */
async function requisitar(
  caminho: string,
  { corpo, redirecionarEm401 = true, ...init }: OpcoesChamada = {},
): Promise<Response> {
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
  if (!resposta.ok) {
    const dados = await resposta.json().catch(() => ({}));
    throw new ErroApi(resposta.status, dados.detail ?? FALHA_DO_SERVIDOR, dados.campos, dados);
  }
  return resposta;
}

export async function chamarApi<T>(caminho: string, opcoes?: OpcoesChamada): Promise<T> {
  const resposta = await requisitar(caminho, opcoes);
  if (resposta.status === 204) return undefined as T;
  return resposta.json().catch(() => ({}));
}

/** Arquivo em memória, com o nome dado pela API. */
export async function baixarArquivo(caminho: string): Promise<File> {
  const resposta = await requisitar(caminho);
  const nome = /filename="([^"]+)"/.exec(resposta.headers.get("content-disposition") ?? "")?.[1];
  const conteudo = await resposta.blob().catch(() => {
    throw new ErroApi(0, SEM_CONEXAO);
  });
  return new File([conteudo], nome ?? "arquivo", { type: conteudo.type });
}
