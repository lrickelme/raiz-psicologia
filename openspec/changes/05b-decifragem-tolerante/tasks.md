# Tasks

## 1. API

- [x] 1.1 `CONTEUDO_ILEGIVEL` e `ehIlegivel` em `packages/shared`
- [x] 1.2 Extensão: marcador na leitura que falha, com `EVOLUCAO_LIDA` só para o que foi decifrado
- [x] 1.3 Extensão: recusar com `422` a gravação do marcador
- [x] 1.4 Log por consulta e campo, com modelo, campo, quantidade e até 20 ids
- [x] 1.5 `ProblemDetailsFilter`: registrar o erro interno sem mensagem nem URL
- [x] 1.6 Lembrete e rascunho ilegíveis não são sobrescritos (`409`)
- [x] 1.7 Checagem da chave na subida, por amostra
- [x] 1.8 Testes de integração de cada cenário da spec

## 2. Interface

- [x] 2.1 Lembrete ilegível: marcador, sem "Editar", com "Excluir"
- [x] 2.2 Rascunho ilegível: aviso com descarte, sem abrir o editor antes disso
- [x] 2.3 Retificação de evolução ilegível abre com o campo vazio
- [x] 2.4 E2E dos três casos

## 3. Fechamento

- [x] 3.1 Atualizar o `ROADMAP.md`
- [x] 3.2 `pnpm -r test`, build e e2e
- [x] 3.3 `openspec validate 05b-decifragem-tolerante --strict`
