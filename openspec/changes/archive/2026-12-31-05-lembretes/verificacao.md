# Verificação dos cenários (task 4.1)

Feita em 31/12/2026 contra o sistema rodando no ambiente descartável do e2e
(Postgres `postgres:16` em container, API compilada, Next em build de produção),
sem tocar o banco de desenvolvimento. Interface no Chromium pelo Playwright, API
pela BFF com a sessão da profissional, e coluna e trilha lidas direto no Postgres.

Como na 04, não foi um agente isolado: a verificação foi feita na mesma sessão que
implementou a change. O roteiro foi temporário e não ficou no repositório; os
mesmos comportamentos têm teste permanente em `lembrete.integracao.spec.ts` e
`lembretes.spec.ts`.

**Resultado:** 16 cenários, e todos correspondem.

## Criação em um campo

| Cenário | Veredito | Evidência |
|---|---|---|
| Anotar | Corresponde | Enter cria, o lembrete aparece sem recarregar a página e sem diálogo. O campo fica vazio e com o foco. |
| Texto vazio | Corresponde | Enter com só espaços: a tabela continua com 1 linha, e nenhum alerta nem `aria-invalid` aparece. Direto na API, texto vazio responde `422`. |
| Texto longo demais | Corresponde | Com 501 caracteres, a tela mostra "Passou 1 do limite de 500 caracteres.", Enter não envia e os 501 continuam no campo. A API responde `422` em `texto`. |
| Falha ao gravar | Corresponde | Com `500` simulado e atrasado, "O lembrete não foi gravado." aparece e o campo fica com "primeiro" e, na linha seguinte, "segundo", digitado durante a espera. |

## Fixar lembrete

| Cenário | Veredito | Evidência |
|---|---|---|
| Fixar | Corresponde | O mais antigo de quatro vai para a parte de cima, com selo "Fixado" e contorno, e continua lá depois de criar outro. |
| Ordem | Corresponde | De d, c, b, Bia para **b, Bia**, e, d, c: os fixados primeiro e criação decrescente em cada parte. A ordem de fixação inversa à de criação é coberta pelo teste de integração. |
| Desafixar | Corresponde | "b" volta para depois de "c", o lugar dele por data de criação. |

## Edição e exclusão

| Cenário | Veredito | Evidência |
|---|---|---|
| Editar | Corresponde | "c" vira "c-editado" na mesma posição, também depois de recarregar. |
| Desistir da edição | Corresponde | Escape com outro texto e Enter com texto vazio mantêm "d" depois de recarregar. |
| Excluir | Corresponde | A linha some do banco (5 para 4), sem diálogo. |
| Duplo clique ao excluir | Corresponde | Duplo clique em "Excluir" de "e" remove só "e"; "d", que sobe para o lugar, permanece. |

## Texto criptografado em repouso

| Cenário | Veredito | Evidência |
|---|---|---|
| Texto não legível no banco | Corresponde | A coluna começa por `v1.` e não contém "Bia". |

## Leitura não auditada

| Cenário | Veredito | Evidência |
|---|---|---|
| Sem registro na trilha | Corresponde | A trilha tinha 217 registros antes e 217 depois de listar, criar, editar, fixar, desafixar e excluir. Como controle, cadastrar um paciente a levou a 218. O dashboard gera registros, mas dos atendimentos do dia: nenhum menciona lembrete. |

## Painel acessível de onde ela trabalha

| Cenário | Veredito | Evidência |
|---|---|---|
| Painel no dashboard | Corresponde | Em 1280 px, o card fica à direita de "Atendimentos de hoje", alinhado pelo topo. Anotar e excluir funcionam sem sair de `/`. Abaixo de 1024 px ele vai para baixo dos atendimentos. |
| Painel recolhido | Corresponde | O texto sai do HTML. Ao voltar ao dashboard, o painel continua recolhido, sem o texto e sem nenhum pedido a `/api/v1/lembretes`. |
| Painel vazio | Corresponde | Na rota e no dashboard, "Nenhum lembrete. O que você anotar no campo acima aparece aqui.", com o campo disponível e nenhuma lista vazia na página. |

## Cache (task 4.2)

`/lembretes` e `/` são dinâmicas no build (`ƒ`) e respondem com `no-store`.
`GET /api/v1/lembretes` pela BFF responde `private, no-store`. Coberto por teste
permanente em `lembretes.spec.ts`.

## Suítes (task 4.3)

`pnpm build` e `pnpm -r test` passam: api 283, shared 26, web 8. O e2e passa com 35
testes; as 4 capturas de comparação visual são puladas por padrão e foram geradas à
parte (task 3.5).

## Fora dos cenários

1. **Capturas visuais junto com o e2e.** Com `COMPARACAO_VISUAL=1` na suíte inteira,
   o teste de arrastar em `estudos.spec.ts` falhou uma vez; sem a variável, passa.
   A causa provável, não confirmada, é o volume de tópicos que as capturas deixam no
   banco compartilhado. Não corrigido aqui, por ser de estudos.
2. **Lembrete ilegível derruba o painel inteiro.** Vale para esta tabela a mesma
   limitação de decifragem já registrada no `ROADMAP.md`: uma linha cifrada
   corrompida faz a listagem responder `500`. Não foi reproduzido aqui; decorre do
   mecanismo reutilizado, e o tratamento é o da change própria prevista lá.
3. **Diferenças para o `design-ref`.** Sem a fita adesiva, sem o papel azul (fora dos
   tokens do tema) e com as ações escritas em vez de só "×". Os botões
   "+ Novo lembrete" e "Fixar" do topo ficam de fora por decisão do design.
