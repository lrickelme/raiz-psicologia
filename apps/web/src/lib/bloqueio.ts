import { COOKIE_BLOQUEIO_PENDENTE } from "@raiz/shared";

/**
 * Bloqueio do aplicativo (spec auth, "Tela de bloqueio"). O estado vive em
 * memória, fora do React, porque quem o dispara está em lugares diferentes:
 * inatividade, botão, outra aba ou um 423 da API.
 */

/** Tempo dado aos editores para o rascunho chegar ao servidor antes do bloqueio. */
const ESPERA_RASCUNHO_MS = 3000;
const ESPERA_REGISTRO_MS = 10_000;
const UMA_SEMANA_S = 7 * 24 * 60 * 60;

type AntesDeBloquear = () => Promise<unknown>;
type Aviso = "bloqueada" | "desbloqueada" | "interacao";

let bloqueada = false;
const assinantes = new Set<() => void>();
const editores = new Set<AntesDeBloquear>();
const abas = typeof window === "undefined" ? null : new BroadcastChannel("raiz-bloqueio");

export const estaBloqueada = () => bloqueada;

export function assinarBloqueio(aoMudar: () => void): () => void {
  assinantes.add(aoMudar);
  return () => assinantes.delete(aoMudar);
}

/**
 * Registra um editor com texto. A função guarda o texto em memória na hora e
 * devolve a promessa do salvamento: logo depois o editor é desmontado.
 */
export function antesDeBloquear(editor: AntesDeBloquear): () => void {
  editores.add(editor);
  return () => editores.delete(editor);
}

function mudar(valor: boolean) {
  bloqueada = valor;
  assinantes.forEach((aoMudar) => aoMudar());
}

/**
 * O que fica no documento fora da árvore do React: os `<script>` com os dados
 * com que o servidor montou a tela, e o texto que o recharts mede, em um
 * elemento próprio no fim do `body`.
 */
function apagarDadosDoHtml() {
  document.querySelectorAll("script:not([src])").forEach((script) => {
    if (script.textContent?.includes("__next_f")) script.remove();
  });
  document.getElementById("recharts_measurement_span")?.remove();
}

function pendencia(existe: boolean) {
  document.cookie = `${COOKIE_BLOQUEIO_PENDENTE}=1; path=/; samesite=strict; max-age=${existe ? UMA_SEMANA_S : 0}`;
}

const haPendencia = () => document.cookie.includes(`${COOKIE_BLOQUEIO_PENDENTE}=1`);

/**
 * Registra o bloqueio no servidor. Sem rede, a pendência fica em cookie: se a
 * página for recarregada, o proxy o registra antes de entregar qualquer tela.
 */
export function registrarPendente(): Promise<void> {
  if (!haPendencia()) return Promise.resolve();
  return (registro ??= registrar().finally(() => (registro = null)));
}

let registro: Promise<void> | null = null;

async function registrar(): Promise<void> {
  try {
    const resposta = await fetch("/api/v1/auth/bloquear", { method: "POST", signal: AbortSignal.timeout(ESPERA_REGISTRO_MS) });
    // 401: a sessão já não existe, e não há o que bloquear.
    if (resposta.ok || resposta.status === 401) pendencia(false);
  } catch {
    // a tela de bloqueio tenta de novo
  }
}

function esconder(): Promise<unknown> {
  const salvamentos = [...editores].map((editor) => editor());
  mudar(true);
  apagarDadosDoHtml();
  return Promise.allSettled(salvamentos);
}

/** Bloqueia agora: esconde a tela na hora e avisa o servidor e as outras abas. */
export async function bloquear(): Promise<void> {
  if (bloqueada) return;
  pendencia(true);
  const salvamentos = esconder();
  avisarAbas("bloqueada");
  await Promise.race([salvamentos, new Promise((r) => setTimeout(r, ESPERA_RASCUNHO_MS))]);
  await registrarPendente();
}

/** O servidor já bloqueou, ou outra aba está bloqueando: aqui só se esconde a tela. */
export function acompanharBloqueio(): void {
  if (!bloqueada) void esconder();
}

export function desbloqueada(): void {
  pendencia(false);
  mudar(false);
}

export const esquecerPendencia = () => pendencia(false);

export function avisarAbas(aviso: Aviso): void {
  abas?.postMessage(aviso);
}

export function ouvirAbas(aoAvisar: (aviso: Aviso) => void): () => void {
  const ouvir = (evento: MessageEvent<Aviso>) => aoAvisar(evento.data);
  abas?.addEventListener("message", ouvir);
  return () => abas?.removeEventListener("message", ouvir);
}
