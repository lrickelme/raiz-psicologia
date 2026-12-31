import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { fimDoMes, hojeLocal, inicioDoMes, instanteLocal, somarDias, somarMeses } from "@raiz/shared";
import { cadastrarPaciente, entrar } from "./apoio";

/**
 * Capturas lado a lado com o design-ref, para revisão visual (não compara
 * pixel a pixel: o prontuário carrega texto sob demanda, e a referência o
 * mostra aberto). Roda só com `COMPARACAO_VISUAL=1 pnpm test:e2e`; as
 * imagens vão para `test-results/comparacao-visual/`, uma por largura.
 */
test.skip(!process.env.COMPARACAO_VISUAL, "defina COMPARACAO_VISUAL=1 para gerar as capturas");
const AMPLA = { width: 1280, height: 900 };
const ESTREITA = { width: 390, height: 844 };
test.use({ viewport: AMPLA });

const SAIDA = join(__dirname, "../test-results/comparacao-visual");
const REFERENCIA = pathToFileURL(join(__dirname, "../../../design-ref/index.html")).href;

/** Cada tela em 390px e em 1280px, sem repetir os passos que a montam. */
async function capturar(page: Page, nome: string, fullPage = false) {
  for (const viewport of [ESTREITA, AMPLA]) {
    await page.setViewportSize(viewport);
    await page.waitForTimeout(300); // gráficos se redesenham ao mudar de largura
    await page.screenshot({ path: join(SAIDA, `${nome}-${viewport.width}.png`), fullPage });
  }
}

test("prontuário e perfil contra a tela de pacientes do design-ref", async ({ page }) => {
  await page.goto(`${REFERENCIA}#pacientes`);
  await page.waitForLoadState("networkidle");
  await capturar(page, "referencia-pacientes");

  await entrar(page);
  const paciente = await cadastrarPaciente(page, "Mariana Alves");
  const api = (caminho: string, data: object) => page.request.post(`/api/v1${caminho}`, { data });

  const atendimento = await (
    await api("/atendimentos", {
      pacienteId: paciente.id,
      inicio: "2026-06-30T14:00:00-03:00",
      fim: "2026-06-30T14:50:00-03:00",
    })
  ).json();
  await api(`/atendimentos/${atendimento.id}/realizar`, {});
  const textos = [
    "Primeira aplicação de exercícios de respiração diafragmática. Boa adesão. Relata dificuldade de sono — investigar higiene do sono na próxima sessão.",
    "Continuidade do processo de awareness. Trouxe avanços no reconhecimento de padrões de evitação no ambiente de trabalho. Tarefa: registro diário de sensações corporais.",
  ];
  const primeira = await (await api(`/pacientes/${paciente.id}/evolucoes`, { texto: textos[0] })).json();
  await api(`/pacientes/${paciente.id}/evolucoes`, { texto: textos[1] });
  await api(`/evolucoes/${primeira.id}/retificar`, { texto: `${textos[0]} Combinado diário de sono.` });
  await api(`/pacientes/${paciente.id}/evolucoes`, {
    atendimentoId: atendimento.id,
    texto:
      "Sessão focada em Gestalt-terapia. Paciente relatou melhora na autorregulação emocional ao longo da semana, com episódios de ansiedade menos frequentes. Trabalhamos a técnica da cadeira vazia para o diálogo com a figura paterna.",
  });

  await page.goto(`/pacientes/${paciente.id}/prontuario`);
  await page.getByText("3 registros").waitFor();
  await page.getByRole("button", { name: "Ler evolução" }).first().click();
  await page.getByText("cadeira vazia").waitFor();
  await capturar(page, "prontuario-lista");

  await page.getByRole("button", { name: "Nova evolução" }).click();
  await page.getByLabel("Texto da evolução").fill("Paciente chegou pontualmente. Relata semana difícil no trabalho.");
  await page.getByText(/Rascunho salvo às/).waitFor();
  await capturar(page, "prontuario-editor");
  await page.setViewportSize({ width: 390, height: 460 });
  await page.screenshot({ path: join(SAIDA, "prontuario-editor-teclado-390.png") });
  await page.setViewportSize(AMPLA);
  await page.getByRole("button", { name: "Fechar e continuar depois" }).click();
  await page.reload();
  await page.getByText("Há um rascunho não gravado").waitFor();
  await capturar(page, "prontuario-rascunho-pendente");

  await page.getByRole("button", { name: "Ler evolução" }).first().click();
  await page.getByRole("button", { name: "Retificar" }).click();
  await capturar(page, "prontuario-retificacao");
  // Metade da tela, como sobra com o teclado do celular aberto.
  await page.setViewportSize({ width: 390, height: 460 });
  await page.screenshot({ path: join(SAIDA, "prontuario-retificacao-teclado-390.png") });
  await page.setViewportSize(AMPLA);
  await page.getByRole("button", { name: "Cancelar" }).click();

  await page.getByRole("button", { name: "Histórico de versões" }).click();
  await page.getByText("Versão 2 de 2").waitFor();
  await capturar(page, "prontuario-historico");
  await page.keyboard.press("Escape");

  await page.goto(`/pacientes/${paciente.id}`);
  await capturar(page, "perfil-ativo");

  await page.request.delete(`/api/v1/prontuario/rascunho?pacienteId=${paciente.id}`);
  await api(`/pacientes/${paciente.id}/arquivar`, {});
  await page.goto(`/pacientes/${paciente.id}`);
  await capturar(page, "perfil-arquivado");
});

test("financeiro contra a tela de financeiro do design-ref", async ({ page }) => {
  await page.goto(`${REFERENCIA}#financeiro`);
  await page.waitForLoadState("networkidle");
  await capturar(page, "referencia-financeiro", true);

  await entrar(page);
  const api = (caminho: string, data: object) => page.request.post(`/api/v1${caminho}`, { data });
  const hoje = hojeLocal();
  const mes = inicioDoMes(hoje);
  // Seis pacientes, seis meses de atendimentos realizados, agenda no mês corrente
  // e um atendimento passado sem encerramento.
  const nomes = ["Mariana Alves", "Rafael Costa", "Beatriz Lemos", "Carla Nunes", "Otávio Pires", "Diego Matos"];
  for (const [i, nome] of nomes.entries()) {
    const paciente = await cadastrarPaciente(page, `${nome} (visual)`);
    for (let recuo = 0; recuo <= 5; recuo++) {
      for (let sessao = 0; sessao < 4 - (i % 3); sessao++) {
        const dia = somarDias(somarMeses(mes, -recuo), sessao * 7);
        const inicio = instanteLocal(dia, (8 + i) * 60);
        if (inicio > new Date()) continue;
        const a = await (
          await api("/atendimentos", {
            pacienteId: paciente.id,
            inicio: inicio.toISOString(),
            fim: new Date(inicio.getTime() + 50 * 60_000).toISOString(),
            valor: String(200 + 25 * (i % 3)),
          })
        ).json();
        if (recuo === 0 && sessao === 0 && i === 0) continue; // fica pendente
        await api(`/atendimentos/${a.id}/${i === 4 && sessao === 1 ? "falta" : "realizar"}`, { motivo: "Não veio." });
      }
    }
    const futuro = instanteLocal(fimDoMes(hoje), (8 + i) * 60);
    if (futuro > new Date()) {
      await api("/atendimentos", {
        pacienteId: paciente.id,
        inicio: futuro.toISOString(),
        fim: new Date(futuro.getTime() + 50 * 60_000).toISOString(),
      });
    }
  }

  await page.goto("/financeiro");
  await page.getByRole("heading", { name: "Últimos 12 meses" }).waitFor();
  await page.getByText("Carregando…").first().waitFor({ state: "detached" });
  await capturar(page, "financeiro-mes", true);
  await page.setViewportSize(ESTREITA);
  await page.getByRole("list", { name: /Receita e atendimentos por paciente/ }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: join(SAIDA, "financeiro-cartoes-390.png") });
  await page.setViewportSize(AMPLA);

  await page.getByRole("radio", { name: "Trimestre" }).click();
  await page.getByRole("button", { name: "Período anterior" }).click();
  await page.getByText(/não segue o filtro de período/).waitFor();
  await capturar(page, "financeiro-trimestre-filtrado", true);

  await page.goto("/financeiro?periodo=ano&ref=2005-01-01");
  await page.getByText("Nenhuma receita no período.").waitFor();
  await capturar(page, "financeiro-vazio", true);
});

test("estudos contra a tela de estudos do design-ref", async ({ page }) => {
  await page.goto(`${REFERENCIA}#estudos`);
  await page.waitForLoadState("networkidle");
  await capturar(page, "referencia-estudos", true);

  await entrar(page);
  const api = async (caminho: string, data: object) => (await page.request.post(`/api/v1${caminho}`, { data })).json();
  const labels: { id: string; nome: string }[] = await (await page.request.get("/api/v1/labels")).json();
  const label = (nome: string) => labels.find((l) => l.nome === nome)?.id;

  // Os mesmos tópicos da referência, sem o nome de paciente que ela traz.
  const pendentes = [
    ["Revisar técnicas de regulação emocional", "Foco em DBT e mindfulness para o grupo de ansiedade.", "Alta", "A_ESTUDAR"],
    ["Artigo: vínculo terapêutico em adolescentes", "Ler e fichar — Revista Brasileira de Psicoterapia.", "Média", "A_ESTUDAR"],
    ["Atualizar protocolo de anamnese", "Incluir campos de histórico familiar.", "Baixa", "A_ESTUDAR"],
    ["Curso de Terapia do Esquema", "Módulo 3 de 8 · entregar exercício até sexta.", "Alta", "EM_ESTUDO"],
    ["Supervisão clínica", "Preparar material para apresentação.", "Média", "EM_ESTUDO"],
  ];
  for (const [titulo, descricao, nome, status] of pendentes) {
    const topico = await api("/topicos", { titulo, descricao, labelId: label(nome) });
    if (status !== "A_ESTUDAR") await api(`/topicos/${topico.id}/mover`, { status });
  }
  const concluidos = ["Atualização CRP — ética", "Leitura: Gestalt-terapia (Perls)", "Webinar: Luto e perdas"];
  for (const titulo of [...Array.from({ length: 9 }, (_, i) => `Leitura antiga ${i + 1}`), ...concluidos]) {
    const topico = await api("/topicos", { titulo });
    await api(`/topicos/${topico.id}/mover`, { status: "CONCLUIDO" });
  }

  await page.goto("/estudos");
  await page.getByText(/no histórico/).waitFor();
  await capturar(page, "estudos-quadro", true);
  await page.setViewportSize(ESTREITA);
  await page.getByRole("button", { name: /^Ações de/ }).first().click();
  await page.screenshot({ path: join(SAIDA, "estudos-menu-390.png") });
  await page.keyboard.press("Escape");
  await page.getByRole("group", { name: "Agrupamento" }).getByRole("button", { name: /Concluídos/ }).click();
  await page.screenshot({ path: join(SAIDA, "estudos-concluidos-390.png") });
  await page.setViewportSize(AMPLA);

  await page.getByRole("button", { name: "+ Novo tópico" }).click();
  await page.getByLabel("Título").waitFor();
  await capturar(page, "estudos-novo-topico");
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Gerenciar labels" }).click();
  await page.getByRole("button", { name: "Excluir Média" }).click();
  await capturar(page, "estudos-labels");
  await page.keyboard.press("Escape");

  await page.goto("/estudos/historico");
  await page.getByRole("heading", { name: "Histórico de estudos" }).waitFor();
  await capturar(page, "estudos-historico", true);
});

test("lembretes contra a tela de lembretes do design-ref, na rota e no dashboard", async ({ page }) => {
  for (const tela of ["lembretes", "dashboard"]) {
    await page.goto(`${REFERENCIA}#${tela}`);
    await page.waitForLoadState("networkidle");
    await capturar(page, `referencia-${tela}`, true);
  }

  await entrar(page);
  const existentes: { id: string }[] = await (await page.request.get("/api/v1/lembretes")).json();
  for (const { id } of existentes) await page.request.delete(`/api/v1/lembretes/${id}`);
  await page.goto("/lembretes");
  await page.getByText(/^Nenhum lembrete\./).waitFor();
  await capturar(page, "lembretes-vazio");

  const paciente = await cadastrarPaciente(page, "Beatriz Lemos (lembretes)");
  const inicio = instanteLocal(hojeLocal(), 21 * 60);
  await page.request.post("/api/v1/atendimentos", {
    data: {
      pacienteId: paciente.id,
      inicio: inicio.toISOString(),
      fim: new Date(inicio.getTime() + 50 * 60_000).toISOString(),
    },
  });
  // Os mesmos textos da referência, do mais antigo para o mais recente.
  const textos = [
    "Enviar recibo de junho para o Rafael C.",
    "Reorganizar biblioteca de testes psicológicos.",
    "Confirmar palestra no CRP — sexta às 19h.",
    "Comprar caixa de lenços e chá para a sala de espera.",
    "Ligar para o convênio sobre reembolso da Carla N.",
    "Renovar registro CRP até dia 30 — anexar comprovante de pagamento.",
  ];
  for (const texto of textos) await page.request.post("/api/v1/lembretes", { data: { texto } });

  await page.goto("/lembretes");
  await page.getByRole("button", { name: /^Fixar “Confirmar/ }).click();
  await page.getByRole("article", { name: /^Lembrete fixado/ }).waitFor();
  await page.getByRole("button", { name: /^Editar “Ligar/ }).click();
  await capturar(page, "lembretes-painel", true);

  await page.goto("/");
  await page.getByRole("article").first().waitFor();
  await capturar(page, "dashboard-lembretes", true);
  await page.getByRole("button", { name: "Recolher lembretes" }).click();
  await capturar(page, "dashboard-recolhido", true);

  await page.getByRole("button", { name: "Bloquear agora" }).click();
  await page.getByRole("heading", { name: "Tela bloqueada" }).waitFor();
  await capturar(page, "bloqueio");
});

test("agenda e pacientes contra as telas do design-ref", async ({ page }) => {
  for (const tela of ["agenda", "pacientes"]) {
    await page.goto(`${REFERENCIA}#${tela}`);
    await page.waitForLoadState("networkidle");
    await capturar(page, `referencia-${tela}`, true);
  }
  await entrar(page);
  const nomes = ["Ana Beatriz de Albuquerque Cavalcanti Nogueira", "Bruno Sá", "Clara Dias"];
  const amanha = somarDias(hojeLocal(), 1);
  for (const [i, nome] of nomes.entries()) {
    const { id } = await cadastrarPaciente(page, nome);
    const inicio = instanteLocal(amanha, (9 + i) * 60);
    const fim = new Date(inicio.getTime() + 50 * 60_000);
    await page.request.post("/api/v1/atendimentos", {
      data: { pacienteId: id, inicio: inicio.toISOString(), fim: fim.toISOString() },
    });
  }
  await page.goto("/pacientes");
  await capturar(page, "pacientes-lista");
  await page.goto("/pacientes/novo");
  await capturar(page, "pacientes-novo", true);

  await page.goto("/agenda");
  await capturar(page, "agenda-semanal");
  await page.getByRole("button", { name: "Mensal" }).click();
  await capturar(page, "agenda-mensal");
  await page.getByRole("button", { name: "Diária", exact: true }).click();
  await page.getByRole("button", { name: "Próximo período" }).click();
  await capturar(page, "agenda-diaria");
  await page.getByRole("button", { name: /^Bruno Sá/ }).press("Enter");
  await page.getByRole("button", { name: "Remarcar" }).click();
  await capturar(page, "agenda-remarcar");
  await page.getByLabel("Início").fill("15:00");
  await page.getByLabel("Motivo").fill("Pedido do paciente: compromisso de trabalho no horário original.");
  await page.getByRole("button", { name: "Confirmar remarcação" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goto("/pacientes?busca=Bruno");
  await page.getByRole("link", { name: /Bruno Sá/ }).click();
  await expect(page.getByText(/Remarcado para/)).toBeVisible();
  await capturar(page, "perfil-historico", true);
});
