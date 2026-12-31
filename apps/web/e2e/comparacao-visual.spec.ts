import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "@playwright/test";
import { fimDoMes, hojeLocal, inicioDoMes, instanteLocal, somarDias, somarMeses } from "@raiz/shared";
import { cadastrarPaciente, entrar } from "./apoio";

/**
 * Capturas lado a lado com o design-ref, para revisão visual (não compara
 * pixel a pixel: o prontuário carrega texto sob demanda, e a referência o
 * mostra aberto). Roda só com `COMPARACAO_VISUAL=1 pnpm test:e2e`; as
 * imagens vão para `test-results/comparacao-visual/`.
 */
test.skip(!process.env.COMPARACAO_VISUAL, "defina COMPARACAO_VISUAL=1 para gerar as capturas");
test.use({ viewport: { width: 1440, height: 900 } });

const SAIDA = join(__dirname, "../test-results/comparacao-visual");
const REFERENCIA = pathToFileURL(join(__dirname, "../../../design-ref/index.html")).href;

test("prontuário e perfil contra a tela de pacientes do design-ref", async ({ page }) => {
  await page.goto(`${REFERENCIA}#pacientes`);
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: join(SAIDA, "referencia-pacientes.png") });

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
  await page.screenshot({ path: join(SAIDA, "prontuario-lista.png") });

  await page.getByRole("button", { name: "Nova evolução" }).click();
  await page.getByLabel("Texto da evolução").fill("Paciente chegou pontualmente. Relata semana difícil no trabalho.");
  await page.getByText(/Rascunho salvo às/).waitFor();
  await page.screenshot({ path: join(SAIDA, "prontuario-editor.png") });
  await page.getByRole("button", { name: "Fechar e continuar depois" }).click();
  await page.reload();
  await page.getByText("Há um rascunho não gravado").waitFor();
  await page.screenshot({ path: join(SAIDA, "prontuario-rascunho-pendente.png") });

  await page.getByRole("button", { name: "Ler evolução" }).first().click();
  await page.getByRole("button", { name: "Retificar" }).click();
  await page.screenshot({ path: join(SAIDA, "prontuario-retificacao.png") });
  await page.getByRole("button", { name: "Cancelar" }).click();

  await page.getByRole("button", { name: "Histórico de versões" }).click();
  await page.getByText("Versão 2 de 2").waitFor();
  await page.screenshot({ path: join(SAIDA, "prontuario-historico.png") });
  await page.keyboard.press("Escape");

  await page.goto(`/pacientes/${paciente.id}`);
  await page.screenshot({ path: join(SAIDA, "perfil-ativo.png") });

  await page.request.delete(`/api/v1/prontuario/rascunho?pacienteId=${paciente.id}`);
  await api(`/pacientes/${paciente.id}/arquivar`, {});
  await page.goto(`/pacientes/${paciente.id}`);
  await page.screenshot({ path: join(SAIDA, "perfil-arquivado.png") });
});

test("financeiro contra a tela de financeiro do design-ref", async ({ page }) => {
  await page.goto(`${REFERENCIA}#financeiro`);
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: join(SAIDA, "referencia-financeiro.png"), fullPage: true });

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
  await page.screenshot({ path: join(SAIDA, "financeiro-mes.png"), fullPage: true });

  await page.getByRole("radio", { name: "Trimestre" }).click();
  await page.getByRole("button", { name: "Período anterior" }).click();
  await page.getByText(/não segue o filtro de período/).waitFor();
  await page.screenshot({ path: join(SAIDA, "financeiro-trimestre-filtrado.png"), fullPage: true });

  await page.goto("/financeiro?periodo=ano&ref=2005-01-01");
  await page.getByText("Nenhuma receita no período.").waitFor();
  await page.screenshot({ path: join(SAIDA, "financeiro-vazio.png"), fullPage: true });
});

test("estudos contra a tela de estudos do design-ref", async ({ page }) => {
  await page.goto(`${REFERENCIA}#estudos`);
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: join(SAIDA, "referencia-estudos.png"), fullPage: true });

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
  await page.screenshot({ path: join(SAIDA, "estudos-quadro.png"), fullPage: true });

  await page.getByRole("button", { name: "+ Novo tópico" }).click();
  await page.getByLabel("Título").waitFor();
  await page.screenshot({ path: join(SAIDA, "estudos-novo-topico.png") });
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Gerenciar labels" }).click();
  await page.getByRole("button", { name: "Excluir Média" }).click();
  await page.screenshot({ path: join(SAIDA, "estudos-labels.png") });
  await page.keyboard.press("Escape");

  await page.goto("/estudos/historico");
  await page.getByRole("heading", { name: "Histórico de estudos" }).waitFor();
  await page.screenshot({ path: join(SAIDA, "estudos-historico.png"), fullPage: true });
});

test("lembretes contra a tela de lembretes do design-ref, na rota e no dashboard", async ({ page }) => {
  for (const tela of ["lembretes", "dashboard"]) {
    await page.goto(`${REFERENCIA}#${tela}`);
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: join(SAIDA, `referencia-${tela}.png`), fullPage: true });
  }

  await entrar(page);
  const existentes: { id: string }[] = await (await page.request.get("/api/v1/lembretes")).json();
  for (const { id } of existentes) await page.request.delete(`/api/v1/lembretes/${id}`);
  await page.goto("/lembretes");
  await page.getByText(/^Nenhum lembrete\./).waitFor();
  await page.screenshot({ path: join(SAIDA, "lembretes-vazio.png") });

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
  await page.screenshot({ path: join(SAIDA, "lembretes-painel.png"), fullPage: true });

  await page.goto("/");
  await page.getByRole("article").first().waitFor();
  await page.screenshot({ path: join(SAIDA, "dashboard-lembretes.png"), fullPage: true });
  await page.getByRole("button", { name: "Recolher lembretes" }).click();
  await page.screenshot({ path: join(SAIDA, "dashboard-recolhido.png"), fullPage: true });
});
