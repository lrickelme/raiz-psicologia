# Tasks

## 1. Modelo e API

- [x] 1.1 Modelo `Lembrete` no Prisma, com migration
- [x] 1.2 `texto` pela coluna criptografada da 01 — reutilizar, não duplicar
- [x] 1.3 `fixadoEm` anulável, sem booleano separado
- [x] 1.4 Schema Zod em `packages/shared`, com limite de 500 caracteres
- [x] 1.5 CRUD completo, sem paginação
- [x] 1.6 `POST /:id/fixar` e `POST /:id/desafixar` com data do servidor
- [x] 1.7 Ausência de `PATCH` sobre `fixadoEm`
- [x] 1.8 Ordenação: fixados primeiro, `criadoEm` decrescente dentro de cada parte; `fixadoEm` não ordena
- [x] 1.9 Confirmar que as rotas de lembretes ficam fora dos recursos auditados pelo interceptor global da 01
- [x] 1.10 Teste: texto ilegível ao ler a coluna direto no Postgres
- [x] 1.11 Teste: texto acima de 500 caracteres recusado com `422`
- [x] 1.12 Teste: ordenação com fixados e não fixados
- [x] 1.13 Teste: nenhuma rota de lembretes grava na trilha de auditoria

## 2. Painel

- [x] 2.1 Componente único de painel, usado na rota e no dashboard
- [x] 2.2 Campo de criação único, Enter confirma, foco permanece e campo esvazia
- [x] 2.3 Texto vazio ou só espaços não cria nada e não exibe erro
- [x] 2.4 Indicação do limite de caracteres antes do envio
- [x] 2.5 Fixar e desafixar em cada lembrete, com distinção visual dos fixados que não dependa da cor
- [x] 2.6 Edição no lugar, sem mudar a posição do lembrete
- [x] 2.7 Exclusão sem diálogo de confirmação
- [x] 2.8 Estado vazio com o campo de anotação disponível
- [x] 2.9 Rota `(app)/lembretes`, substituindo o placeholder da change 01
- [x] 2.10 Cor decorativa derivada do `id`, com tokens do tema, sem campo no banco nem na API

## 3. Dashboard

- [x] 3.1 Painel ao lado dos atendimentos do dia
- [x] 3.2 Anotar e excluir sem sair da tela
- [x] 3.3 Recolhimento que esconde o texto dos lembretes, não só colapsa a altura
- [x] 3.4 Estado recolhido lembrado, pelo mesmo mecanismo da visão preferida do calendário
- [x] 3.5 Rodar o script de comparação visual contra o `design-ref`; os botões "+ Novo lembrete" e "Fixar" do topo ficam de fora de propósito

## 4. Fechamento

- [ ] 4.1 Conferir cada cenário da delta spec contra o comportamento real, com relatório em `verificacao.md`
- [ ] 4.2 Confirmar que a rota de lembretes não é cacheada
- [ ] 4.3 `pnpm -r test`, `pnpm -r build` e a suíte e2e
- [ ] 4.4 `openspec validate 05-lembretes --strict`
