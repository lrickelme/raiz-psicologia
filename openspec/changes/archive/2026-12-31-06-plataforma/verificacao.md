# Verificação dos cenários (task 8.1)

Feita em 31/12/2026 por um subagente que não participou da implementação. O texto
abaixo é o relatório dele, sem mudança de veredito; só a nota de limpeza saiu. Os
roteiros foram temporários e não ficaram no repositório.

Pendentes de iPhone real, com o aplicativo instalado por HTTPS: tasks 2.7 e 8.2.
O relatório descreve o sistema antes das correções listadas no fim deste arquivo.


**Corresponde 54 · Diverge 2 · Parcial 5 · Não verificável aqui 3 · Total 64**

**Ambiente.** Usei o ambiente e2e descartável, com build de produção e só Chromium. Os roteiros e as asserções são meus. "Emulado" indica que não houve aparelho real. Rodei em 31/12/2026, então a agenda foi exercitada cruzando o mês e o ano.

**Onde não houve execução nas duas larguras:**
- Alguns passos de rede e de sessão em 1280px foram interrompidos por limite de tempo do meu roteiro. Está dito em cada linha.
- "n/d" significa que o cenário não se aplica àquela largura ou que a largura não faz diferença.

---

## Plataforma (18)

**Layout responsivo**

| Cenário | 390px | 1280px | Evidência |
|---|---|---|---|
| Shell em tela estreita | Corresponde | n/d | Nas 11 rotas há 1 navegação visível, com 390px de largura e base em y=844, inclusive após rolar. Sidebar com 0px, `main` com 390px, nenhum corte. |
| Shell em tela ampla | n/d | **Parcial** | Sidebar de 228px nas 11 rotas e `main` de 1052px. Não existe token de largura máxima (ver P1). |
| Largura mínima | n/d (320px) | n/d | **Parcial.** 12 rotas e 22 estados (modais, menus, erros) medidos em 320px. Dois casos rolam na horizontal com texto longo sem quebra (ver P2). |
| Listagens em tela estreita | Corresponde | Corresponde | Pacientes em 390px: cartões de 316×81 com nome, telefone, valor e "Arquivado". Homônimos se distinguem pelo telefone. Receita: 0 tabelas em 390px, 1 `<table>` com 7 colunas em 1280px. |

**Instalação na tela de início**

| Cenário | 390px | 1280px | Evidência |
|---|---|---|---|
| Instalação no iPhone | **Não verificável aqui** | n/d | Conferido: manifest com `name` e `short_name` "Raíz", `display: standalone` e `start_url` `/`. Ícones de 192 e 512 (any e maskable) e `apple-touch-icon` com a folha do Raíz, servidos sem sessão. Falta instalar e abrir no iPhone. |
| Áreas seguras | **Não verificável aqui** | n/d | Emulei entalhe de 59px e indicador de 34px. Nas 12 rotas e em 7 estados, nada ficou sob eles; faixa superior marrom `rgb(70,52,42)`. Falta o aparelho, e há uma suspeita no editor (seção 4, item 6). |
| Navegação inferior e área segura | Corresponde (emulado) | n/d | A base de todos os alvos fica em y=810, ou seja, 844 − 34. |

**Shell disponível sem rede**

| Cenário | 390px | 1280px | Evidência |
|---|---|---|---|
| Abrir sem conexão | Corresponde | Corresponde | "Sem conexão", marca e "Tentar de novo". Em 390px, nas 11 rotas. Em 1280px, em `/pacientes`, com a rede cortada por um proxy TCP. Ver seção 4, item 1. |
| Conexão perdida durante o uso | **Parcial** | **Parcial** | Escrita correta. Leitura que falha não oferece repetir (ver P3). |
| Nenhum dado em cache | Corresponde | Corresponde | Cache Storage com 16 entradas, só `/offline`, `/_next/static/` e ícones; nenhuma com dado. `localStorage`, `sessionStorage`, IndexedDB e `document.cookie` vazios. Rotas e API com `no-store`. Sem rede, nenhuma rota mostrou dado (varredura completa em 390px). |

**Interação por toque**

| Cenário | 390px | 1280px | Evidência |
|---|---|---|---|
| Ação sem hover | Corresponde | Corresponde | Ações de paciente e atendimento visíveis; as do tópico, no botão "⋯". Nenhuma regra CSS de `:hover` revela conteúdo. |
| Alvos tocáveis | **Diverge** | n/d | Rotas sem nenhum alvo menor que 44px. "Tentar agora", no editor, mede 74×16 (ver D1). |
| Equivalência ao arrastar | Corresponde | Corresponde | Mesma requisição e mesmo registro no banco, para atendimento e para tópico (ver Agenda e Estudos). |
| Campos de formulário | **Não verificável aqui** | n/d | Tipos corretos (`decimal`, `tel`, `email`, `date`, `time`, `search`), todos com fonte de 16px. Com a janela reduzida a 390×460, todo campo focado nas telas medidas ficou à vista. Falta o teclado do iOS, que cobre a página sem redimensioná-la, sobretudo nos modais. |

**Dashboard, bloqueio manual e verificação visual**

| Cenário | 390px | 1280px | Evidência |
|---|---|---|---|
| Ordem dos painéis | Corresponde | n/d | Atendimentos em y=240, lembretes em y=535. O recolhimento retira o texto e persiste ao recarregar. |
| Bloquear agora | **Diverge** | **Diverge** | Funciona nas 11 rotas, em 3 a 18 ms. Falha no editor em 390px e deixa nome de paciente no DOM em 1280px (ver D2). |
| Bloqueio não é logout | Corresponde | Corresponde | Mesmo token, mesma sessão no banco com `bloqueada_em` nulo, mesma URL. Ver seção 4, item 3. |
| Comparação visual | **Parcial** | **Parcial** | O script gera as capturas nas duas larguras, mas não reporta divergências (ver P4). |

## Auth (12)

**Expiração de sessão**

| Cenário | 390px | 1280px | Evidência |
|---|---|---|---|
| Tela esquecida aberta | Corresponde | Corresponde | Bloqueou aos 30 min (relógio simulado). API 423 e `bloqueada_em` gravado. |
| Reabertura no mesmo dia | Corresponde | Corresponde | Segundo plano de 2 h não bloqueia, e a contagem recomeça (aviso só depois de 28 min), nas duas larguras. Com o aplicativo fechado, 2 h e 7h55 abrem direto (executado em 390px; regra do servidor). |
| Reabertura no dia seguinte | Corresponde | Corresponde | Após 8h01 em segundo plano, bloqueia nas duas larguras. Aplicativo fechado por 8h05 (390px): tela de bloqueio, sessões 4→4, a senha basta. |
| Limite absoluto | Corresponde | Corresponde | Vai a `/login?de=%2Fpacientes` pedindo e-mail e senha. Registro apagado do banco e cookie removido. Validade e cookie de 7 dias, não estendidos pelo uso. |
| Aviso antes do bloqueio | Corresponde | Corresponde | Ausente aos 27:50, presente aos 28:02 ("Faltam 1:56"). "Continuar" zera a contagem sem recarregar. |

**Tela de bloqueio**

| Cenário | 390px | 1280px | Evidência |
|---|---|---|---|
| Conteúdo escondido | Corresponde | Corresponde | Bloqueado no prontuário, manualmente e por inatividade: nenhum texto de evolução no HTML, nem após rolar e redimensionar. |
| Retorno ao lugar | Corresponde | Corresponde | Mesma URL e mesmo prontuário. |
| Logout a partir do bloqueio | Corresponde | Corresponde | Sessões 2→1, cookie removido, token antigo recebe 401. |
| Recarregar não desbloqueia | Corresponde | Corresponde | Continua bloqueada nas 11 rotas, com HTML sem dado. 55 combinações de rota e cabeçalho (HTML, RSC, prefetch) sem dado. Ressalva na seção 4, item 5. |
| API recusa sessão bloqueada | Corresponde (servidor) | igual | 44 rotas, direto na API e pelo BFF: 423 sem dados. Três DELETE deram 400 por corpo malformado meu; refeitos pelo BFF, 423. |
| Senha incorreta no bloqueio | Corresponde | Corresponde | "Senha incorreta", segue 423, `LOGIN_FALHA` na trilha. Limite: 5 respostas 403 e depois 429, inclusive com a senha certa e no login. |
| Bloquear sem conexão | Corresponde | Corresponde | DOM limpo na hora. Ao voltar a rede, a única requisição foi `POST /auth/bloquear`. Fechar e reabrir também mantém bloqueada. Ver seção 4, item 2. |

## Agenda (10)

| Cenário | 390px | 1280px | Evidência |
|---|---|---|---|
| Alternância de visão | n/d | Corresponde | "4 – 10 de janeiro 2027" passou a "Janeiro 2027"; a mensal voltou no acesso seguinte. |
| Densidade da visão mensal | n/d | Corresponde | 5 no dia: 3 mostrados e "+2 outros", que abre a diária com 5 blocos. |
| Carregamento por período | Corresponde | Corresponde | 7.410 atendimentos no banco. Diária devolveu 30, semanal 210, mensal 490. Troca de período em 68 a 197 ms, abertura em 651 a 817 ms. |
| Colapso em tela estreita | Corresponde | n/d | Só "Diária" (ativa) e "Mensal"; cookie continua `semana`. |
| Volta ao desktop | n/d | Corresponde | Semanal ativa com e sem recarregar. |
| Visão mensal em tela estreita | Corresponde | n/d | A célula mostra "6" e "5", sem nomes; tocar abre a diária do dia 6. |
| Navegação entre dias | Corresponde | n/d | Botões de 44×44. Após rolar 587px, a data segue visível em y=19. |
| Arrastar no calendário | n/d | Corresponde | Abre "Remarcar atendimento". Sem motivo ou sobre horário ocupado, a confirmação fica desabilitada e nada é enviado. |
| Reagendar por toque | Corresponde | n/d | Campos `date` e `time`, mesma recusa por sobreposição. Mesma cadeia do arrastar: REMARCADO → AGENDADO, 50 min, R$ 177,50 preservado após reajuste para R$ 300. |
| Mover atendimento encerrado | Corresponde | Corresponde | API 409 nos 4 status, sem alterar o registro. Na tela, arrastar (1280px) ou tocar (390px) só abre o detalhe, sem "Remarcar". |

## Estudos (17)

**Arrastar entre colunas**

| Cenário | 390px | 1280px | Evidência |
|---|---|---|---|
| Arrastar para "Em estudo" | n/d | Corresponde | `EM_ESTUDO` no banco; continua após recarregar. |
| Arrastar para "Concluídos" | n/d | Corresponde | `concluido_em` definido pelo servidor; o corpo enviado traz só `status`. |
| Arrastar de volta | n/d | Corresponde | `A_ESTUDAR`, `concluido_em` nulo. |
| Menu e arrastar equivalentes | n/d | Corresponde | Mesmo `POST /topicos/:id/mover {"status":"EM_ESTUDO"}` e mesmo registro. |
| Soltar fora de uma coluna | n/d | Corresponde | Três tentativas (cabeçalho, sidebar, própria coluna): 0 requisições. |
| Menu em tela estreita | Corresponde | n/d | Contagem 1/1/0 → 0/2/0; o cartão some da vista; registro igual ao do arrastar. |
| Concluir em tela estreita | Corresponde | n/d | Data gravada pelo servidor; Concluídos 0→1. |
| Reabrir em tela estreita | Corresponde | n/d | Data nula, `A_ESTUDAR`, label "Média" preservada. |

**Quadro de estudos**

| Cenário | 390px | 1280px | Evidência |
|---|---|---|---|
| Ordenação por prioridade | Corresponde | Corresponde | Alta, Baixa, sem label. |
| Ordem segue a label | Corresponde | Corresponde | Renomeada para "Urgente", continua no topo. |
| Contadores do cabeçalho | Corresponde | Corresponde | "5 pendentes · 4 concluídos este mês", 12, cinco cartões, "+ 7 no histórico". |
| Virada de mês no fuso local | Corresponde | Corresponde | Subi API e web com o relógio adiantado. Em 30/09 às 22h30 conta 1; em 01/10 conta 0. |
| Quadro vazio | Corresponde | Corresponde | Três mensagens de vazio; "+ Novo tópico" abre. |
| Três colunas em tela ampla | n/d | **Parcial** | Lado a lado, 319px cada. Cartão concluído não mostra a prioridade (ver P5). |
| Seções empilhadas | Corresponde | n/d | Uma região de 358px; seletor com as três contagens. |
| Agrupamento padrão | Corresponde | n/d | Sem cookie de preferência, "A estudar". |
| Agrupamento vazio | Corresponde | n/d | "Nada em estudo agora." com os três no seletor. |

## Prontuário (7)

| Cenário | 390px | 1280px | Evidência |
|---|---|---|---|
| Recuperação após queda | Corresponde | Corresponde | 10 min simulados, aba fechada: oferece Retomar e Descartar, os dois funcionam. Texto cifrado no banco. |
| Sessão expirada durante a escrita | Corresponde | Corresponde | Bloqueio por inatividade com texto não salvo: volta integral, também no servidor. |
| Rascunho consumido | Corresponde | Corresponde | 0 linhas no banco; não reaparece. |
| Gravar com salvamento em voo | Corresponde | Corresponde | Com PUT atrasado em 2,5 s: PUT saiu, PUT respondeu, POST. Nenhum rascunho residual. |
| Sessão vence com texto não salvo | Corresponde | Corresponde | 401 abre o modal na mesma URL; o texto integral fica e chega ao servidor. |
| Retenção não persiste | Corresponde | Corresponde | Aba fechada: armazenamentos vazios, 0 rascunhos no banco. |
| Bloqueio com texto não salvo | Corresponde | Corresponde | Sem rede: nada no DOM; o texto volta inteiro. Em 390px acionei o botão por script, porque ele está oculto no editor (ver D2). |

---

## 3. Divergências e parciais

**D1. Alvos tocáveis (Diverge, 390px)**
- **Spec:** "nenhum alvo acionável tem área efetiva menor que 44 por 44 pixels".
- **Observado:** "Tentar agora" mede 74×16px.
- **Reproduzir:** em 390px, abrir "Nova evolução", fazer o `PUT /prontuario/rascunho` responder 500 e digitar.
- **Provável:** `apps/web/src/features/prontuario/editor-evolucao.tsx:196`, sem `toque:min-h-11`.

**D2. Bloquear agora (Diverge): dois problemas independentes**

*a) 390px: não há como bloquear de dentro do editor.*
- **Spec:** "GIVEN a aplicação aberta em qualquer tela"; o requisito diz "de qualquer tela".
- **Observado:** em "Nova evolução" e "Retificar" há 0 botões de bloquear visíveis. No editor só restam Descartar, Fechar e Gravar. É preciso fechar antes, justamente com texto clínico na tela.
- **Provável:** `apps/web/src/app/globals.css:97` (`visibility: hidden` no corpo) e `apps/web/src/features/prontuario/moldura-editor.tsx:39`.

*b) 1280px: nome de paciente permanece no DOM após bloquear.*
- **Spec:** "nenhum dado da tela anterior permanece legível"; "MUST NOT exibir nenhum dado de paciente (...) nem no fundo".
- **Observado:** `#recharts_measurement_span`, filho direto do `body`, com "Zenobia Verificada Qu…". Fica em `top:-20000px`: não aparece na tela, mas está no `innerText` do documento.
- **Reproduzir:** abrir `/financeiro` com receita no período, ir ou não para outra tela pela navegação, bloquear. Em 390px o resíduo é só "R$ 0". Recarregar elimina.
- **Provável:** `apps/web/src/lib/bloqueio.ts:70`, onde `esconder` limpa só os scripts do Next.

**P1. Shell em tela ampla (Parcial)**
- **Spec:** "o conteúdo respeita a largura máxima definida nos tokens".
- **Observado:** em 1280px o conteúdo tem 1052px, sem problema visível. Mas `globals.css` não tem token de largura máxima, e o `main` cresce sem limite: 1692px em 1920 e 2332px em 2560. O `design-ref/TOKENS.md` cita 1320px, para o guia.
- **Decisão:** criar o limite ou ajustar a spec.

**P2. Largura mínima (Parcial, 320px)**
- **Spec:** "não há rolagem horizontal" e "nenhum controle fica parcialmente fora da tela".
- **Observado:** editar um lembrete com URL longa rola 41px, com "Salvar" até x=343 e "Cancelar" até x=352. `/estudos/historico` com URL longa no título rola 1px. Texto comum e uma URL mais curta não causaram rolagem.
- **Reproduzir:** lembrete com `https://www.exemplo-editora-de-psicologia.com.br/artigos/2026/vinculo-terapeutico-adolescentes?utm_source=boletim`, tocar em Editar em 320px.
- **Provável:** `campo-lembrete.tsx:73` (`field-sizing-content`) e `historico-concluidos.tsx:63` (título sem quebra forçada).

**P3. Conexão perdida durante o uso (Parcial, nas duas larguras)**
- **Spec:** "oferece repetir a operação quando a conexão voltar".
- **Correto:** as mensagens de rede e de servidor são distintas. Na escrita, o texto fica no campo e reenvia. Quando o navegador percebe a queda (evento `offline`), a leitura se refaz sozinha.
- **Observado:** se a requisição falha sem o navegador perceber a queda, a agenda e o financeiro mostram "Tente de novo quando ela voltar", mas sem botão para isso. Continuavam assim 4 s após a rede voltar. No aplicativo instalado não há botão de recarregar. O mesmo vale para erro 502.
- **Reproduzir:** cortar a rede sem evento `offline` (usei proxy TCP) e avançar a agenda.
- **Provável:** `apps/web/src/features/financeiro/painel.tsx:42` (`Falha`) e `apps/web/src/features/agenda/agenda.tsx:148`.

**P4. Comparação visual (Parcial)**
- **Spec:** "divergências de espaçamento, cor e tipografia são reportadas por largura".
- **Observado:** com `COMPARACAO_VISUAL=1`, os 5 testes passam e geram pares de imagens em 390 e 1280. Nenhuma diferença é medida ou reportada; o próprio arquivo diz que serve para revisão visual humana.
- **Provável:** `apps/web/e2e/comparacao-visual.spec.ts`.

**P5. Três colunas em tela ampla (Parcial, 1280px)**
- **Spec:** "cada cartão exibe sua prioridade".
- **Observado:** tópicos com "Alta" mostram o selo em A estudar e Em estudo. Em Concluídos, só título e data. Em 390px ocorre o mesmo.
- **Provável:** `apps/web/src/features/estudos/cartao-topico.tsx:85`. O histórico mostra a label.

---

## 4. Problemas fora dos cenários

1. **A página "Sem conexão" pode não voltar sozinha.** Se o evento `online` chega antes de a rede funcionar, a recarga falha e nenhum outro evento vem: 6 s depois, já com rede, seguia parada, apesar do texto "A tela volta sozinha". O botão funciona. `app/offline/tentar-de-novo.tsx:14`.
2. **Bloqueio com rede instável pode não chegar ao servidor.** Se o `POST /auth/bloquear` falha sem haver evento `online`, não há nova tentativa. Oito segundos após a rede voltar, a API ainda respondia 200. Recarregar corrige. Observado em 390px. `features/auth/bloqueio.tsx:116` e `lib/bloqueio.ts`.
3. **Bloquear perde o estado da tela.** A URL volta, mas a agenda retorna a hoje (estava em 2 de janeiro) e o formulário de novo paciente volta vazio. O design diz que bloquear não pode "custar perder o lugar".
4. **Rolagem horizontal entre 768 e 1024px**, contra o texto do requisito ("em nenhuma largura"):
   - A tabela do financeiro rola dentro do contêiner: 728px em 442 (768), 508 (834) e 698 (1024). `receita-por-paciente.tsx:51`.
   - O quadro de estudos rola a página com palavra ou URL longa no título: até 104px em 768.
5. **Nome digitado na busca aparece no HTML da tela bloqueada.** Em `/pacientes?busca=Zenobia`, o HTML recarregado repete o termo, porque o Next ecoa a URL. Não é exibido nem vem do banco.
6. **Suspeita para conferir no iPhone:** no editor em tela cheia, a faixa sob a barra de status é creme. Com `black-translucent`, o iOS escreve relógio e bateria em branco, o que pode ficar ilegível.
7. **Dado antigo sob título novo (leitura de código).** O financeiro mantém os números do período anterior enquanto a consulta nova espera (`keepPreviousData`, em `features/financeiro/consultas.ts`). Sem rede, isso pode durar até a conexão voltar. Não conferi os valores na tela.
8. **Histórico de estudos em 320px:** o título invade a área da label até com uma palavra comum ("Neuropsicopedagogia").
9. **Com um modal aberto, "Bloquear agora" fica inacessível** nas duas larguras até fechá-lo.

---

## Correções depois do relatório

Feitas em 31/12/2026 por quem implementou a change, com teste permanente. O
subagente não refez a conferência.

| Item | O que mudou | Teste |
|---|---|---|
| D1 | "Tentar agora" tem 44px de altura. | `toque.spec.ts`, editor com falha ao salvar |
| D2 a | O editor em tela cheia tem o botão "Bloquear agora"; o texto volta ao desbloquear. | `bloqueio.spec.ts`, evolução e retificação em 390px |
| D2 b | O bloqueio remove o elemento de medição do recharts. | `bloqueio.spec.ts`, depois do financeiro |
| P1 | Spec ajustada: o conteúdo ocupa a largura ao lado da sidebar. Não há largura máxima. | Cenário "Shell em tela ampla" |
| P2 | URL longa quebra em lembrete, quadro e histórico de estudos. | `plataforma.spec.ts`, em 320, 768 e 1280px |
| P3 | Toda leitura que falha em agenda, financeiro, estudos, lembretes e prontuário oferece "Tentar de novo". No prontuário não há teste próprio. | `plataforma.spec.ts`, quatro telas |
| P4 | Spec ajustada: o script gera as capturas por largura, e a revisão é humana. | Cenário "Comparação visual" |
| P5 | O cartão concluído mostra a prioridade. | `plataforma.spec.ts` |
| Fora dos cenários, 1 | A página "Sem conexão" verifica a rede a cada 5 s e só então recarrega. | `plataforma.spec.ts`, sem rede |
| Fora dos cenários, 2 | O bloqueio pendente é reenviado a cada 5 s até o servidor registrar. | `bloqueio.spec.ts` |
| Fora dos cenários, 4 (quadro) e 8 | Títulos longos quebram; em tela estreita a label fica abaixo do título. | `plataforma.spec.ts` |

Continuam em aberto, fora dos cenários: 3 (bloquear volta a agenda para hoje e
esvazia formulário não salvo), 4 (a tabela do financeiro rola dentro do próprio
contêiner entre 768 e 1024px), 5 (o termo buscado aparece no HTML da tela
bloqueada, vindo da URL), 6 (cor da barra de status no editor, a conferir no
iPhone), 7 (números do período anterior enquanto o novo carrega) e 9 (com um modal
aberto, é preciso fechá-lo para bloquear).
