# Tasks

## 1. Shell responsivo

- [x] 1.1 Ponto de corte de 768px em um lugar só, exportado como constante e como media query
- [x] 1.2 `components/shell/navegacao-inferior.tsx` com os seis destinos, alvos de 44px
- [x] 1.3 `(app)/layout.tsx` escolhendo sidebar acima de 768px e navegação inferior abaixo
- [x] 1.4 `viewport-fit=cover` e `env(safe-area-inset-*)` no shell e na navegação inferior
- [x] 1.5 Decisão de largura disponível antes da pintura, sem piscar no primeiro render
- [x] 1.6 Dashboard empilhado em tela estreita: atendimentos do dia antes dos lembretes
- [x] 1.7 Teste: nenhuma rolagem horizontal em 320px, em todas as rotas
- [x] 1.8 Script de comparação visual rodando em 390px e em 1280px (hoje só em 1440px)
- [x] 1.9 Comparação visual do shell em 390px e em 1280px

## 2. Instalação como aplicativo

- [x] 2.1 `manifest.ts` com nome "Raíz", `display: standalone` e `theme-color` do token
- [x] 2.2 Ícones maskable em 192 e 512, mais o ícone do iOS
- [x] 2.3 Service worker: estáticos, ícones e página `offline` em cache, por lista de permissão
- [x] 2.4 Nenhuma resposta sob `/api` nem página autenticada em cache, garantido por lista de permissão e não de exclusão
- [x] 2.5 Tela de ausência de conexão, distinta de erro do servidor, com opção de repetir
- [x] 2.6 Teste: Cache Storage sem nenhum dado de paciente, atendimento, evolução, lembrete ou receita após navegar pelo sistema
- [ ] 2.7 Instalar no iPhone real e conferir ícone, nome, modo standalone e áreas seguras

## 3. Sessão

- [x] 3.1 Migration em `sessao`: `ultimo_acesso_em` e `bloqueada_em`, encerrando as sessões abertas
- [x] 3.2 Validade absoluta de 7 dias desde o login, com cookie de mesma duração
- [x] 3.3 Bloqueio no servidor após 8 horas sem requisição autenticada
- [x] 3.4 `POST /auth/bloquear` e `POST /auth/desbloquear`, com limite de tentativas e auditoria do login
- [x] 3.5 API responde `423` a sessão bloqueada, exceto estado da sessão, desbloquear e sair
- [x] 3.6 Inatividade em primeiro plano de 30 minutos, contada no cliente por interação e registrada no servidor
- [x] 3.7 Tela de bloqueio que desmonta o conteúdo e descarta o cache de consultas; layout sem buscar dados quando bloqueado
- [x] 3.8 Editor salva o rascunho e retém o texto pendente em memória antes de bloquear
- [x] 3.9 Reautenticar devolve à rota em que estava, sem destruir a sessão
- [x] 3.10 Sair a partir do bloqueio destrói a sessão e expira o cookie
- [x] 3.11 Ação de bloquear agora, alcançável de qualquer tela, inclusive sem rede
- [x] 3.12 Aviso dois minutos antes do bloqueio por inatividade, com opção de continuar
- [x] 3.13 Teste: retomada após 8 horas exige reautenticação; após 2 horas, não
- [x] 3.14 Teste: validade absoluta de 7 dias exige login completo
- [x] 3.15 Teste: sessão bloqueada recebe `423`, e recarregar não desbloqueia
- [x] 3.16 Teste: bloqueio não deixa texto de evolução no DOM, e o texto não salvo volta após reautenticar

## 4. Agenda e pacientes

- [x] 4.1 Colapso da visão semanal para diária abaixo de 768px, preservando a preferência; a mensal continua disponível
- [x] 4.2 Visão mensal em tela estreita com indicador de quantidade e toque abrindo o dia
- [x] 4.3 Navegação entre dias por controle tocável, sem depender de gesto
- [x] 4.4 Reagendar por toque: seletor de data e hora, mesmo encadeamento e validações do arrastar
- [x] 4.5 Listagem de pacientes em cards abaixo de 768px, sem omitir nome nem telefone
- [x] 4.6 Perfil do paciente e histórico de atendimentos em tela estreita
- [x] 4.7 Formulários de paciente com teclado correto por campo e campo focado acima do teclado
- [x] 4.8 Teste: reagendar por toque produz o mesmo resultado que arrastar
- [x] 4.9 Teste: agenda em 390px exibe a diária e devolve a semanal em 1280px
- [x] 4.10 Comparação visual em 390px e em 1280px

## 5. Prontuário

- [x] 5.1 Lista de evoluções em tela estreita
- [x] 5.2 Editor em tela cheia abaixo de 768px, sem shell nem navegação inferior
- [x] 5.3 `textarea` ocupando o espaço acima do teclado, com indicador de rascunho salvo visível
- [x] 5.4 Recuperação de rascunho e fluxo de retificação em tela estreita
- [x] 5.5 Exportação do PDF a partir do celular
- [x] 5.6 Teste: rascunho sobrevive ao bloqueio por inatividade e à reautenticação
- [x] 5.7 Comparação visual em 390px e em 1280px

## 6. Financeiro e estudos

- [x] 6.1 Cards no lugar da tabela de receita por paciente abaixo de 768px
- [x] 6.2 Gráficos legíveis em 390px, ou substituídos pela tabela de valores quando não couberem
- [x] 6.3 Filtro de período em tela estreita
- [x] 6.4 Quadro de estudos em seções empilhadas abaixo de 768px, com seletor e contagem dos três
- [x] 6.5 "A estudar" como agrupamento padrão em tela estreita
- [x] 6.6 Estado vazio por agrupamento, com o seletor continuando visível
- [x] 6.7 Mudança de status por menu em tela estreita, sem exigir arrastar
- [x] 6.8 Painel de lembretes em tela estreita, com o recolhimento preservado
- [x] 6.9 Teste: menu de status produz o mesmo resultado que arrastar
- [x] 6.10 Comparação visual em 390px e em 1280px

## 7. Toque e acessibilidade

- [x] 7.1 Auditar e corrigir alvos abaixo de 44px em todas as rotas, por medição
- [x] 7.2 Auditar e corrigir qualquer ação ou informação essencial dependente de `hover`
- [x] 7.3 Confirmar que nenhuma operação exige arrastar, em nenhuma largura
- [x] 7.4 Teclado correto por tipo de campo em todos os formulários
- [x] 7.5 Teste automatizado de alvos tocáveis, medidos e não inspecionados

## 8. Fechamento

- [ ] 8.1 Conferir cada cenário das cinco delta specs em 390px e em 1280px, por subagente que não participou da implementação, com relatório em `verificacao.md`
- [ ] 8.2 Percorrer os fluxos principais no iPhone real, com o aplicativo instalado
- [ ] 8.3 `pnpm -r test`, `pnpm -r build` e a suíte e2e
- [ ] 8.4 Atualizar o `project.md`: a regra "Desktop primeiro nas changes 01 a 05" deixa de valer
- [ ] 8.5 `openspec validate 06-plataforma --strict`
